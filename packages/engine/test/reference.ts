// SPDX-License-Identifier: GPL-2.0-only
// Reference matcher (WP-ENG-14). Deliberately simple and exponential: it
// enumerates every lattice path and every concrete form of every pattern,
// and checks each pair against the definition of an exact match in §6
// ("Model"). For small test inputs only. The kernel must agree with it.

import {
  comparePaths,
  type Lattice,
  type Match,
  type Pattern,
  PLAIN,
  type Weight,
} from "../src/internal.ts";

interface Path {
  readonly edges: readonly number[];
  readonly weights: readonly Weight[];
  readonly cost: number;
  /** Syllable offsets of the internal word boundaries that are plain. */
  readonly plainBoundaries: ReadonlySet<number>;
  /** Each word on the path: where it ends, its length and its last weight. */
  readonly words: readonly { end: number; length: number; last: Weight | undefined }[];
}

export function allPaths(lattice: Lattice): Path[] {
  const out: Path[] = [];
  const walk = (
    i: number,
    carry: number,
    edges: number[],
    weights: Weight[],
    cost: number,
    plain: Set<number>,
    words: Path["words"],
  ): void => {
    if (i === lattice.length) {
      if (carry === PLAIN)
        out.push({
          edges: [...edges],
          weights: [...weights],
          cost,
          plainBoundaries: new Set(plain),
          words,
        });
      return;
    }
    (lattice[i] ?? []).forEach((e, ei) => {
      if (e.from !== carry) return;
      const w = [...weights, ...e.weights];
      // R-MTR-010: what counts at an offset is the last boundary there. An
      // empty reading (the joined و of ataf) can end at the same offset as
      // the carried boundary before it, and leave it plain.
      const pl = new Set(plain);
      if (i < lattice.length - 1) {
        if (e.to === PLAIN) pl.add(w.length);
        else pl.delete(w.length);
      }
      const word = { end: w.length, length: e.weights.length, last: e.weights.at(-1) };
      walk(i + 1, e.to, [...edges, ei], w, cost + e.cost, pl, [...words, word]);
    });
  };
  walk(0, PLAIN, [], [], 0, new Set(), []);
  return out;
}

/**
 * Every concrete weight string of a pattern, with how many of its `L` it
 * reads as `--` rather than `=`. `S` stays `S`, a short that only `-`
 * fills, and `X` stays `X`, a syllable only `x` fills.
 */
export function expandCounted(p: Pattern): { form: string; splits: number }[] {
  return p.tokens.reduce<{ form: string; splits: number }[]>(
    (acc, t) =>
      acc.flatMap(({ form, splits }) =>
        t === "L"
          ? [
              { form: form + "=", splits },
              { form: form + "--", splits: splits + 1 },
            ]
          : [{ form: form + t, splits }],
      ),
    [{ form: "", splits: 0 }],
  );
}

/**
 * The fewest splits with which `path` matches `p`, or undefined if it does
 * not match (§6 "Model": an exact match).
 */
export function pathSplits(path: Path, p: Pattern): number | undefined {
  // R-MTR-010: every caesura falls on a plain word boundary.
  if (!p.caesuras.every((c) => path.plainBoundaries.has(c))) return undefined;
  // R-MTR-010, parity: no word of two or more syllables ends one syllable
  // after a legacy caesura unless its last weight is `-`.
  for (const c of p.legacyCaesuras ?? [])
    if (path.words.some((w) => w.end === c + 1 && w.length >= 2 && w.last !== "-"))
      return undefined;
  const fits = (w: Weight, t: string | undefined): boolean =>
    t === "S" ? w === "-" : t === "X" ? w === "x" : w === "x" || w === t;
  let fewest: number | undefined;
  for (const { form, splits } of expandCounted(p))
    if (
      form.length === path.weights.length &&
      path.weights.every((w, k) => fits(w, form[k])) &&
      (fewest === undefined || splits < fewest)
    )
      fewest = splits;
  return fewest;
}

export function pathMatches(path: Path, p: Pattern): boolean {
  return pathSplits(path, p) !== undefined;
}

