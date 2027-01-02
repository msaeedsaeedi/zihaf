// SPDX-License-Identifier: GPL-2.0-only
// WP-ENG-14: the bit-parallel kernel must agree with the reference matcher,
// on the set of matches and on the cheapest path for each (ADR-007 amended).

import { describe, expect, test } from "bun:test";
import * as fc from "fast-check";
import {
  CONSONANT_CARRIED,
  cheapestPath,
  compile,
  type Counters,
  type Edge,
  type Lattice,
  MAX_AUTOMATON_TOKENS,
  matchAll,
  type Pattern,
  PLAIN,
  scanExact,
  VOWEL_CARRIED,
} from "../src/internal.ts";
import { longHindiCase, scanCase } from "./arbitraries.ts";
import { allPaths, referenceScan } from "./reference.ts";

const RUNS = 10_000;
const plain = (weights: string, cost = 0): Edge => ({
  from: PLAIN,
  to: PLAIN,
  weights: weights.split("") as Edge["weights"],
  cost,
});
const fixed = (tokens: string, caesuras: number[] = []): Pattern => ({
  tokens: tokens.split("") as Pattern["tokens"],
  caesuras,
});

describe("ADR-007: kernel agrees with the reference matcher", () => {
  test(`exact matches, ${RUNS} random lattices`, async () => {
    await fc.assert(
      fc.property(scanCase, ({ lattice, patterns }) => {
        const expected = referenceScan(lattice, patterns).map((m) => m.pattern);
        expect(matchAll(lattice, compile(patterns))).toEqual(expected);
      }),
      { numRuns: RUNS },
    );
  });

  test(`cheapest path per match, ${RUNS} random lattices`, async () => {
    await fc.assert(
      fc.property(scanCase, ({ lattice, patterns }) => {
        expect(scanExact(lattice, patterns)).toEqual(referenceScan(lattice, patterns));
      }),
      { numRuns: RUNS },
    );
  });

  test("R-MTR-020: long Hindi patterns, automata over more than one machine word", async () => {
    await fc.assert(
      fc.property(longHindiCase, ({ lattice, patterns }) => {
        const expected = referenceScan(lattice, patterns);
        expect(matchAll(lattice, compile(patterns))).toEqual(expected.map((m) => m.pattern));
        expect(scanExact(lattice, patterns)).toEqual(expected);
      }),
      { numRuns: 300 },
    );
    // The cases reach past one word: more than 15 tokens, and matched.
    const sample = await fc.sample(longHindiCase, { numRuns: 100, seed: 3 });
    let wide = 0;
    for (const { lattice, patterns } of sample)
      for (const m of referenceScan(lattice, patterns))
        if ((patterns[m.pattern]?.tokens.length ?? 0) > 15) wide++;
    expect(wide).toBeGreaterThan(50);
  }, 30_000);

  test("the generated cases exercise what they claim to", async () => {
    const sample = await fc.sample(scanCase, { numRuns: 2000, seed: 42 });
    let withMatch = 0;
    let withPath = 0;
    let hindiMatch = 0;
    let splitCostMatch = 0;
    let caesuraMatch = 0;
    let carriedMatch = 0;
    let strictMatch = 0;
    let onlyFlexibleMatch = 0;
    let emptyCaesuraMatch = 0;
    let legacyCaesuraMatch = 0;
    let variableLength = 0;
    for (const { lattice, patterns } of sample) {
      const ms = referenceScan(lattice, patterns);
      if (allPaths(lattice).length > 0) withPath++;
      if (ms.length > 0) withMatch++;
      if (lattice.some((es) => new Set(es.map((e) => e.weights.length)).size > 1)) variableLength++;
      for (const m of ms) {
        const p = patterns[m.pattern];
        if (p?.tokens.includes("L")) hindiMatch++;
        if ((p?.splitCost ?? 0) > 0) splitCostMatch++;
        if ((p?.caesuras.length ?? 0) > 0) caesuraMatch++;
        if (p?.tokens.includes("S")) strictMatch++;
        if (p?.tokens.includes("X")) onlyFlexibleMatch++;
        if ((p?.legacyCaesuras?.length ?? 0) > 0) legacyCaesuraMatch++;
        if (m.path.some((ei, w) => (lattice[w]?.[ei]?.to ?? PLAIN) !== PLAIN)) carriedMatch++;
        if (
          (p?.caesuras.length ?? 0) > 0 &&
          m.path.some((ei, w) => lattice[w]?.[ei]?.weights.length === 0)
        )
          emptyCaesuraMatch++;
      }
    }
    // Random carries leave many lattices with no path that ends plain; of
    // those with one, nearly all have a match to compare.
    expect(withPath).toBeGreaterThan(sample.length * 0.4);
    expect(withMatch).toBeGreaterThan(withPath * 0.9);
    expect(variableLength).toBeGreaterThan(sample.length * 0.5);
    expect(hindiMatch).toBeGreaterThan(100);
    expect(splitCostMatch).toBeGreaterThan(100);
    expect(caesuraMatch).toBeGreaterThan(100);
    expect(carriedMatch).toBeGreaterThan(100);
    expect(strictMatch).toBeGreaterThan(100);
    expect(onlyFlexibleMatch).toBeGreaterThan(100);
    expect(emptyCaesuraMatch).toBeGreaterThan(20);
    expect(legacyCaesuraMatch).toBeGreaterThan(100);
  });
});

