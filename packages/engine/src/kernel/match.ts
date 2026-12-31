// SPDX-License-Identifier: GPL-2.0-only
// Exact matching of all patterns in one lattice pass (§6.9, ADR-007 amended).
//
// A state is (word boundary, syllable offset, carry state). It holds the
// patterns still consistent with some path that reaches it: a bitset for the
// fixed track and the state words of each Hindi/zamzama pattern. Paths merge
// (bitwise OR) only when all three coordinates agree, so the merge is exact.

import { andInPlace, andNotInPlace, type Bitset, has, isEmpty, orInPlace } from "./bitset.ts";
import { type Catalogue, isFinal, step } from "./compile.ts";
import { type Lattice, PLAIN } from "./model.ts";

interface Live {
  readonly fixed: Bitset;
  readonly auto: Uint32Array;
}

/** Work counters (§11, "Work counters instead of time"). */
export interface Counters {
  /** Lattice states visited. */
  states: number;
  /** Readings relaxed from a visited state. */
  edges: number;
  /**
   * Machine-word operations: one per 32-bit word of each bitset AND, AND NOT
   * or OR on the fixed track, one per state word of each automaton still
   * alive per syllable step.
   */
  ops: number;
}

const key = (offset: number, carry: number): number => offset * 3 + carry;

/** Indices of the patterns that match some path exactly, ascending. */
export function matchAll(lattice: Lattice, cat: Catalogue, counters?: Counters): number[] {
  const { fixed, automata } = cat;
  let states = new Map<number, Live>();
  // Each automaton's state words, one after another; each starts in state 0.
  const at: number[] = [];
  let autoWords = 0;
  for (const au of automata) {
    at.push(autoWords);
    autoWords += au.width;
  }
  const startAuto = new Uint32Array(autoWords);
  for (const o of at) startAuto[o] = 1;
  const start: Live = { fixed: fixed.all.slice(), auto: startAuto };
  states.set(key(0, PLAIN), start);

  // Machine words per fixed-track bitset: the cost of one operation on it.
  const width = fixed.all.length;
  let ops = 0;

  for (const edges of lattice) {
    const next = new Map<number, Live>();
    for (const [k, live] of states) {
      const offset = Math.floor(k / 3);
      const carry = k % 3;
      if (counters) counters.states++;
      for (const e of edges) {
        if (e.from !== carry) continue;
        if (counters) counters.edges++;
        const f = live.fixed.slice();
        const a = live.auto.slice();
        let fixedAlive = !isEmpty(f);
        let autoAlive = !isEmpty(a);
        const len = e.weights.length;
        // A caesura needs the last boundary before its syllable to be plain
        // (R-MTR-010). A reading that starts from a carried state with a
        // syllable to read crosses such a boundary; an empty reading (the
        // joined و of ataf) may still end it plain at the same offset.
        const start = fixed.caesuraAt[offset];
        if (fixedAlive && carry !== PLAIN && len > 0 && start) {
          ops += width;
          fixedAlive = andNotInPlace(f, start);
        }
        for (let j = 0; j < len && (fixedAlive || autoAlive); j++) {
          const pos = offset + j;
          const w = e.weights[j] ?? "x";
          if (fixedAlive) {
            const lg = fixed.long[pos];
            const sh = fixed.short[pos];
            const fl = fixed.flexible[pos];
            if (!lg || !sh || !fl) fixedAlive = false;
            else {
              ops += width;
              fixedAlive = andInPlace(f, w === "=" ? lg : w === "-" ? sh : fl);
            }
            // Inside a word, no caesura (R-MTR-010).
            const c = fixed.caesuraAt[pos + 1];
            if (fixedAlive && j < len - 1 && c) {
              ops += width;
              fixedAlive = andNotInPlace(f, c);
            }
          }
          if (autoAlive) {
            autoAlive = false;
            // A pattern with no state left stays dead: it is not stepped.
            for (let i = 0; i < automata.length; i++) {
              const au = automata[i];
              const o = at[i] ?? 0;
              let live = false;
              if (au) for (let j = 0; j < au.width; j++) if ((a[o + j] ?? 0) !== 0) live = true;
              if (!au || !live) continue;
              ops += au.width;
              if (step(au, a, o, a, o, w)) autoAlive = true;
            }
          }
        }
        const end = offset + len;
        // Parity: legacy rejects a word of two or more syllables that ends
        // one past a caesura on anything but a short (R-MTR-010).
        const lc = fixed.legacyCheckAt[end];
        if (fixedAlive && len >= 2 && e.weights[len - 1] !== "-" && lc) {
          ops += width;
          fixedAlive = andNotInPlace(f, lc);
        }
        if (!fixedAlive && !autoAlive) continue;
        if (!fixedAlive) f.fill(0);
        const nk = key(end, e.to);
        const prev = next.get(nk);
        if (prev) {
          ops += width + a.length;
          orInPlace(prev.fixed, f);
          for (let i = 0; i < a.length; i++)
            prev.auto[i] = ((prev.auto[i] ?? 0) | (a[i] ?? 0)) >>> 0;
        } else next.set(nk, { fixed: f, auto: a });
      }
    }
    states = next;
    if (counters) counters.ops += ops;
    ops = 0;
  }

  const out: number[] = [];
  for (const [k, live] of states) {
    if (k % 3 !== PLAIN) continue;
    const ends = fixed.endsAt[Math.floor(k / 3)];
    // Few patterns are left by now, so whole words are passed over.
    if (ends && andInPlace(live.fixed, ends))
      for (let bit = 0; bit < fixed.index.length; bit++) {
        if (live.fixed[bit >>> 5] === 0) bit |= 31;
        else if (has(live.fixed, bit)) out.push(fixed.index[bit] as number);
      }
    automata.forEach((au, i) => {
      if (isFinal(au, live.auto, at[i] ?? 0)) out.push(au.index);
    });
  }
  return [...new Set(out)].sort((x, y) => x - y);
}