/** All exact matches with their cheapest path, by pattern index. */
export function referenceScan(lattice: Lattice, patterns: readonly Pattern[]): Match[] {
  const paths = allPaths(lattice);
  const out: Match[] = [];
  patterns.forEach((p, i) => {
    let best: { cost: number; edges: readonly number[] } | undefined;
    for (const path of paths) {
      const splits = pathSplits(path, p);
      if (splits === undefined) continue;
      // Each long read as two shorts costs the pattern's split cost (R-MTR-020).
      const cost = path.cost + splits * (p.splitCost ?? 0);
      if (!best || comparePaths(cost, path.edges, best.cost, best.edges) < 0)
        best = { cost, edges: path.edges };
    }
    // A pattern's own cost (a metre licence, R-MTR-002..004) adds to every
    // path, so it does not change which path is cheapest.
    if (best) out.push({ pattern: i, cost: best.cost + (p.cost ?? 0), path: best.edges });
  });
  return out;
}

/** What an edit costs in a reference alignment (R-ISL-010). */
export interface ReferenceEditCosts {
  readonly word: number;
  readonly sub: number;
  readonly ins: number;
  readonly del: number;
}

/** The cheapest alignment, the words each cheapest one edits, and the fewest edits of any. */
export interface ReferenceAlignment {
  readonly cost: number;
  /** The sets of edited words the cheapest alignments have, each as `0,2`, sorted. */
  readonly words: readonly string[];
  readonly fewest: number;
}

/**
 * Islah's definition (R-ISL-010), by enumeration: every path, every concrete
 * form of the pattern, every edit script of at most `budget` edits. A script
 * goes through the line word by word: `match` and `sub` place one syllable of
 * the word on one of the form, `del` places a syllable on none, `ins` fills
 * one of the form with none, in a word that has syllables. A caesura holds if the last word boundary the
 * script passes there is plain (R-MTR-010, as in an exact match).
 */
export function referenceAlign(
  lattice: Lattice,
  p: Pattern,
  budget: number,
  costs: ReferenceEditCosts,
): ReferenceAlignment | undefined {
  let cost = Number.POSITIVE_INFINITY;
  let fewest = Number.POSITIVE_INFINITY;
  let found = new Set<string>();
  for (const path of allPaths(lattice)) {
    const read = path.edges.flatMap((e, w) => lattice[w]?.[e] ?? []);
    for (const { form, splits } of expandCounted(p)) {
      const base = path.cost + splits * (p.splitCost ?? 0) + (p.cost ?? 0);
      // Syllable `s` of word `w` next; `j` syllables of the form filled;
      // `plain`: positions whose last boundary so far is plain.
      const walk = (
        w: number,
        s: number,
        j: number,
        edits: number,
        sum: number,
        touched: readonly number[],
        plain: ReadonlySet<number>,
      ): void => {
        if (edits > budget) return;
        const word = read[w];
        if (word === undefined) {
          if (j !== form.length || !p.caesuras.every((c) => plain.has(c))) return;
          fewest = Math.min(fewest, edits);
          const named = [...new Set(touched)];
          const total = base + sum + named.length * costs.word;
          if (total > cost) return;
          if (total < cost) found = new Set();
          cost = total;
          found.add(named.join());
          return;
        }
        const here = [...touched, w];
        if (j < form.length && word.weights.length > 0)
          walk(w, s, j + 1, edits + 1, sum + costs.ins, here, plain);
        const weight = word.weights[s];
        if (weight === undefined) {
          const after = new Set(plain);
          if (word.to === PLAIN) after.add(j);
          else after.delete(j);
          walk(w + 1, 0, j, edits, sum, touched, after);
          return;
        }
        walk(w, s + 1, j, edits + 1, sum + costs.del, here, plain);
        if (j === form.length) return;
        if (weight === "x" || weight === form[j]) walk(w, s + 1, j + 1, edits, sum, touched, plain);
        else walk(w, s + 1, j + 1, edits + 1, sum + costs.sub, here, plain);
      };
      walk(0, 0, 0, 0, 0, [], new Set());
    }
  }
  return fewest > budget ? undefined : { cost, words: [...found].sort(), fewest };
}
