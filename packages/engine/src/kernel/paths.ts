// SPDX-License-Identifier: GPL-2.0-only
// Cheapest path for each matched pattern (§6.9, "Feet and paths"; §6.10).
//
// For one pattern, a dynamic program over (word boundary, carry state,
// pattern position). The pattern position fixes which token every syllable is
// compared with, which is what the syllable offset does in the all-pattern
// pass. Ties go to the lexicographically smallest list of edge indices
// (comparePaths); because all partial paths at one boundary have the same
// length, comparing prefixes is exact.

import { checkPattern } from "./compile.ts";
import {
  comparePaths,
  type Lattice,
  type Match,
  type Pattern,
  PLAIN,
  type Weight,
} from "./model.ts";

interface Best {
  readonly cost: number;
  readonly path: readonly number[];
}

/**
 * Pattern positions: 2t is the start of token t, 2t + 1 is halfway through
 * an `L` at token t, 2n is the end. Returns the positions reachable from
 * `pos` on weight `w`. Going halfway into an `L` is where it splits, so that
 * step carries the pattern's split cost (R-MTR-020).
 */
function advance(p: Pattern, pos: number, w: Weight): number[] {
  const t = pos >> 1;
  const token = p.tokens[t];
  if (token === undefined) return [];
  const out: number[] = [];
  if (pos % 2 === 1) {
    if (w !== "=") out.push(pos + 1);
    return out;
  }
  if (token === "=" && w !== "-") out.push(pos + 2);
  if (token === "-" && w !== "=") out.push(pos + 2);
  if (token === "S" && w === "-") out.push(pos + 2);
  if (token === "X" && w === "x") out.push(pos + 2);
  if (token === "L") {
    if (w !== "-") out.push(pos + 2);
    if (w !== "=") out.push(pos + 1);
  }
  return out;
}

const isCaesura = (p: Pattern, pos: number): boolean =>
  pos % 2 === 0 && p.caesuras.includes(pos >> 1);

// Parity, R-MTR-010: a word of two or more syllables that ends at `pos`, one
// past a legacy caesura, must end in `-`.
const failsLegacyCaesura = (p: Pattern, pos: number, weights: readonly Weight[]): boolean =>
  weights.length >= 2 &&
  weights[weights.length - 1] !== "-" &&
  pos % 2 === 0 &&
  (p.legacyCaesuras ?? []).includes((pos >> 1) - 1);

/**
 * `advance` over a whole reading, for a pattern with no `L`: a syllable then
 * has one place to go, or none (-1).
 */
function run(p: Pattern, start: number, weights: readonly Weight[]): number {
  let pos = start;
  for (let j = 0; j < weights.length; j++) {
    const w = weights[j];
    const token = p.tokens[pos >> 1];
    if (
      token === undefined ||
      (token === "=" && w === "-") ||
      (token === "-" && w === "=") ||
      (token === "S" && w !== "-") ||
      (token === "X" && w !== "x")
    )
      return -1;
    pos += 2;
    if (j < weights.length - 1 && isCaesura(p, pos)) return -1;
  }
  return pos;
}

/** The cheapest exact path for pattern `index`, or undefined if none. */
export function cheapestPath(
  lattice: Lattice,
  patterns: readonly Pattern[],
  index: number,
): Match | undefined {
  const p = patterns[index];
  if (!p) return undefined;
  checkPattern(p, index);
  const oneWay = !p.tokens.includes("L");
  const k = (carry: number, pos: number): number => pos * 3 + carry;
  let states = new Map<number, Best>([[k(PLAIN, 0), { cost: 0, path: [] }]]);

  lattice.forEach((edges) => {
    const next = new Map<number, Best>();
    for (const [key, best] of states) {
      const carry = key % 3;
      const pos0 = Math.floor(key / 3);
      edges.forEach((e, ei) => {
        if (e.from !== carry) return;
        // R-MTR-010: leaving a carried state with a syllable to read crosses
        // a carried boundary, where no caesura may fall.
        if (carry !== PLAIN && e.weights.length > 0 && isCaesura(p, pos0)) return;
        const reach = (pos: number, splits: number): void => {
          if (failsLegacyCaesura(p, pos, e.weights)) return;
          const cost = best.cost + e.cost + splits * (p.splitCost ?? 0);
          const nk = k(e.to, pos);
          const prev = next.get(nk);
          if (prev && cost > prev.cost) return;
          const path = [...best.path, ei];
          if (!prev || comparePaths(cost, path, prev.cost, prev.path) < 0)
            next.set(nk, { cost, path });
        };
        if (oneWay) {
          const pos = run(p, pos0, e.weights);
          if (pos >= 0) reach(pos, 0);
          return;
        }
        // Reachable positions, each with the fewest splits on the way.
        let positions = new Map<number, number>([[pos0, 0]]);
        e.weights.forEach((w, j) => {
          const last = j === e.weights.length - 1;
          const next = new Map<number, number>();
          for (const [pos, splits] of positions)
            for (const to of advance(p, pos, w)) {
              if (!last && isCaesura(p, to)) continue;
              const s = splits + (to % 2 === 1 ? 1 : 0);
              if (s < (next.get(to) ?? Number.POSITIVE_INFINITY)) next.set(to, s);
            }
          positions = next;
        });
        for (const [pos, splits] of positions) reach(pos, splits);
      });
    }
    states = next;
  });

  const done = states.get(k(PLAIN, 2 * p.tokens.length));
  // The pattern's own cost is the same on every path, so it is added last.
  return done ? { pattern: index, cost: done.cost + (p.cost ?? 0), path: done.path } : undefined;
}