describe("worked examples", () => {
  test("R-CRW-010: دل as = or -x keeps both offsets apart", () => {
    // Plain دل is one syllable; with izafat it is two. Merging the two paths
    // at the boundary would compare اب with the wrong pattern position.
    const lattice: Lattice = [
      [plain("="), { from: PLAIN, to: PLAIN, weights: ["-", "x"], cost: 3 }],
      [plain("=")],
    ];
    const patterns = [fixed("=="), fixed("-=="), fixed("-=-")];
    expect(scanExact(lattice, patterns)).toEqual([
      { pattern: 0, cost: 0, path: [0, 0] },
      { pattern: 1, cost: 3, path: [1, 0] },
    ]);
  });

  test("R-CRW-030: alif-wasl path dl·ab reaches the same state as the plain path", () => {
    const lattice: Lattice = [
      [plain("="), { from: PLAIN, to: CONSONANT_CARRIED, weights: ["-"], cost: 2 }],
      [plain("="), { from: CONSONANT_CARRIED, to: PLAIN, weights: ["="], cost: 0 }],
    ];
    expect(scanExact(lattice, [fixed("=="), fixed("-=")])).toEqual([
      { pattern: 0, cost: 0, path: [0, 0] },
      { pattern: 1, cost: 2, path: [1, 1] },
    ]);
  });

  test("R-MTR-010: no word across a caesura, and none at a carried boundary", () => {
    const lattice: Lattice = [
      [plain("=="), { from: PLAIN, to: VOWEL_CARRIED, weights: ["=", "="], cost: 0 }],
      [plain("="), { from: VOWEL_CARRIED, to: PLAIN, weights: ["="], cost: 0 }],
    ];
    expect(matchAll(lattice, compile([fixed("===", [2])]))).toEqual([0]); // plain boundary at 2
    expect(matchAll(lattice, compile([fixed("===", [1])]))).toEqual([]); // inside the first word
    const carriedOnly: Lattice = [
      [{ from: PLAIN, to: VOWEL_CARRIED, weights: ["=", "="], cost: 0 }],
      [{ from: VOWEL_CARRIED, to: PLAIN, weights: ["="], cost: 0 }],
    ];
    expect(matchAll(carriedOnly, compile([fixed("===", [2])]))).toEqual([]);
  });

  test("R-MTR-002: a pattern's own cost adds to its match", () => {
    const lat: Lattice = [[plain("=", 1), plain("x", 0)], [plain("-")]];
    // The path cost picks reading 1 (cost 0); the pattern adds 2.
    expect(scanExact(lat, [{ tokens: ["=", "-"], caesuras: [], cost: 2 }])).toEqual([
      { pattern: 0, cost: 2, path: [1, 0] },
    ]);
    expect(scanExact(lat, [{ tokens: ["=", "-"], caesuras: [] }])).toEqual([
      { pattern: 0, cost: 0, path: [1, 0] },
    ]);
  });

  test("R-MTR-002: in parity the extra final short takes -, not x", () => {
    const p: Pattern = { tokens: ["=", "S"], caesuras: [] };
    expect(scanExact([[plain("=-")]], [p])).toEqual([{ pattern: 0, cost: 0, path: [0] }]);
    expect(scanExact([[plain("=x")]], [p])).toEqual([]);
    expect(scanExact([[plain("==")]], [p])).toEqual([]);
    // An x elsewhere still fills a long or a short.
    expect(scanExact([[plain("x-")]], [p])).toEqual([{ pattern: 0, cost: 0, path: [0] }]);
  });

  test("R-MTR-003: in parity X is a syllable that only x fills", () => {
    const p: Pattern = { tokens: ["=", "X"], caesuras: [] };
    expect(scanExact([[plain("=x")]], [p])).toEqual([{ pattern: 0, cost: 0, path: [0] }]);
    expect(scanExact([[plain("==")]], [p])).toEqual([]);
    expect(scanExact([[plain("=-")]], [p])).toEqual([]);
  });

  test("R-MTR-010: a caesura after an empty reading needs the last boundary plain", () => {
    // Ataf: word 0 carries a vowel into the empty و, which ends plain at the
    // same offset. The boundary at syllable 1 is plain, so the caesura holds.
    const p: Pattern = { tokens: ["-", "-", "="], caesuras: [1] };
    const carried: Edge = { from: PLAIN, to: VOWEL_CARRIED, weights: ["-"], cost: 0 };
    const joined: Edge = { from: VOWEL_CARRIED, to: PLAIN, weights: [], cost: 0 };
    expect(scanExact([[carried], [joined], [plain("-=")]], [p])).toEqual([
      { pattern: 0, cost: 0, path: [0, 0, 0] },
    ]);
    // Still carried when the next syllable is read: no caesura.
    const stays: Edge = { from: VOWEL_CARRIED, to: VOWEL_CARRIED, weights: [], cost: 0 };
    const after: Edge = { from: VOWEL_CARRIED, to: PLAIN, weights: ["-", "="], cost: 0 };
    expect(scanExact([[carried], [stays], [after]], [p])).toEqual([]);
  });

  test("R-MTR-010: in parity only a word ending one past the caesura is checked", () => {
    // Pattern =|== with a legacy caesura after one syllable: the check falls
    // on words of two or more syllables that end at syllable 2.
    const p: Pattern = { tokens: ["=", "-", "="], caesuras: [], legacyCaesuras: [1] };
    const fits = (...words: string[]): boolean =>
      scanExact(
        words.map((w) => [plain(w)]),
        [p],
      ).length > 0;
    expect(fits("=-", "=")).toBe(true); // ends in a short
    expect(fits("=x", "=")).toBe(false); // x is not taken as the short
    expect(fits("=", "-", "=")).toBe(true); // a one-syllable word is not checked
    expect(fits("=-=")).toBe(true); // a word that runs past is not checked
    expect(fits("=", "-=")).toBe(true); // ends elsewhere
    const q: Pattern = { tokens: ["=", "=", "="], caesuras: [], legacyCaesuras: [1] };
    expect(scanExact([[plain("==")], [plain("=")]], [q])).toEqual([]);
    expect(scanExact([[plain("=")], [plain("==")]], [q])).toHaveLength(1);
  });

  test("R-MTR-020: a substitutable long accepts = or two shorts", () => {
    const hindi: Pattern = { tokens: ["L", "="], caesuras: [] };
    expect(matchAll([[plain("==")]], compile([hindi]))).toEqual([0]);
    expect(matchAll([[plain("--=")]], compile([hindi]))).toEqual([0]);
    expect(matchAll([[plain("-=")]], compile([hindi]))).toEqual([]);
    // Two shorts split across words still count as one long.
    expect(matchAll([[plain("-")], [plain("-=")]], compile([hindi]))).toEqual([0]);
  });

  test("work counters count states, edges and machine-word operations", () => {
    const counters: Counters = { states: 0, edges: 0, ops: 0 };
    matchAll([[plain("="), plain("-")], [plain("=")]], compile([fixed("==")]), counters);
    // The "-" reading kills "==" at once, so only one state survives word 1.
    // One AND per syllable read: "=" and "-" from the start, "=" after it.
    expect(counters).toEqual({ states: 2, edges: 3, ops: 3 });

    // 33 patterns need two machine words, so each AND costs two. No pattern
    // has a caesura, so no caesura mask is applied. The second edge merges
    // into the state the first made: an OR. Per edge 2 ANDs × 2 words.
    const wide: Counters = { states: 0, edges: 0, ops: 0 };
    const many = Array.from({ length: 33 }, () => fixed("=="));
    matchAll([[plain("=="), plain("x=")]], compile(many), wide);
    expect(wide).toEqual({ states: 1, edges: 2, ops: 4 + 4 + 2 });
    // With a caesura after the first syllable, each edge also clears it
    // inside the word: an AND NOT of 2 words.
    const cut: Counters = { states: 0, edges: 0, ops: 0 };
    matchAll([[plain("=="), plain("x=")]], compile([...many, fixed("==", [1])]), cut);
    expect(cut).toEqual({ states: 1, edges: 2, ops: 6 + 6 + 2 });

    // An automaton step is one operation per pattern.
    const auto: Counters = { states: 0, edges: 0, ops: 0 };
    matchAll([[plain("=-")]], compile([{ tokens: ["L"], caesuras: [] }]), auto);
    expect(auto).toEqual({ states: 1, edges: 1, ops: 2 });
  });
});

