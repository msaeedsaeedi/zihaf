// SPDX-License-Identifier: GPL-2.0-only
// Random lattices and patterns for the matcher property tests (WP-ENG-14).
// They cover readings of different lengths, cross-word carries, caesuras and
// substitutable longs, and the parity profile's strict shorts and legacy
// caesuras. Half the patterns are derived from a real path of the lattice, so
// a good share of cases have matches to compare.

import * as fc from "fast-check";
import type { Carry, Edge, Lattice, Pattern, Token, Weight } from "../src/internal.ts";
import { allPaths } from "./reference.ts";

const weight = fc.constantFrom<Weight>("=", "-", "x");
// Most boundaries are plain; carried ones are the cross-word licences.
const carry = fc.oneof(
  { arbitrary: fc.constant<Carry>(0), weight: 4 },
  { arbitrary: fc.constant<Carry>(1), weight: 1 },
  { arbitrary: fc.constant<Carry>(2), weight: 1 },
);

// Empty readings are rare, as in the improved lattice (the و that joins
// the word before it, R-CRW-020), but they put two boundaries at one offset.
export const edge: fc.Arbitrary<Edge> = fc.record({
  from: carry,
  to: carry,
  weights: fc.oneof(
    { arbitrary: fc.array(weight, { minLength: 1, maxLength: 3 }), weight: 12 },
    { arbitrary: fc.constant<Weight[]>([]), weight: 1 },
  ),
  cost: fc.nat(5),
});

export const lattice: fc.Arbitrary<Lattice> = fc.array(
  fc.array(edge, { minLength: 1, maxLength: 4 }),
  {
    minLength: 1,
    maxLength: 5,
  },
);

const inside = (n: number): fc.Arbitrary<number[]> =>
  fc
    .uniqueArray(fc.integer({ min: 1, max: Math.max(1, n - 1) }), { maxLength: 2 })
    .map((cs) => (n > 1 ? cs.sort((a, b) => a - b) : []));

// A strict short is legacy's extra final short; one elsewhere is rarer.
const fixedPattern: fc.Arbitrary<Pattern> = fc
  .tuple(
    fc.array(fc.constantFrom<Token>("=", "-", "=", "-", "=", "-", "=", "-", "S", "X"), {
      minLength: 1,
      maxLength: 10,
    }),
    fc.boolean(),
  )
  .map(([tokens, strictEnd]) => (strictEnd ? [...tokens, "S" as Token] : tokens))
  .chain((tokens) =>
    fc
      .tuple(inside(tokens.length), inside(tokens.length))
      .map(([caesuras, legacyCaesuras]) => ({ tokens, caesuras, legacyCaesuras })),
  );

const hindiPattern: fc.Arbitrary<Pattern> = fc
  .array(fc.constantFrom<Token>("=", "-", "L", "L"), { minLength: 1, maxLength: 6 })
  .map((tokens) => ({
    tokens: tokens.includes("L") ? tokens : [...tokens, "L" as Token],
    caesuras: [],
  }));

