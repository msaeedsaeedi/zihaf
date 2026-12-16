// SPDX-License-Identifier: GPL-2.0-only
// Islah's approximate pass (§6 "Stage 7", step 2; R-ISL-010): how many edits
// each pattern is from the lattice, for all patterns in one traversal, with a
// bitset layer per edit count in the style of Wu and Manber [@R5].
//
// The exact pass (./match.ts) keys a state by the syllable offset, which is
// also the pattern position. With edits the two part, so a fixed state is
// keyed by the position. From layer j, a substitution, an extra syllable of
// the line or a missing one moves to layer j + 1.

import { andInPlace, andNotInPlace, type Bitset, has, isEmpty, orInPlace } from "./bitset.ts";
import { type Automaton, type Catalogue, isFinal, step } from "./compile.ts";
import { type Lattice, PLAIN, type Weight } from "./model.ts";

/** One bitset per edit count; undefined where nothing is live. */
type Layers = (Bitset | undefined)[];

/** Adds `m` to layer `j`, taking it over if the layer is empty. */
function add(layers: Layers, j: number, m: Bitset): void {
  const at = layers[j];
  if (at) orInPlace(at, m);
  else layers[j] = m;
}

/**
 * The fewest edits, at most `budget`, that make some path of `lattice` match
 * each pattern of `cat`; undefined for a pattern further away. Patterns with
 * `S`, `X` or legacy caesuras belong to the parity profile and are refused
 * by the alignment (./align.ts), not here.
 */
export function fewestEdits(
  lattice: Lattice,
  cat: Catalogue,
  budget: number,
): (number | undefined)[] {
  const out: (number | undefined)[] = Array.from({ length: cat.size }, () => undefined);
  fixedTrack(lattice, cat, budget, out);
  for (const a of cat.automata) out[a.index] = automatonEdits(lattice, a, budget);
  return out;
}

function fixedTrack(
  lattice: Lattice,
  cat: Catalogue,
  budget: number,
  out: (number | undefined)[],
): void {
  const { fixed } = cat;
  // Live patterns by carry and position: `states[carry][position]`.
  type States = Layers[][];
  const empty = (): States => [[], [], []];
  let states = empty();
  (states[PLAIN] as Layers[])[0] = [fixed.all.slice()];

  // The patterns of `m` that may go past `pos`: long enough, and with no
  // caesura there unless a plain boundary is (R-MTR-010).
  const pass = (m: Bitset, pos: number, open: boolean): Bitset | undefined => {
    const longer = fixed.flexible[pos];
    if (!longer) return undefined;
    const f = m.slice();
    if (!andInPlace(f, longer)) return undefined;
    const c = fixed.caesuraAt[pos];
    return open || !c || andNotInPlace(f, c) ? f : undefined;
  };

  for (const edges of lattice) {
    const next = empty();
    states.forEach((byPos, carry) => {
      byPos.forEach((start, pos0) => {
        for (const e of edges) {
          if (e.from !== carry) continue;
          const open = (pos: number): boolean => pos === pos0 && carry === PLAIN;
          let cur: Layers[] = [];
          cur[pos0] = start.map((b) => b?.slice());
          // A missing syllable: on to the next position without reading one.
          const missing = (): void => {
            for (let pos = pos0; pos < cur.length; pos++) {
              const at = cur[pos];
              if (!at) continue;
              for (let j = 0; j < budget; j++) {
                const f = at[j] && pass(at[j] as Bitset, pos, open(pos));
                if (f) add((cur[pos + 1] ??= []), j + 1, f);
              }
            }
          };
          // Not in a word with no syllable (R-ISL-030, ./align.ts).
          if (e.weights.length > 0) missing();
          for (const w of e.weights) {
            const read: Layers[] = [];
            cur.forEach((at, pos) => {
              at.forEach((m, j) => {
                if (!m) return;
                if (j < budget) add((read[pos] ??= []), j + 1, m.slice());
                const f = pass(m, pos, open(pos));
                if (!f) return;
                if (j < budget) add((read[pos + 1] ??= []), j + 1, f.slice());
                const fits = w === "=" ? fixed.long : w === "-" ? fixed.short : fixed.flexible;
                if (andInPlace(f, fits[pos] as Bitset)) add((read[pos + 1] ??= []), j, f);
              });
            });
            cur = read;
            missing();
          }
          const to = next[e.to] as Layers[];
          cur.forEach((at, pos) => {
            at.forEach((m, j) => {
              if (m && !isEmpty(m)) add((to[pos] ??= []), j, m);
            });
          });
        }
      });
    });
    states = next;
  }

  (states[PLAIN] as Layers[]).forEach((at, pos) => {
    const ends = fixed.endsAt[pos];
    if (!ends) return;
    at.forEach((m, j) => {
      if (!m) return;
      fixed.index.forEach((orig, bit) => {
        if (has(m, bit) && has(ends, bit)) out[orig] = Math.min(out[orig] ?? j, j);
      });
    });
  });
}

/** The same for one Hindi or zamzama pattern (R-MTR-020), over its automaton's states. */
function automatonEdits(lattice: Lattice, a: Automaton, budget: number): number | undefined {
  const start = new Uint32Array(a.width);
  start[0] = 1;
  let states: Layers[] = [[start], [], []];
  // One token on, whatever it is: what `x` does.
  const on = (m: Bitset, w: Weight): Bitset | undefined => {
    const f = new Uint32Array(a.width);
    return step(a, m, 0, f, 0, w) ? f : undefined;
  };
  const missing = (layers: Layers): void => {
    for (let j = 0; j < budget; j++) {
      const f = layers[j] && on(layers[j] as Bitset, "x");
      if (f) add(layers, j + 1, f);
    }
  };
  for (const edges of lattice) {
    const next: Layers[] = [[], [], []];
    for (const e of edges) {
      let cur: Layers = (states[e.from] as Layers).map((m) => m?.slice());
      if (e.weights.length > 0) missing(cur);
      for (const w of e.weights) {
        const read: Layers = [];
        cur.forEach((m, j) => {
          if (!m) return;
          const f = on(m, w);
          if (f) add(read, j, f);
          if (j === budget) return;
          add(read, j + 1, m.slice());
          const sub = on(m, "x");
          if (sub) add(read, j + 1, sub);
        });
        cur = read;
        missing(cur);
      }
      cur.forEach((m, j) => {
        if (m) add(next[e.to] as Layers, j, m);
      });
    }
    states = next;
  }
  const j = (states[PLAIN] as Layers).findIndex((m) => m !== undefined && isFinal(a, m, 0));
  return j < 0 ? undefined : j;
}