// The defect the review found: merging states by word boundary alone. A
// matcher that keeps only the first offset per boundary must be caught.
function matchWithoutOffsetKey(lattice: Lattice, patterns: readonly Pattern[]): number[] {
  let offset = 0;
  let live = new Set(patterns.map((_, i) => i));
  for (const edges of lattice) {
    let nextOffset: number | undefined;
    const nextLive = new Set<number>();
    for (const e of edges) {
      for (const i of live) {
        const p = patterns[i];
        if (p && e.weights.every((w, k) => w === "x" || w === p.tokens[offset + k]))
          nextLive.add(i);
      }
      nextOffset ??= offset + e.weights.length;
    }
    offset = nextOffset ?? offset;
    live = nextLive;
  }
  return [...live].filter((i) => patterns[i]?.tokens.length === offset).sort((a, b) => a - b);
}

test("ADR-007: the property test catches a matcher that merges across offsets", async () => {
  const plainOnly = scanCase.map(({ lattice, patterns }) => ({
    lattice: lattice.map((es) => es.map((e) => ({ ...e, from: PLAIN, to: PLAIN }))),
    patterns: patterns.filter((p) => !p.tokens.includes("L")).map((p) => ({ ...p, caesuras: [] })),
  }));
  const run = fc.assert(
    fc.property(plainOnly, ({ lattice, patterns }) => {
      expect(matchWithoutOffsetKey(lattice, patterns)).toEqual(
        referenceScan(lattice, patterns).map((m) => m.pattern),
      );
    }),
    { numRuns: 2000, seed: 7 },
  );
  await expect(run).rejects.toThrow("Property failed");
});

