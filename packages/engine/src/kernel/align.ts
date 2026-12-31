// SPDX-License-Identifier: GPL-2.0-only
// Islah's weighted alignment (§6 "Stage 7", step 3; R-ISL-010, R-ISL-030):
// the cheapest way to make some path of the lattice fit one pattern, with
// every edit placed in a word, and each other choice of words that costs the
// same.
//
// A dynamic program over (word boundary, carry state, pattern position,
// edits so far). Edits are part of the state because the budget cuts on
// them: a cheaper start with more edits must not hide a dearer one with
// fewer. Positions are those of ./paths.ts: 2t before token t, 2t + 1
// halfway through an `L`.

import { checkPattern } from "./compile.ts";
import { comparePaths, type Lattice, type Pattern, PLAIN, type Weight } from "./model.ts";

/** What edits cost (R-ISL-010). Each is a whole number from 1; `word` from 0. */
export interface EditCosts {
  /** Added once for each word with an edit, so one broken word beats two. */
  readonly word: number;
  /** A syllable of the wrong weight. */
  readonly sub: number;
  /** A syllable the metre needs and the line lacks. */
  readonly ins: number;
  /** A syllable the metre has no place for. */
  readonly del: number;
}

/** One aligned syllable: a match, or an edit that would make the line fit. */
export interface AlignedSyllable {
  readonly op: "match" | "sub" | "ins" | "del";
  readonly word: number;
  /** Index in the word's reading; for `ins`, of the syllable it comes before. */
  readonly syllable: number;
  /** The weight the metre needs here; null for `del`. */
  readonly expected: "=" | "-" | null;
}

/** One way to make the line fit. */
export interface Fix {
  readonly edits: number;
  /** Index of the chosen edge for each word. */
  readonly path: readonly number[];
  readonly syllables: readonly AlignedSyllable[];
}

export interface Alignment {
  /** Path, edits, splits and the pattern's own cost together. */
  readonly cost: number;
  /**
   * The cheapest fixes, one for each set of words they edit, in order of
   * edits, then of the words, the earliest first. More than one is a tie (R-ISL-030).
   */
  readonly fixes: readonly Fix[];
}

/** Fixes of one cost, by the words they edit (`0,2`; empty for none). */
interface Cell {
  cost: number;
  readonly fixes: Map<string, Fix>;
}

/** A word's syllables placed on the pattern, from where the word starts. */
interface Placed {
  readonly cost: number;
  readonly syllables: readonly AlignedSyllable[];
}

const OPS = ["match", "sub", "del", "ins"] as const;

/**
 * Order of two placings of equal cost: by the first syllable that differs, in
 * its operation, then in the weight it fills, a long first. Placings on one
 * path can differ in the weight alone, where `x` meets a long that may be two
 * shorts (R-MTR-020); without it the choice would hang on search order.
 */
function compareSyllables(a: readonly AlignedSyllable[], b: readonly AlignedSyllable[]): number {
  const rank = (s: AlignedSyllable | undefined): number =>
    s === undefined ? -1 : OPS.indexOf(s.op) * 2 + (s.expected === "-" ? 1 : 0);
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    const d = rank(a[i]) - rank(b[i]);
    if (d !== 0) return d;
  }
  return a.length - b.length;
}

/** The weights that move on from `pos`, each with the position it reaches. */
function moves(p: Pattern, pos: number): readonly (readonly ["=" | "-", number])[] {
  const token = p.tokens[pos >> 1];
  if (token === undefined) return [];
  if (pos % 2 === 1) return [["-", pos + 1]];
  if (token === "L")
    return [
      ["=", pos + 2],
      ["-", pos + 1],
    ];
  return [[token as "=" | "-", pos + 2]];
}

function checkAlignable(p: Pattern): void {
  checkPattern(p, 0);
  if (p.tokens.some((t) => t === "S" || t === "X") || (p.legacyCaesuras ?? []).length > 0)
    throw new Error("align: a pattern of the parity profile");
}

/** The fewest and the most syllables the words after each word may have. */
function syllablesAfter(lattice: Lattice): { readonly min: number; readonly max: number }[] {
  const rest = lattice.map(() => ({ min: 0, max: 0 }));
  for (let w = lattice.length - 2; w >= 0; w--) {
    const ls = (lattice[w + 1] ?? []).map((e) => e.weights.length);
    const after = rest[w + 1] ?? { min: 0, max: 0 };
    rest[w] = { min: after.min + Math.min(...ls), max: after.max + Math.max(...ls) };
  }
  return rest;
}