/** A pattern built from one path of the lattice, so it usually matches. */
function derived(lat: Lattice, seeds: readonly number[]): Pattern | undefined {
  const paths = allPaths(lat);
  if (paths.length === 0) return undefined;
  let s = 0;
  const next = (): number => seeds[s++ % seeds.length] ?? 0;
  const path = paths[next() % paths.length];
  // A path of empty readings only has no pattern to derive.
  if (!path || path.weights.length === 0) return undefined;
  const concrete = path.weights.map((w) => (w === "x" ? (next() % 2 ? "=" : "-") : w));
  if (next() % 2 === 0) {
    // Fixed: caesuras on real plain boundaries, or (sometimes) anywhere.
    const offered =
      next() % 3 === 0 ? concrete.map((_, i) => i).filter((i) => i > 0) : [...path.plainBoundaries];
    const caesuras = offered
      .filter((c) => c > 0 && c < concrete.length && next() % 3 === 0)
      .sort((a, b) => a - b);
    // Parity: a legacy caesura one syllable before a word end, and a final
    // short that only `-` fills (R-MTR-002, R-MTR-010).
    const ends = path.words.map((w) => w.end - 1).filter((c) => c > 0 && c < concrete.length);
    const legacyCaesuras = [...new Set(ends.filter(() => next() % 4 === 0))].sort((a, b) => a - b);
    const tokens: Token[] = concrete.map((w) => (w === "=" ? "=" : "-"));
    if (tokens.at(-1) === "-" && next() % 2 === 0) tokens[tokens.length - 1] = "S";
    // Parity: a syllable only x fills, where the path has an x.
    path.weights.forEach((w, k) => {
      if (w === "x" && next() % 4 === 0) tokens[k] = "X";
    });
    return { tokens, caesuras, legacyCaesuras };
  }
  // Substitutable longs: fold some `=` and `--` into `L`.
  const tokens: Token[] = [];
  for (let i = 0; i < concrete.length; i++) {
    const w = concrete[i];
    if (w === "-" && concrete[i + 1] === "-" && next() % 2 === 0) {
      tokens.push("L");
      i++;
    } else if (w === "=" && next() % 2 === 0) tokens.push("L");
    else tokens.push(w === "=" ? "=" : "-");
  }
  return { tokens, caesuras: [] };
}

// Some patterns carry a cost of their own (a metre licence), and some with
// substitutable longs a cost per split (R-MTR-020).
const priced = (p: fc.Arbitrary<Pattern>): fc.Arbitrary<Pattern> =>
  fc
    .tuple(p, fc.option(fc.nat(3), { nil: undefined }), fc.option(fc.nat(3), { nil: undefined }))
    .map(([q, cost, splitCost]) => ({
      ...q,
      ...(cost === undefined ? {} : { cost }),
      ...(splitCost === undefined || !q.tokens.includes("L") ? {} : { splitCost }),
    }));

export const scanCase: fc.Arbitrary<{ lattice: Lattice; patterns: Pattern[] }> = fc
  .tuple(
    lattice,
    fc.array(fc.oneof(priced(fixedPattern), priced(hindiPattern)), { maxLength: 6 }),
    fc.array(fc.array(fc.nat(1000), { minLength: 8, maxLength: 8 }), {
      minLength: 3,
      maxLength: 5,
    }),
  )
  .map(([lat, random, seedSets]) => {
    const fromPaths = seedSets.flatMap((seeds) => {
      const p = derived(lat, seeds);
      return p ? [p] : [];
    });
    const patterns = [
      ...random,
      ...fromPaths.map((p, i) => {
        const q = i % 2 ? { ...p, cost: i } : p;
        return q.tokens.includes("L") && i % 3 !== 2 ? { ...q, splitCost: i % 3 } : q;
      }),
    ];
    return {
      lattice: lat,
      patterns: patterns.length > 0 ? patterns : [{ tokens: ["="], caesuras: [] }],
    };
  });

/**
 * Long lines and Hindi-style patterns only: up to 10 words of one or two
 * readings, so patterns run past 15 tokens and their automata past one
 * machine word (R-MTR-020). Few readings keep the reference's enumeration small.
 */
export const longHindiCase: fc.Arbitrary<{ lattice: Lattice; patterns: Pattern[] }> = fc
  .tuple(
    fc.array(
      fc.array(
        fc.record({
          from: fc.constant<Carry>(0),
          to: fc.constant<Carry>(0),
          weights: fc.array(weight, { minLength: 1, maxLength: 4 }),
          cost: fc.nat(3),
        }),
        { minLength: 1, maxLength: 2 },
      ),
      { minLength: 6, maxLength: 10 },
    ),
    fc.array(fc.array(fc.nat(1000), { minLength: 8, maxLength: 8 }), {
      minLength: 2,
      maxLength: 4,
    }),
    fc.nat(3),
  )
  .map(([lat, seedSets, splitCost]) => {
    const patterns = seedSets.flatMap((seeds) => {
      const p = derived(lat, seeds);
      return p?.tokens.includes("L") ? [{ ...p, splitCost }] : [];
    });
    return {
      lattice: lat,
      patterns: patterns.length > 0 ? patterns : [{ tokens: ["L"], caesuras: [] }],
    };
  });
