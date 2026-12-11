// SPDX-License-Identifier: GPL-2.0-only
// Comparing two systems on the same lines (eval-protocol.md §6): the paired
// bootstrap over units, its interval and one-sided p, McNemar beside it, and
// H3's non-inferiority condition.

import type { LineScore } from "./score.ts";
import {
  bkkP,
  bootstrap,
  mcnemarExact,
  oneSidedUpper,
  percentileCI,
  rateOf,
  type Unit,
} from "./stats.ts";

/** Lines grouped by unit, units in sorted order so two systems pair up. */
export function unitsOf(scores: readonly LineScore[]): Unit[] {
  const by = new Map<string, number[]>();
  for (const s of scores) by.set(s.unit, [...(by.get(s.unit) ?? []), s.score]);
  return [...by.keys()].toSorted().map((id) => ({ id, scores: by.get(id) ?? [] }));
}

function paired(a: readonly LineScore[], b: readonly LineScore[]): void {
  const key = (s: readonly LineScore[]): string => s.map((x) => `${x.unit}\t${x.id}`).join("\n");
  if (key(a) !== key(b))
    throw new Error("compare: the two systems were not scored on the same lines");
}

export interface Comparison {
  readonly rate: number;
  readonly baselineRate: number;
  /** Difference in the hypothesis' direction: positive means the system is better. */
  readonly delta: number;
  readonly ci: [number, number];
  readonly p: number;
  /** Discordant lines (b: only the system right; c: only the baseline) and exact p; null with partial credit. */
  readonly mcnemar: { readonly b: number; readonly c: number; readonly p: number } | null;
}

export interface CompareOptions {
  /** `higher`: a higher rate is better (accuracy); `lower`: acceptance of broken lines or prose. */
  readonly better: "higher" | "lower";
  readonly resamples: number;
  readonly seed: string;
  readonly level?: number;
}

export function compare(
  system: readonly LineScore[],
  baseline: readonly LineScore[],
  o: CompareOptions,
): Comparison {
  paired(system, baseline);
  const sign = o.better === "higher" ? 1 : -1;
  const us = unitsOf(system);
  const ub = unitsOf(baseline);
  const rate = rateOf(us);
  const baselineRate = rateOf(ub);
  const delta = sign * (rate - baselineRate);
  const stats = bootstrap(
    [us, ub],
    ([s = [], b = []]) => sign * (rateOf(s) - rateOf(b)),
    o.resamples,
    o.seed,
  );
  const binary = [...system, ...baseline].every((s) => s.score === 0 || s.score === 1);
  let b = 0;
  let c = 0;
  system.forEach((s, i) => {
    const t = baseline[i]?.score ?? 0;
    // In the hypothesis' direction: for `lower`, not accepting is the good outcome.
    const sg = sign === 1 ? s.score : 1 - s.score;
    const bg = sign === 1 ? t : 1 - t;
    if (sg > bg) b++;
    else if (bg > sg) c++;
  });
  return {
    rate,
    baselineRate,
    delta,
    ci: percentileCI(stats, o.level ?? 0.95),
    p: bkkP(delta, stats),
    mcnemar: binary ? { b, c, p: mcnemarExact(b, c) } : null,
  };
}

/**
 * H3's verse condition: the upper end of the one-sided 95% interval for
 * (baseline − system) acceptance of real verse is below the margin.
 */
export function nonInferior(
  system: readonly LineScore[],
  baseline: readonly LineScore[],
  o: { readonly margin: number; readonly resamples: number; readonly seed: string },
): { readonly upper: number; readonly holds: boolean; readonly margin: number } {
  paired(system, baseline);
  const us = unitsOf(system);
  const ub = unitsOf(baseline);
  const stats = bootstrap(
    [us, ub],
    ([s = [], b = []]) => rateOf(b) - rateOf(s),
    o.resamples,
    o.seed,
  );
  const upper = oneSidedUpper(stats, 0.95);
  return { upper, holds: upper < o.margin, margin: o.margin };
}

/** A rate's 95% percentile interval, resampling units (§6: every rate gets one). */
export function rateCI(
  scores: readonly LineScore[],
  o: { readonly resamples: number; readonly seed: string; readonly level?: number },
): [number, number] {
  const us = unitsOf(scores);
  return percentileCI(
    bootstrap([us], ([u = []]) => rateOf(u), o.resamples, o.seed),
    o.level ?? 0.95,
  );
}