/**
 * Edits still needed after word `w` from `pos`, at least: the syllables the
 * rest of the line has too many or too few of for the rest of the pattern.
 */
function stillDue(lattice: Lattice, p: Pattern): (w: number, pos: number) => number {
  const n = p.tokens.length;
  const longs = p.tokens.map((_, t) => p.tokens.slice(t).filter((x) => x === "L").length);
  const rest = syllablesAfter(lattice);
  return (w, pos) => {
    // Halfway through an `L`, one short of it is left.
    const t = (pos + 1) >> 1;
    const least = n - t + (pos % 2);
    const syllables = rest[w] ?? { min: 0, max: 0 };
    return Math.max(0, least - syllables.max, syllables.min - least - (longs[t] ?? 0));
  };
}

/** More than any cost: costs are small whole numbers. */
const NONE = 2 ** 30;
const LONG = 1;
const SHORT = 2;
const CODE: Readonly<Record<Weight, number>> = { "=": LONG, "-": SHORT, x: LONG | SHORT };

/**
 * The cost of `cheapestAlignment`'s answer for any pattern, or undefined where
 * it has none, without building its fixes. A search over many patterns takes
 * this first and aligns only the patterns it keeps (#202).
 *
 * One pass over (pattern position, edits) for each word, from every state the
 * line reaches the word in at once. Two facts of a state stand in for what
 * the fixes would tell: `stuck`, it is at a caesura it may not cross (R-MTR-010:
 * only a word that starts there, at a plain boundary, goes past), and `dirty`,
 * the word already has an edit, so `costs.word` is paid once. Costs are whole
 * numbers, so the order they are added in does not change the sum.
 */