describe("§6.9: compile and cheapestPath reject patterns they cannot match", () => {
  const lat: Lattice = [[plain("=")], [plain("=")]];
  const bad = (p: Pattern): string => {
    const msgs = [
      () => compile([fixed("="), p]),
      () => cheapestPath(lat, [fixed("="), p], 1),
      () => scanExact(lat, [fixed("="), p]),
    ].map((f) => {
      try {
        f();
        return "accepted";
      } catch (e) {
        return (e as Error).message;
      }
    });
    // All three entry points give the same verdict.
    expect(new Set(msgs).size).toBe(1);
    return msgs[0] ?? "";
  };

  test("caesuras out of range, repeated, unordered or fractional", () => {
    const range = "caesuras must be increasing integers from 1 to 1";
    expect(bad(fixed("==", [2]))).toBe(`pattern 1: ${range}, got [2]`);
    expect(bad(fixed("==", [0]))).toBe(`pattern 1: ${range}, got [0]`);
    expect(bad(fixed("==", [-1]))).toBe(`pattern 1: ${range}, got [-1]`);
    expect(bad(fixed("==", [0.5]))).toBe(`pattern 1: ${range}, got [0.5]`);
    expect(bad(fixed("===", [1, 1]))).toContain("got [1,1]");
    expect(bad(fixed("===", [2, 1]))).toContain("got [2,1]");
    expect(bad(fixed("=", [1]))).toBe(
      "pattern 1: caesuras must be increasing integers from 1 to 0, got [1]",
    );
    // A pattern's cost is a whole number from 0.
    // Above 2^53 an added path cost would be lost.
    for (const cost of [-1, 0.5, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 53])
      expect(bad({ tokens: ["="], caesuras: [], cost })).toBe(
        `pattern 1: cost must be a whole number from 0, got ${cost}`,
      );
    expect(bad({ tokens: ["="], caesuras: [], cost: 0 })).toBe("accepted");
    expect(bad({ tokens: ["="], caesuras: [], cost: Number.MAX_SAFE_INTEGER })).toBe("accepted");
    // Legacy caesuras (parity, R-MTR-010) have the same range.
    expect(bad({ tokens: ["=", "="], caesuras: [], legacyCaesuras: [2] })).toBe(
      `pattern 1: legacy caesuras must be increasing integers from 1 to 1, got [2]`,
    );
    expect(bad({ tokens: ["=", "=", "="], caesuras: [], legacyCaesuras: [2, 1] })).toContain(
      "got [2,1]",
    );
  });

  test("unknown tokens and empty patterns", () => {
    expect(bad({ tokens: ["Y" as "="], caesuras: [] })).toBe(
      'pattern 1: token "Y" is not =, -, S, X or L',
    );
    expect(bad({ tokens: ["=", "" as "="], caesuras: [] })).toBe(
      'pattern 1: token "" is not =, -, S, X or L',
    );
    expect(bad({ tokens: [], caesuras: [] })).toBe("pattern 1: no tokens");
  });

  test("automaton limits at the boundary", () => {
    const l = (n: number): Pattern => ({
      tokens: Array.from({ length: n }, () => "L" as const),
      caesuras: [],
    });
    expect(MAX_AUTOMATON_TOKENS).toBe(63);
    expect(bad(l(MAX_AUTOMATON_TOKENS))).toBe("accepted");
    expect(bad(l(MAX_AUTOMATON_TOKENS + 1))).toBe("pattern 1: too long for the automaton track");
    expect(bad({ tokens: ["L", "="], caesuras: [1] })).toBe(
      "pattern 1: caesuras with substitutable longs are not supported",
    );
    expect(bad({ tokens: ["L", "="], caesuras: [], legacyCaesuras: [1] })).toBe(
      "pattern 1: caesuras with substitutable longs are not supported",
    );
    expect(bad({ tokens: ["L", "S"], caesuras: [] })).toBe(
      "pattern 1: S or X with substitutable longs is not supported",
    );
    expect(bad({ tokens: ["L", "X"], caesuras: [] })).toBe(
      "pattern 1: S or X with substitutable longs is not supported",
    );
  });

  test("valid edges are accepted and still match", () => {
    expect(bad(fixed("==", [1]))).toBe("accepted");
    expect(bad(fixed("="))).toBe("accepted");
    // A fixed pattern has no length limit; 16 syllables is a real metre length.
    expect(bad(fixed("=".repeat(16), [8]))).toBe("accepted");
    expect(scanExact(lat, [fixed("==", [1])])).toEqual([{ pattern: 0, cost: 0, path: [0, 0] }]);
  });
});
