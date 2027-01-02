// SPDX-License-Identifier: GPL-2.0-only
// WP-ENG-08: islah's approximate pass and weighted alignment must agree with
// the definition of an edit, enumerated (test/reference.ts).

import { describe, expect, test } from "bun:test";
import * as fc from "fast-check";
import {
  type AlignedSyllable,
  type Alignment,
  alignmentCosts,
  cheapestAlignment,
  cheapestPath,
  compile,
  type Edge,
  type EditCosts,
  fewestEdits,
  type Fix,
  type Lattice,
  type Pattern,
  PLAIN,
  VOWEL_CARRIED,
} from "../src/internal.ts";
import { lattice as anyLattice, scanCase } from "./arbitraries.ts";
import { referenceAlign } from "./reference.ts";

const RUNS = 3000;
const COSTS: EditCosts = { word: 3, sub: 4, ins: 5, del: 6 };
const word = (weights: string, over: Partial<Edge> = {}): Edge[] => [
  { from: PLAIN, to: PLAIN, weights: weights.split("") as Edge["weights"], cost: 0, ...over },
];
const metre = (tokens: string, caesuras: number[] = []): Pattern => ({
  tokens: tokens.split("") as Pattern["tokens"],
  caesuras,
});
const wordsOf = (f: Fix): string =>
  [...new Set(f.syllables.filter((s) => s.op !== "match").map((s) => s.word))].join();
const opCost = (s: AlignedSyllable): number => (s.op === "match" ? 0 : COSTS[s.op]);

// Short lines and patterns keep the enumeration small; the parity profile's
// tokens are not islah's (R-ISL-001).
const improvedOnly = (p: Pattern): Pattern => {
  const { legacyCaesuras: _, ...rest } = p;
  return { ...rest, tokens: p.tokens.map((t) => (t === "S" ? "-" : t === "X" ? "=" : t)) };
};
const small = scanCase
  .map(({ lattice, patterns }) => ({
    lattice: lattice.slice(0, 3).map((es) => es.slice(0, 3)),
    patterns: patterns.map(improvedOnly).filter((p) => p.tokens.length <= 6),
  }))
  .filter((c) => c.patterns.length > 0);
const budget = fc.nat(3);
const costs: fc.Arbitrary<EditCosts> = fc.record({
  word: fc.nat(4),
  sub: fc.integer({ min: 1, max: 5 }),
  ins: fc.integer({ min: 1, max: 5 }),
  del: fc.integer({ min: 1, max: 5 }),
});

