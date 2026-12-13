// SPDX-License-Identifier: GPL-2.0-only
// Summaries of timings (WP-QA-04): nearest-rank percentiles, so a reported
// p95 is a time that was measured.

export interface Summary {
  readonly n: number;
  readonly median: number;
  readonly p95: number;
  readonly max: number;
}

/** The nearest-rank percentile: the smallest value with at least p% at or below it. */
export function percentile(values: readonly number[], p: number): number {
  if (values.length === 0) throw new RangeError("no values");
  if (!(p > 0 && p <= 100)) throw new RangeError(`percentile ${p}`);
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.ceil((p / 100) * sorted.length) - 1] as number;
}

export const summarise = (values: readonly number[]): Summary => ({
  n: values.length,
  median: percentile(values, 50),
  p95: percentile(values, 95),
  max: percentile(values, 100),
});