export function alignmentCosts(
  lattice: Lattice,
  budget: number,
  costs: EditCosts,
): (p: Pattern, ceiling?: number) => number | undefined {
  const words = lattice.map((edges) =>
    edges.map((e) => ({ ...e, weights: e.weights.map((w) => CODE[w]) })),
  );
  // The fewest and the most syllables the words after each may have.
  const rest = syllablesAfter(lattice);
  const cheapest = Math.min(costs.ins, costs.del);
  const counts = budget + 1;
  // A word boundary's states by position, carry and edits; a word's by
  // position, edits, stuck and dirty. States lie in a narrow band of
  // positions, and only the band is cleared and swept.
  const row = 3 * counts;
  const width = 4 * counts;
  let at = new Int32Array(0);
  let after = new Int32Array(0);
  let cur = new Int32Array(0);
  let read = new Int32Array(0);

  return (p, ceiling = Number.POSITIVE_INFINITY) => {
    checkAlignable(p);
    if (ceiling < (p.cost ?? 0)) return undefined;
    const most = Math.min(ceiling - (p.cost ?? 0), NONE - 1);
    const split = p.splitCost ?? 0;
    const n = p.tokens.length;
    const last = 2 * n;
    if (at.length < (last + 1) * row) {
      at = new Int32Array((last + 1) * row);
      after = new Int32Array((last + 1) * row);
      cur = new Int32Array((last + 1) * width);
      read = new Int32Array((last + 1) * width);
    }
    // By position: the weights the metre takes there, whether it has a
    // caesura, and the most and fewest syllables left (an `L` may be two).
    const takes = new Uint8Array(last + 1);
    const caesura = new Uint8Array(last + 1);
    const fewest = new Uint16Array(last + 1);
    const longest = new Uint16Array(last + 1);
    for (let t = n - 1; t >= 0; t--) {
      const token = p.tokens[t];
      const l = token === "L";
      takes[2 * t] = l ? LONG | SHORT : token === "=" ? LONG : SHORT;
      takes[2 * t + 1] = l ? SHORT : 0;
      fewest[2 * t] = (fewest[2 * t + 2] ?? 0) + 1;
      longest[2 * t] = (longest[2 * t + 2] ?? 0) + (l ? 2 : 1);
      fewest[2 * t + 1] = fewest[2 * t] ?? 0;
      longest[2 * t + 1] = (longest[2 * t + 2] ?? 0) + 1;
    }
    for (const c of p.caesuras) caesura[2 * c] = 1;

    // The syllables still to come in the line, set as the pass goes, and the
    // furthest position reached in the word.
    let least = 0;
    let greatest = 0;
    let high = 0;
    /** Edits the rest of the line cannot do without from `pos`. */
    const due = (pos: number): number =>
      Math.max(0, (fewest[pos] ?? 0) - greatest, least - (longest[pos] ?? 0));
    const put = (m: Int32Array, pos: number, edits: number, flags: number, cost: number): void => {
      const k = pos * width + 4 * edits + flags;
      if (cost > most || cost >= (m[k] ?? 0)) return;
      const more = due(pos);
      if (more > 0) {
        if (edits + more > budget) return;
        if (cost + more * cheapest + (flags & 1 ? 0 : costs.word) > most) return;
      }
      m[k] = cost;
      if (pos > high) high = pos;
    };
    /** The metre's syllable at `pos` against the line's `weight`; 0 where the line lacks one. */
    const step = (
      m: Int32Array,
      pos: number,
      edits: number,
      dirty: number,
      cost: number,
      weight: number,
    ): void => {
      const need = takes[pos] ?? 0;
      const edited = cost + (weight === 0 ? costs.ins : costs.sub) + (dirty ? 0 : costs.word);
      for (let expected = LONG; expected <= SHORT; expected++) {
        if ((need & expected) === 0) continue;
        // A short is half of an `L`, a whole token otherwise.
        const half = expected === SHORT && (pos % 2 === 1 || need === (LONG | SHORT));
        const to = pos + (half ? 1 : 2);
        const extra = half && pos % 2 === 0 ? split : 0;
        const stuck = caesura[to] ? 2 : 0;
        if (weight & expected) put(m, to, edits, stuck | dirty, cost + extra);
        else if (edits < budget) put(m, to, edits + 1, stuck | 1, edited + extra);
      }
    };
    // Syllables the line lacks. Each moves on and adds an edit, so going
    // through the edit counts in order reaches all.
    const missing = (low: number): void => {
      for (let edits = 0; edits < budget; edits++)
        for (let pos = low; pos <= high; pos++)
          for (let dirty = 0; dirty < 2; dirty++) {
            const cost = cur[pos * width + 4 * edits + dirty] ?? NONE;
            if (cost < NONE) step(cur, pos, edits, dirty, cost, 0);
          }
    };
    // Past what one syllable and the missing ones after it can reach.
    const clear = (m: Int32Array, low: number, reached: number): void => {
      m.fill(NONE, low * width, (Math.min(last, reached + 2 * counts) + 1) * width);
    };

    // The band the line reaches each boundary in.
    let from = 0;
    let to = 0;
    at.fill(NONE, 0, row);
    at[PLAIN * counts] = 0;
    for (const [w, edges] of words.entries()) {
      const { min, max } = rest[w] ?? { min: 0, max: 0 };
      after.fill(NONE, from * row, (last + 1) * row);
      let nextFrom = last + 1;
      let nextTo = -1;
      for (const e of edges) {
        least = min + e.weights.length;
        greatest = max + e.weights.length;
        clear(cur, from, to);
        high = -1;
        for (let pos = from; pos <= to; pos++)
          for (let edits = 0; edits < counts; edits++) {
            const cost = at[pos * row + e.from * counts + edits] ?? NONE;
            if (cost < NONE)
              put(cur, pos, edits, caesura[pos] && e.from !== PLAIN ? 2 : 0, cost + e.cost);
          }
        if (high < 0) continue;
        // A word read with no syllable, the joined و of ataf (R-CRW-020), lacks
        // none: the gap is its neighbours' (R-ISL-030).
        if (e.weights.length > 0) missing(from);
        for (const weight of e.weights) {
          least--;
          greatest--;
          const end = high;
          clear(read, from, end);
          high = -1;
          for (let pos = from; pos <= end; pos++)
            for (let edits = 0; edits < counts; edits++)
              for (let flags = 0; flags < 4; flags++) {
                const cost = cur[pos * width + 4 * edits + flags] ?? NONE;
                if (cost === NONE) continue;
                const dirty = flags & 1;
                // The metre has no place for this syllable.
                if (edits < budget)
                  put(read, pos, edits + 1, flags | 1, cost + costs.del + (dirty ? 0 : costs.word));
                if (flags < 2) step(read, pos, edits, dirty, cost, weight);
              }
          [cur, read] = [read, cur];
          missing(from);
        }
        for (let pos = from; pos <= high; pos++) {
          // Any edit still due is in a later word, which pays for itself.
          const more = due(pos);
          const later = more > 0 ? more * cheapest + costs.word : 0;
          for (let edits = 0; edits < counts; edits++) {
            const k = pos * width + 4 * edits;
            const cost = Math.min(
              cur[k] ?? NONE,
              cur[k + 1] ?? NONE,
              cur[k + 2] ?? NONE,
              cur[k + 3] ?? NONE,
            );
            if (cost + later > most) continue;
            const q = pos * row + e.to * counts + edits;
            if (cost < (after[q] ?? 0)) after[q] = cost;
            if (pos < nextFrom) nextFrom = pos;
            if (pos > nextTo) nextTo = pos;
          }
        }
      }
      if (nextTo < 0) return undefined;
      from = nextFrom;
      to = nextTo;
      [at, after] = [after, at];
    }

    if (to < last) return undefined;
    let best = NONE;
    for (let edits = 0; edits < counts; edits++)
      best = Math.min(best, at[last * row + PLAIN * counts + edits] ?? NONE);
    return best === NONE ? undefined : best + (p.cost ?? 0);
  };
}