describe("R-ISL-010: islah agrees with the enumerated definition", () => {
  test(`fewest edits per pattern, ${RUNS} random lattices`, async () => {
    let near = 0;
    await fc.assert(
      fc.property(small, budget, ({ lattice, patterns }, b) => {
        const want = patterns.map((p) => referenceAlign(lattice, p, b, COSTS)?.fewest);
        near += want.filter((n) => n !== undefined && n > 0).length;
        expect(fewestEdits(lattice, compile(patterns), b)).toEqual(want);
      }),
      { numRuns: RUNS },
    );
    // Enough near misses to mean something; about RUNS / 1.85 are drawn, within a tenth.
    expect(near).toBeGreaterThan(RUNS / 3);
  });

  test(`R-ISL-030: cheapest cost and every tied choice of words, ${RUNS} random lattices`, async () => {
    let tied = 0;
    await fc.assert(
      fc.property(small, budget, costs, ({ lattice, patterns }, b, c) => {
        for (const p of patterns) {
          const got = cheapestAlignment(lattice, p, b, c);
          const want = referenceAlign(lattice, p, b, c);
          expect(got && { cost: got.cost, words: got.fixes.map(wordsOf).sort() }).toEqual(
            want && { cost: want.cost, words: [...want.words] },
          );
          if ((got?.fixes.length ?? 0) > 1) tied++;
        }
      }),
      { numRuns: RUNS },
    );
    expect(tied).toBeGreaterThan(RUNS / 10);
  });

  test("with no edits it is the exact matcher's cheapest path", async () => {
    await fc.assert(
      fc.property(small, ({ lattice, patterns }) => {
        patterns.forEach((p, i) => {
          const exact = cheapestPath(lattice, patterns, i);
          const got = cheapestAlignment(lattice, p, 0, COSTS);
          expect(got && { cost: got.cost, path: got.fixes[0]?.path }).toEqual(
            exact && { cost: exact.cost, path: exact.path },
          );
        });
      }),
      { numRuns: RUNS },
    );
  });

  test("a ceiling drops what costs more and changes nothing else", async () => {
    let dropped = 0;
    await fc.assert(
      fc.property(small, budget, fc.nat(30), ({ lattice, patterns }, b, ceiling) => {
        for (const p of patterns) {
          const free = cheapestAlignment(lattice, p, b, COSTS);
          const within = free !== undefined && free.cost <= ceiling;
          if (free && !within) dropped++;
          expect(cheapestAlignment(lattice, p, b, COSTS, ceiling)).toEqual(
            within ? free : undefined,
          );
          if (free) expect(cheapestAlignment(lattice, p, b, COSTS, free.cost)).toEqual(free);
        }
      }),
      { numRuns: RUNS },
    );
    expect(dropped).toBeGreaterThan(100);
  });

  // FR-ISL-02: the alignment covers the line and the metre, and adds up.
  test("FR-ISL-02: each fix covers every syllable and its costs add up", async () => {
    await fc.assert(
      fc.property(small, budget, ({ lattice, patterns }, b) => {
        for (const p of patterns) {
          if (p.tokens.includes("L")) continue;
          const a = cheapestAlignment(lattice, p, b, COSTS);
          for (const f of a?.fixes ?? []) {
            const read = f.path.map((e, w) => lattice[w]?.[e] as Edge);
            const own = f.syllables.filter((s) => s.op !== "ins");
            expect(own.map((s) => [s.word, s.syllable])).toEqual(
              read.flatMap((e, w) => e.weights.map((_, k) => [w, k])),
            );
            expect(f.syllables.flatMap((s) => s.expected ?? []).join("")).toBe(p.tokens.join(""));
            const edited = wordsOf(f) === "" ? 0 : wordsOf(f).split(",").length;
            expect(a?.cost ?? -1).toBe(
              read.reduce((n, e) => n + e.cost, 0) +
                f.syllables.reduce((n, s) => n + opCost(s), 0) +
                edited * COSTS.word +
                (p.cost ?? 0),
            );
            expect(f.edits).toBe(f.syllables.filter((s) => s.op !== "match").length);
          }
        }
      }),
      { numRuns: RUNS },
    );
  });

  test("a lattice no path of which ends plain has no alignment", async () => {
    await fc.assert(
      fc.property(anyLattice, (lat) => {
        const open = lat.map((es) => es.map((e) => ({ ...e, to: VOWEL_CARRIED })));
        expect(cheapestAlignment(open, metre("=-="), 3, COSTS)).toBeUndefined();
        expect(fewestEdits(open, compile([metre("=-=")]), 3)).toEqual([undefined]);
      }),
      { numRuns: 200 },
    );
  });
});

// The cost pass builds no fixes, so islah ranks its metres with it and aligns
// only those it lists. It has to give cheapestAlignment's cost exactly.
describe("R-ISL-010: the cost alone is the alignment's cost", () => {
  // Whole lattices and patterns with caesuras and splits, past what the
  // enumeration can afford, with the pattern's own costs set too.
  const large = fc.record({
    c: scanCase,
    splitCost: fc.nat(3),
    cost: fc.nat(3),
  });

  test(`as cheapestAlignment, with and without a ceiling, ${RUNS} random lattices`, async () => {
    let found = 0;
    let none = 0;
    await fc.assert(
      fc.property(
        large,
        budget,
        costs,
        fc.nat(40),
        ({ c: { lattice, patterns }, ...own }, b, c, ceiling) => {
          const costOf = alignmentCosts(lattice, b, c);
          for (const x of patterns) {
            const p = { ...improvedOnly(x), ...own };
            const want = cheapestAlignment(lattice, p, b, c)?.cost;
            if (want === undefined) none++;
            else found++;
            expect(costOf(p)).toBe(want);
            const within = want !== undefined && want <= ceiling ? want : undefined;
            expect(costOf(p, ceiling)).toBe(within);
            if (want !== undefined) expect(costOf(p, want)).toBe(want);
          }
        },
      ),
      { numRuns: RUNS },
    );
    expect(found).toBeGreaterThan(RUNS / 2);
    expect(none).toBeGreaterThan(RUNS / 10);
  });

  test(`as the enumerated definition, ${RUNS} random lattices`, async () => {
    await fc.assert(
      fc.property(small, budget, costs, ({ lattice, patterns }, b, c) => {
        for (const p of patterns)
          expect(alignmentCosts(lattice, b, c)(p)).toBe(referenceAlign(lattice, p, b, c)?.cost);
      }),
      { numRuns: RUNS },
    );
  });

  test("R-MTR-010: only a word that starts at the caesura crosses it", () => {
    // After a deletion the word still starts there; after a syllable it does not.
    const lat = [word("=="), word("-=-")];
    const p = metre("===", [2]);
    expect(alignmentCosts(lat, 3, COSTS)(p)).toBe(cheapestAlignment(lat, p, 3, COSTS)?.cost);
    const carried = [word("=", { to: VOWEL_CARRIED }), word("==", { from: VOWEL_CARRIED })];
    const q = metre("===", [1]);
    expect(alignmentCosts(carried, 3, COSTS)(q)).toBe(
      cheapestAlignment(carried, q, 3, COSTS)?.cost,
    );
  });

  test("R-ISL-001: the parity profile's patterns are refused", () => {
    expect(() => alignmentCosts([word("=")], 3, COSTS)(metre("=S"))).toThrow("parity");
  });
});

