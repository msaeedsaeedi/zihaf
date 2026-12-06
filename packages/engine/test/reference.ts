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
} from "../src/index.ts";

interface Path {
  readonly edges: readonly number[];
  readonly weights: readonly Weight[];
  readonly cost: number;
  /** Syllable offsets of the internal word boundaries that are plain. */
  readonly plainBoundaries: ReadonlySet<number>;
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
  ): void => {
    if (i === lattice.length) {
      if (carry === PLAIN)
        out.push({
          edges: [...edges],
          weights: [...weights],
          cost,
          plainBoundaries: new Set(plain),
        });
      return;
    }
    (lattice[i] ?? []).forEach((e, ei) => {
      if (e.from !== carry) return;
      const w = [...weights, ...e.weights];
      const pl = new Set(plain);
      if (i < lattice.length - 1 && e.to === PLAIN) pl.add(w.length);
      walk(i + 1, e.to, [...edges, ei], w, cost + e.cost, pl);
    });
  };
  walk(0, PLAIN, [], [], 0, new Set());
  return out;
}

/** Every concrete weight string of a pattern: each `L` is `=` or `--`. */
export function expand(p: Pattern): string[] {
  return p.tokens.reduce<string[]>(
    (acc, t) => acc.flatMap((s) => (t === "L" ? [s + "=", s + "--"] : [s + t])),
    [""],
  );
}

export function pathMatches(path: Path, p: Pattern): boolean {
  // R-MTR-010: every caesura falls on a plain word boundary.
  if (!p.caesuras.every((c) => path.plainBoundaries.has(c))) return false;
  return expand(p).some(
    (s) =>
      s.length === path.weights.length && path.weights.every((w, k) => w === "x" || w === s[k]),
  );
}

/** All exact matches with their cheapest path, by pattern index. */
export function referenceScan(lattice: Lattice, patterns: readonly Pattern[]): Match[] {
  const paths = allPaths(lattice);
  const out: Match[] = [];
  patterns.forEach((p, i) => {
    let best: Path | undefined;
    for (const path of paths) {
      if (!pathMatches(path, p)) continue;
      if (!best || comparePaths(path.cost, path.edges, best.cost, best.edges) < 0) best = path;
    }
    if (best) out.push({ pattern: i, cost: best.cost, path: best.edges });
  });
  return out;
}
