// SPDX-License-Identifier: GPL-2.0-only
// Statistics of the evaluation protocol (docs/evidence/eval-protocol.md §6):
// the percentile bootstrap over poems [R50], the paired bootstrap test of
// Berg-Kirkpatrick, Burkett and Klein [R49], Holm's procedure [R47],
// McNemar's exact test [R46] and Cohen's kappa [R48].

import { createHash } from "node:crypto";
import { mulberry32 } from "../corpus/broken.ts";

/** A resampling unit (a poem or an article) and its lines' scores in [0, 1]. */
export interface Unit {
  readonly id: string;
  readonly scores: readonly number[];
}

/** Lines correct over lines scored, pooled over the units. */
export function rateOf(units: readonly Unit[]): number {
  let sum = 0;
  let n = 0;
  for (const u of units)
    for (const s of u.scores) {
      sum += s;
      n++;
    }
  return n === 0 ? Number.NaN : sum / n;
}

/** A seed from a seed string: the first four bytes of its SHA-256, big-endian. */
export const seedOf = (s: string): number =>
  createHash("sha256").update(s).digest().readUInt32BE(0);

/**
 * `b` bootstrap resamples of the units, the statistic computed on each. With
 * several unit lists (one per system) every resample draws the same units
 * from each, so a difference between systems is paired; the lists must name
 * the same units in the same order.
 */
export function bootstrap(
  sets: readonly (readonly Unit[])[],
  stat: (resampled: readonly Unit[][]) => number,
  b: number,
  seed: string,
): number[] {
  const first = sets[0] ?? [];
  for (const s of sets)
    if (s.length !== first.length || s.some((u, i) => u.id !== first[i]?.id))
      throw new Error("bootstrap: paired sets must list the same units in the same order");
  const rng = mulberry32(seedOf(seed));
  const n = first.length;
  const out: number[] = [];
  for (let k = 0; k < b; k++) {
    const pick = Array.from({ length: n }, () => Math.floor(rng() * n));
    out.push(stat(sets.map((s) => pick.map((i) => s[i] as Unit))));
  }
  return out;
}

const sorted = (xs: readonly number[]): number[] => xs.toSorted((a, b) => a - b);

/**
 * Two-sided percentile interval: with B resamples and level 1 − α, the
 * order statistics floor(Bα/2) + 1 and ceil(B(1 − α/2)), so equally many
 * resamples fall below and above it (250 each for B = 10,000 at 95%).
 */
export function percentileCI(stats: readonly number[], level: number): [number, number] {
  const s = sorted(stats);
  const a = (1 - level) / 2;
  const lo = Math.floor(s.length * a);
  const hi = Math.ceil(s.length * (1 - a)) - 1;
  return [s[lo] ?? Number.NaN, s[hi] ?? Number.NaN];
}

/** Upper end of the one-sided interval at `level`: order statistic ceil(B · level). */
export function oneSidedUpper(stats: readonly number[], level: number): number {
  const s = sorted(stats);
  return s[Math.ceil(s.length * level) - 1] ?? Number.NaN;
}

/**
 * One-sided p of the paired bootstrap test: (1 + #{b : δ*_b > 2δ}) / (B + 1).
 * The test asks whether δ > 0 is chance; a δ of zero or less is no evidence
 * for the hypothesis, so p is 1 (§6).
 */
export function bkkP(delta: number, resampled: readonly number[]): number {
  if (!(delta > 0)) return 1;
  let c = 0;
  for (const d of resampled) if (d > 2 * delta) c++;
  return (1 + c) / (resampled.length + 1);
}

/** Holm's step-down procedure: which hypotheses are rejected at `alpha`, and adjusted p, in input order. */
export function holm(
  ps: readonly number[],
  alpha: number,
): { readonly reject: boolean[]; readonly adjusted: number[] } {
  const m = ps.length;
  const order = ps.map((p, i) => ({ p, i })).sort((a, b) => a.p - b.p || a.i - b.i);
  const reject = Array<boolean>(m).fill(false);
  const adjusted = Array<number>(m).fill(1);
  let stopped = false;
  let running = 0;
  order.forEach(({ p, i }, k) => {
    if (!stopped && p <= alpha / (m - k)) reject[i] = true;
    else stopped = true;
    running = Math.max(running, Math.min(1, (m - k) * p));
    adjusted[i] = running;
  });
  return { reject, adjusted };
}

/** McNemar's exact test, two-sided: b and c are the discordant counts. */
export function mcnemarExact(b: number, c: number): number {
  const n = b + c;
  if (n === 0) return 1;
  const k = Math.min(b, c);
  // Sum C(n, i) / 2^n for i ≤ k. Term by term, each step multiplies by
  // (n − i + 1) / i, which is exact for counts this size; logs past n = 1000,
  // where 2^-n would underflow.
  let tail = 0;
  if (n <= 1000) {
    let term = 2 ** -n;
    for (let i = 0; i <= k; i++) {
      if (i > 0) term = (term * (n - i + 1)) / i;
      tail += term;
    }
  } else {
    let logC = 0;
    for (let i = 0; i <= k; i++) {
      if (i > 0) logC += Math.log(n - i + 1) - Math.log(i);
      tail += Math.exp(logC - n * Math.LN2);
    }
  }
  return Math.min(1, 2 * tail);
}

/** Cohen's kappa of two annotators' labels; NaN when chance agreement is 1. */
export function cohenKappa(a: readonly string[], b: readonly string[]): number {
  if (a.length !== b.length || a.length === 0)
    throw new Error("kappa: label lists differ in length or are empty");
  const n = a.length;
  let agree = 0;
  const ca = new Map<string, number>();
  const cb = new Map<string, number>();
  a.forEach((x, i) => {
    const y = b[i] ?? "";
    if (x === y) agree++;
    ca.set(x, (ca.get(x) ?? 0) + 1);
    cb.set(y, (cb.get(y) ?? 0) + 1);
  });
  let pe = 0;
  for (const [k, v] of ca) pe += (v / n) * ((cb.get(k) ?? 0) / n);
  const po = agree / n;
  return pe === 1 ? Number.NaN : (po - pe) / (1 - pe);
}