/**
 * The cheapest alignments of `lattice` with `p` in at most `budget` edits, or
 * undefined if there is none. With no edits this is ./paths.ts's
 * `cheapestPath`. Patterns of the parity profile (`S`, `X`, legacy caesuras)
 * are refused: legacy's islah is another measure (R-ISL-001).
 *
 * `ceiling` drops an alignment that costs more, as soon as a part of it does:
 * costs only grow along a line. One that costs exactly the ceiling stays.
 */
export function cheapestAlignment(
  lattice: Lattice,
  p: Pattern,
  budget: number,
  costs: EditCosts,
  ceiling = Number.POSITIVE_INFINITY,
): Alignment | undefined {
  checkAlignable(p);
  const split = p.splitCost ?? 0;
  const most = ceiling - (p.cost ?? 0);
  if (most < 0) return undefined;
  const key = (carry: number, pos: number, edits: number): number =>
    (pos * 3 + carry) * (budget + 1) + edits;

  const due = stillDue(lattice, p);

  let states = new Map<number, Cell>([
    [key(PLAIN, 0, 0), { cost: 0, fixes: new Map([["", { edits: 0, path: [], syllables: [] }]]) }],
  ]);
  lattice.forEach((edges, word) => {
    const next = new Map<number, Cell>();
    for (const [k, cell] of states) {
      const edits0 = k % (budget + 1);
      const at = Math.floor(k / (budget + 1));
      const carry = at % 3;
      const pos0 = Math.floor(at / 3);
      edges.forEach((e, ei) => {
        if (e.from !== carry) return;
        const left = most - cell.cost - e.cost;
        if (left < 0) return;
        // With an edit the word's own cost is due too (below).
        const placed = placeWord(e.weights, word, pos0, carry === PLAIN, budget - edits0, left);
        for (const [q, w] of placed) {
          const edits = q % (budget + 1);
          const cost = cell.cost + e.cost + w.cost + (edits > 0 ? costs.word : 0);
          const pos = Math.floor(q / (budget + 1));
          const nk = key(e.to, pos, edits0 + edits);
          const more = due(word, pos);
          if (edits0 + edits + more > budget) continue;
          if (cost + more * Math.min(costs.ins, costs.del) > most) continue;
          let to = next.get(nk);
          if (to && to.cost < cost) continue;
          if (!to || to.cost > cost) next.set(nk, (to = { cost, fixes: new Map() }));
          for (const [words, f] of cell.fixes) {
            const named = edits === 0 ? words : words === "" ? `${word}` : `${words},${word}`;
            const fix: Fix = {
              edits: edits0 + edits,
              path: [...f.path, ei],
              syllables: [...f.syllables, ...w.syllables],
            };
            const prev = to.fixes.get(named);
            if (!prev || compareFixes(fix, prev) < 0) to.fixes.set(named, fix);
          }
        }
      });
    }
    states = next;
  });

  let best: Cell | undefined;
  for (let edits = 0; edits <= budget; edits++) {
    const cell = states.get(key(PLAIN, 2 * p.tokens.length, edits));
    if (!cell || (best && best.cost < cell.cost)) continue;
    if (!best || cell.cost < best.cost) best = { cost: cell.cost, fixes: new Map() };
    // Fewer edits come first, so on a tie in the same words they stay.
    for (const [words, f] of cell.fixes) if (!best.fixes.has(words)) best.fixes.set(words, f);
  }
  if (!best) return undefined;
  const fixes = [...best.fixes.entries()].sort(
    ([a, x], [b, y]) => x.edits - y.edits || compareWords(a, b),
  );
  return { cost: best.cost + (p.cost ?? 0), fixes: fixes.map(([, f]) => f) };

  /**
   * Every way to place one word from `pos0`, the cheapest for each position
   * and number of edits. `open`: the word starts at a plain boundary, so a
   * caesura at `pos0` holds; one reached inside the word does not
   * (R-MTR-010), so nothing goes past it.
   */
  function placeWord(
    weights: readonly Weight[],
    word: number,
    pos0: number,
    open: boolean,
    left: number,
    most: number,
  ): Map<number, Placed> {
    const stride = budget + 1;
    const blocked = (pos: number): boolean =>
      pos % 2 === 0 && p.caesuras.includes(pos >> 1) && !(open && pos === pos0);
    const put = (m: Map<number, Placed>, q: number, w: Placed): void => {
      if (w.cost > most) return;
      const prev = m.get(q);
      if (
        !prev ||
        w.cost < prev.cost ||
        (w.cost === prev.cost && compareSyllables(w.syllables, prev.syllables) < 0)
      )
        m.set(q, w);
    };
    // Syllables the line lacks before syllable `syllable`. Each adds an edit
    // and moves on, so going through the edit counts in order reaches all; what
    // is put into the map on the way has one edit more and is passed over.
    const missing = (m: Map<number, Placed>, syllable: number): void => {
      // A word read with no syllable, the joined و of ataf (R-CRW-020), lacks
      // none: the gap is its neighbours' (R-ISL-030).
      if (weights.length === 0) return;
      for (let edits = 0; edits < left; edits++)
        for (const [q, w] of m) {
          if (q % stride !== edits) continue;
          const pos = Math.floor(q / stride);
          if (blocked(pos)) continue;
          for (const [expected, to] of moves(p, pos))
            put(m, to * stride + edits + 1, {
              cost: w.cost + costs.ins + (to % 2 === 1 ? split : 0),
              syllables: [...w.syllables, { op: "ins", word, syllable, expected }],
            });
        }
    };
    let cur = new Map<number, Placed>([[pos0 * stride, { cost: 0, syllables: [] }]]);
    missing(cur, 0);
    weights.forEach((weight, syllable) => {
      const read = new Map<number, Placed>();
      for (const [q, w] of cur) {
        const edits = q % stride;
        const pos = Math.floor(q / stride);
        if (edits < left)
          put(read, q + 1, {
            cost: w.cost + costs.del,
            syllables: [...w.syllables, { op: "del", word, syllable, expected: null }],
          });
        if (blocked(pos)) continue;
        for (const [expected, to] of moves(p, pos)) {
          const fits = weight === "x" || weight === expected;
          if (!fits && edits === left) continue;
          put(read, to * stride + edits + (fits ? 0 : 1), {
            cost: w.cost + (fits ? 0 : costs.sub) + (to % 2 === 1 ? split : 0),
            syllables: [...w.syllables, { op: fits ? "match" : "sub", word, syllable, expected }],
          });
        }
      }
      cur = read;
      missing(cur, syllable + 1);
    });
    return cur;
  }
}

/** Fixes of equal cost, edits and words: the earlier path, then the placing. */
const compareFixes = (a: Fix, b: Fix): number =>
  comparePaths(0, a.path, 0, b.path) || compareSyllables(a.syllables, b.syllables);

/** Word sets as numbers, not text, so word 10 comes after word 9. */
function compareWords(a: string, b: string): number {
  const x = a.split(",").map(Number);
  const y = b.split(",").map(Number);
  return comparePaths(0, x, 0, y);
}