describe("R-ISL-010: worked cases", () => {
  const align = (l: Lattice, p: Pattern, b = 3): Alignment | undefined =>
    cheapestAlignment(l, p, b, COSTS);
  const edits = (f: Fix | undefined): unknown[] =>
    (f?.syllables ?? [])
      .filter((s) => s.op !== "match")
      .map((s) => [s.op, s.word, s.syllable, s.expected]);

  test("a long where the metre needs a short is placed in its word", () => {
    const a = align([word("-="), word("=="), word("-=")], metre("-=-=-="));
    expect(a?.cost).toBe(COSTS.word + COSTS.sub);
    expect(a?.fixes.map(edits)).toEqual([[["sub", 1, 0, "-"]]]);
  });

  test("two edits in one word beat one each in two words", () => {
    // Either the middle word is wrong twice, or its neighbours once each.
    const a = align([word("="), word("--"), word("=")], metre("===="));
    expect(a?.fixes.map(wordsOf)).toEqual(["1"]);
  });

  test("R-ISL-030: a missing syllable between two words names both", () => {
    const a = align([word("=="), word("==")], metre("====="));
    expect(a?.fixes.map(wordsOf)).toEqual(["0", "1"]);
  });

  test("R-ISL-030: a word with no syllable of its own is never at fault", () => {
    // The joined و of ataf (R-CRW-020) between two words: the gap is theirs.
    const a = align([word("="), word(""), word("=")], metre("==="));
    expect(a?.fixes.map(wordsOf)).toEqual(["0", "2"]);
    expect(align([word("")], metre("="))).toBeUndefined();
    expect(fewestEdits([word("")], compile([metre("="), metre("L")]), 3)).toEqual([
      undefined,
      undefined,
    ]);
  });

  test("the budget is a ceiling, and 0 asks for an exact match", () => {
    const l = [word("---")];
    expect(align(l, metre("==="), 3)?.fixes[0]?.edits).toBe(3);
    expect(align(l, metre("==="), 2)).toBeUndefined();
    expect(align(l, metre("---"), 0)?.cost).toBe(0);
  });

  test("R-MTR-010: a syllable missing before the caesura leaves the caesura standing", () => {
    // The first half lacks its last syllable; the second is whole.
    const a = align([word("=-"), word("=-=")], metre("=-==-=", [3]));
    expect(a?.fixes.map(edits)).toEqual([[["ins", 0, 2, "="]]]);
  });

  test("R-MTR-010: a word across the caesura is broken though its weights fit", () => {
    const a = align([word("=-=="), word("-=")], metre("=-==-=", [3]));
    expect(a?.fixes[0]?.edits).toBeGreaterThan(0);
  });

  test("R-ISL-001: the parity profile's patterns are refused", () => {
    expect(() => align([word("=")], metre("=S"))).toThrow("parity");
    expect(() => align([word("=")], { ...metre("=="), legacyCaesuras: [1] })).toThrow("parity");
  });
});
