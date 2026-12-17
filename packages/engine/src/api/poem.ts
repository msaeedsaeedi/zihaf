// SPDX-License-Identifier: GPL-2.0-only
// The poem's metre (WP-ENG-07; §6 "Stage 8"; R-POEM-010, R-POEM-020;
// ADR-034), chosen from line results alone, so a caller that keeps them can
// choose again after an edit without scanning the other lines (FR-TAQ-04).

import type { Dominant, LineResult, Margin, MetreMatchResult, PoemResult } from "./result.ts";

/** Fewest lines that must fit a family before it can be the poem's (R-POEM-010). */
export const MIN_POEM_LINES = 2;

/**
 * Most a second family that fits as many lines may cost over the first, in
 * total, for the choice to be *close*. Set on excerpts of the labelled
 * development ghazals (ADR-034).
 */
export const CLOSE_COST = 3;

/**
 * Most that a family fitting two lines only may cost over those lines' own
 * cheapest matches, in total. Two lines in different metres often share some
 * third one by dearer readings; two lines of one poem seldom cost more than
 * this to read together (ADR-034). Three lines in one family are evidence
 * enough.
 */
export const MAX_PAIR_STRAIN = 2;

/** What the choice reads of a match. */
type Fit = Pick<MetreMatchResult, "metreId" | "family" | "cost">;
/** What it reads of a line. */
export interface Readable {
  readonly level: LineResult["level"];
  /** Cheapest first. */
  readonly matches: readonly Fit[];
}

interface Vote {
  readonly family: string;
  lines: number;
  cost: number;
  /** What its lines would cost each in its own cheapest match. */
  alone: number;
  /** How many lines each of its metres is the best match of. */
  readonly metres: Map<string, number>;
}

/** Each family's cheapest match of a line; `matches` come cheapest first. */
function bestPerFamily(line: Pick<Readable, "matches">): Map<string, Fit> {
  const best = new Map<string, Fit>();
  for (const m of line.matches) if (!best.has(m.family)) best.set(m.family, m);
  return best;
}

/** How many lines the family that fits the most of them fits, a majority or not. */
export function mostInOneFamily(lines: readonly LineResult[]): number {
  const fit = new Map<string, number>();
  for (const l of lines)
    for (const family of bestPerFamily(l).keys()) fit.set(family, (fit.get(family) ?? 0) + 1);
  return Math.max(0, ...fit.values());
}

/**
 * The families that the most of these checked lines fit, if that is more
 * than half of them, with what the lines that fit cost in each (R-ISL-020).
 */
export function familiesOfMost(
  lines: readonly Readable[],
): { readonly family: string; readonly cost: number }[] {
  const checked = lines.filter((l) => l.level !== "notChecked");
  const fit = new Map<string, { lines: number; cost: number }>();
  for (const l of checked)
    for (const [family, m] of bestPerFamily(l)) {
      const f = fit.get(family) ?? { lines: 0, cost: 0 };
      f.lines++;
      f.cost += m.cost;
      fit.set(family, f);
    }
  const most = Math.max(0, ...[...fit.values()].map((f) => f.lines));
  if (2 * most <= checked.length) return [];
  return [...fit].flatMap(([family, f]) => (f.lines === most ? [{ family, cost: f.cost }] : []));
}

/**
 * The family that the most checked lines fit, if that is more than half of
 * them and at least MIN_POEM_LINES, and two lines are not strained to fit it; on equal lines the one with the lowest
 * total cost, then the earlier in `order`, the matcher's search order.
 */
export function dominantMetre(
  lines: readonly Readable[],
  order: ReadonlyMap<string, number>,
): Dominant | null {
  const checked = lines.filter((l) => l.level !== "notChecked");
  const votes = new Map<string, Vote>();
  for (const l of checked)
    for (const [family, m] of bestPerFamily(l)) {
      const v = votes.get(family) ?? { family, lines: 0, cost: 0, alone: 0, metres: new Map() };
      v.lines++;
      v.cost += m.cost;
      v.alone += l.matches[0]?.cost ?? 0;
      v.metres.set(m.metreId, (v.metres.get(m.metreId) ?? 0) + 1);
      votes.set(family, v);
    }
  const at = (id: string): number => order.get(id) ?? Number.POSITIVE_INFINITY;
  const strained = (v: Vote): boolean => v.lines === 2 && v.cost - v.alone > MAX_PAIR_STRAIN;
  const ranked = [...votes.values()].sort(
    (a, b) => b.lines - a.lines || a.cost - b.cost || at(a.family) - at(b.family),
  );
  // A strained family cannot be the poem's, but it still counts as a runner-up.
  const first = ranked.findIndex((v) => !strained(v));
  const [top, next] = first < 0 ? [] : ranked.slice(first);
  if (!top || top.lines < MIN_POEM_LINES || 2 * top.lines <= checked.length) return null;
  const [metreId] = [...top.metres].sort(([a, n], [b, m]) => m - n || at(a) - at(b))[0] ?? [
    top.family,
  ];
  const margin: Margin =
    next && next.lines === top.lines && next.cost - top.cost <= CLOSE_COST ? "close" : "clear";
  return { metreId, family: top.family, margin };
}

/** The poem of scanned lines; a pinned metre is the poem's whatever the lines say (R-RNK-060). */
export function poemResult(
  lines: readonly LineResult[],
  order: ReadonlyMap<string, number>,
  pin: { readonly id: string; readonly family: string } | null,
): PoemResult {
  const dominant: Dominant | null = pin
    ? { metreId: pin.id, family: pin.family, margin: "clear" }
    : dominantMetre(lines, order);
  return {
    lines: [...lines],
    dominant,
    free: null,
    missingZer: null,
    outliers: dominant
      ? lines.flatMap((l, i) =>
          l.level !== "notChecked" && !l.matches.some((m) => m.family === dominant.family)
            ? [i]
            : [],
        )
      : [],
  };
}
