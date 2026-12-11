// SPDX-License-Identifier: GPL-2.0-only
// Statistics of the evaluation protocol (docs/evidence/eval-protocol.md §6),
// against exact values: textbook examples, values worked by hand, Python's
// hashlib, and an exhaustive bootstrap on a tiny input.

import { describe, expect, test } from "bun:test";
import {
  bkkP,
  bootstrap,
  cohenKappa,
  compare,
  holm,
  type LineScore,
  mcnemarExact,
  nonInferior,
  oneSidedUpper,
  percentileCI,
  rateOf,
  seedOf,
  type Unit,
} from "../src/eval/index.ts";

describe("seed", () => {
  test("first four bytes of SHA-256, big-endian (values from Python hashlib)", () => {
    expect(seedOf("zihaf-eval-1-boot")).toBe(626764794);
    expect(seedOf("x")).toBe(762385986);
  });
});

describe("percentile interval", () => {
  const stats = Array.from({ length: 100 }, (_, i) => 100 - i); // 100..1, unsorted on purpose
  test("95%: as many resamples left out below as above (2 of 100 each side)", () => {
    expect(percentileCI(stats, 0.95)).toEqual([3, 98]);
  });
  test("one-sided 95% upper end: 5 of 100 above it", () => {
    expect(oneSidedUpper(stats, 0.95)).toBe(95);
  });
  test("B = 10,000 leaves 250 out on each side", () => {
    const big = Array.from({ length: 10_000 }, (_, i) => i + 1);
    expect(percentileCI(big, 0.95)).toEqual([251, 9750]);
  });
});

describe("paired bootstrap test (Berg-Kirkpatrick et al.)", () => {
  test("p = (1 + #{δ* > 2δ}) / (B + 1)", () => {
    expect(bkkP(0.1, [0.3, 0.25, 0.1, 0, -0.1])).toBe(3 / 6);
    expect(bkkP(0.1, [0.2, 0.2, 0.2])).toBe(1 / 4); // equal to 2δ does not count
  });
  test("an observed difference that is not in the hypothesis' direction gives p = 1", () => {
    expect(bkkP(0, [0, 0.1])).toBe(1);
    expect(bkkP(-0.2, [-0.5, -0.1])).toBe(1);
  });
});

describe("Holm", () => {
  test("textbook case: two rejected, adjusted p in input order", () => {
    const r = holm([0.01, 0.04, 0.03, 0.005], 0.05);
    expect(r.reject).toEqual([true, false, false, true]);
    // 0.005×4, max(0.02, 0.01×3), max(0.03, 0.03×2), max(0.06, 0.04×1)
    expect(r.adjusted.map((p) => +p.toFixed(10))).toEqual([0.03, 0.06, 0.06, 0.02]);
  });
  test("stops at the first non-rejection even if a later p is small enough alone", () => {
    // 0.03 > 0.05/2 stops the procedure, so 0.04 is kept although 0.04 ≤ 0.05/1.
    expect(holm([0.03, 0.04], 0.05).reject).toEqual([false, false]);
    expect(holm([0.02, 0.04], 0.05).reject).toEqual([true, true]);
  });
  test("adjusted p never exceeds 1", () => {
    expect(holm([0.6, 0.9], 0.05).adjusted).toEqual([1, 1]);
  });
});

describe("McNemar exact", () => {
  test("b = 1, c = 9: 2 × (C(10,0) + C(10,1)) / 2¹⁰", () => {
    expect(mcnemarExact(1, 9)).toBe(22 / 1024);
    expect(mcnemarExact(9, 1)).toBe(22 / 1024);
  });
  test("balanced or empty: p = 1", () => {
    expect(mcnemarExact(5, 5)).toBe(1);
    expect(mcnemarExact(0, 0)).toBe(1);
  });
  test("b = 0, c = 6: 2 / 64", () => {
    expect(mcnemarExact(0, 6)).toBe(2 / 64);
  });
});

describe("Cohen's kappa", () => {
  test("textbook 2×2 table (20, 5, 10, 15): κ = 0.4", () => {
    const a = [...Array(25).fill("y"), ...Array(25).fill("n")];
    const b = [
      ...Array(20).fill("y"),
      ...Array(5).fill("n"),
      ...Array(10).fill("y"),
      ...Array(15).fill("n"),
    ];
    expect(cohenKappa(a, b)).toBeCloseTo(0.4, 12);
  });
  test("perfect agreement on two categories is 1; one category only is undefined", () => {
    expect(cohenKappa(["a", "b"], ["a", "b"])).toBe(1);
    expect(cohenKappa(["a", "a"], ["a", "a"])).toBeNaN();
  });
  test("different lengths are an error", () => {
    expect(() => cohenKappa(["a"], ["a", "b"])).toThrow();
  });
});

// Three poems: A has two lines right, B one line wrong, C one of three right.
const units: Unit[] = [
  { id: "A", scores: [1, 1] },
  { id: "B", scores: [0] },
  { id: "C", scores: [1, 0, 0] },
];

describe("bootstrap over poems", () => {
  test("rate is lines correct over lines scored, pooled across poems", () => {
    expect(rateOf(units)).toBe(3 / 6);
  });
  test("one poem: every resample is the observed rate", () => {
    const one = [{ id: "A", scores: [1, 0, 0, 1] }];
    expect(new Set(bootstrap([one], (u) => rateOf(u[0] ?? []), 200, "s"))).toEqual(new Set([0.5]));
  });
  test("the same seed gives the same resamples; another seed does not", () => {
    const f = (u: readonly Unit[][]): number => rateOf(u[0] ?? []);
    expect(bootstrap([units], f, 50, "s")).toEqual(bootstrap([units], f, 50, "s"));
    expect(bootstrap([units], f, 50, "s")).not.toEqual(bootstrap([units], f, 50, "t"));
  });
  test("its mean approaches the exhaustive bootstrap's (all 27 resamples)", () => {
    let sum = 0;
    for (const i of [0, 1, 2])
      for (const j of [0, 1, 2])
        for (const k of [0, 1, 2])
          sum += rateOf([units[i], units[j], units[k]].filter((u) => u !== undefined));
    const exact = sum / 27;
    const stats = bootstrap([units], (u) => rateOf(u[0] ?? []), 10_000, "zihaf-eval-1-boot");
    expect(Math.abs(stats.reduce((a, b) => a + b, 0) / stats.length - exact)).toBeLessThan(0.005);
  });
  test("its interval matches the exhaustive bootstrap's quantiles", () => {
    // All 27 resamples, equally likely, sorted.
    const all: number[] = [];
    for (const i of [0, 1, 2])
      for (const j of [0, 1, 2])
        for (const k of [0, 1, 2])
          all.push(rateOf([units[i], units[j], units[k]].filter((u) => u !== undefined)));
    all.sort((a, b) => a - b);
    const stats = bootstrap([units], (u) => rateOf(u[0] ?? []), 10_000, "zihaf-eval-1-boot");
    // The extremes 0 (BBB) and 1 (AAA) each have probability 1/27 ≈ 3.7%, above
    // 2.5%, so the 95% interval is the exhaustive minimum and maximum.
    expect([all[0], all[26]]).toEqual([0, 1]);
    expect(percentileCI(stats, 0.95)).toEqual([0, 1]);
    // At 80% the lower tail is 10%: past the 1/27 at 0, so the next value up.
    expect(percentileCI(stats, 0.8)[0]).toBe(all.find((x) => x > 0) ?? Number.NaN);
  });
  test("paired: both systems are resampled on the same poems", () => {
    // System 2 equals system 1 on every poem, so every paired difference is 0.
    const diffs = bootstrap(
      [units, units],
      (u) => rateOf(u[0] ?? []) - rateOf(u[1] ?? []),
      500,
      "s",
    );
    expect(new Set(diffs)).toEqual(new Set([0]));
  });
  test("paired sets must list the same poems in the same order", () => {
    expect(() => bootstrap([units, units.slice(1)], () => 0, 10, "s")).toThrow();
  });
});

describe("comparing two systems", () => {
  const ls = (unit: string, id: string, score: number): LineScore => ({
    id,
    unit,
    score,
    answered: true,
  });
  const good = [ls("p", "1", 1), ls("p", "2", 1), ls("q", "3", 1)];
  const bad = [ls("p", "1", 0), ls("p", "2", 0), ls("q", "3", 0)];
  test("identical systems: δ = 0, interval [0, 0], p = 1", () => {
    const c = compare(good, good, { better: "higher", resamples: 100, seed: "s" });
    expect([c.delta, c.ci, c.p]).toEqual([0, [0, 0], 1]);
    expect(c.mcnemar).toEqual({ b: 0, c: 0, p: 1 });
  });
  test("better on every line: every resample has δ* = 1, never above 2δ = 2, so p = 1/(B+1)", () => {
    const c = compare(good, bad, { better: "higher", resamples: 99, seed: "s" });
    expect([c.delta, c.ci, c.p]).toEqual([1, [1, 1], 1 / 100]);
    expect(c.mcnemar).toEqual({ b: 3, c: 0, p: 2 / 8 });
  });
  test("'lower is better' turns the difference round (acceptance of broken lines)", () => {
    expect(compare(bad, good, { better: "lower", resamples: 9, seed: "s" }).delta).toBe(1);
  });
  test("partial credit: no McNemar", () => {
    const half = [ls("p", "1", 0.5), ls("p", "2", 1), ls("q", "3", 1)];
    expect(compare(half, good, { better: "higher", resamples: 9, seed: "s" }).mcnemar).toBeNull();
  });
  test("different lines are an error", () => {
    expect(() =>
      compare(good, good.slice(1), { better: "higher", resamples: 9, seed: "s" }),
    ).toThrow();
  });
  test("H3's verse condition: baseline − Zihaf's one-sided upper end below 1 point", () => {
    expect(nonInferior(good, good, { margin: 0.01, resamples: 100, seed: "s" }).holds).toBe(true);
    expect(nonInferior(bad, good, { margin: 0.01, resamples: 100, seed: "s" }).holds).toBe(false);
  });
});
