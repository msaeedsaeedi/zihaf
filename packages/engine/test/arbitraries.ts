// SPDX-License-Identifier: GPL-2.0-only
// Random lattices and patterns for the matcher property tests (WP-ENG-14).
// They cover readings of different lengths, cross-word carries, caesuras and
// substitutable longs. Half the patterns are derived from a real path of the
// lattice, so a good share of cases have matches to compare.

import fc from "fast-check";
import type { Carry, Edge, Lattice, Pattern, Token, Weight } from "../src/index.ts";
import { allPaths } from "./reference.ts";

const weight = fc.constantFrom<Weight>("=", "-", "x");
// Most boundaries are plain; carried ones are the cross-word licences.
const carry = fc.oneof(
  { arbitrary: fc.constant<Carry>(0), weight: 4 },
  { arbitrary: fc.constant<Carry>(1), weight: 1 },
  { arbitrary: fc.constant<Carry>(2), weight: 1 },
);

export const edge: fc.Arbitrary<Edge> = fc.record({
  from: carry,
  to: carry,
  weights: fc.array(weight, { minLength: 1, maxLength: 3 }),
  cost: fc.nat(5),
});

export const lattice: fc.Arbitrary<Lattice> = fc.array(
  fc.array(edge, { minLength: 1, maxLength: 4 }),
  {
    minLength: 1,
    maxLength: 5,
  },
);

const fixedPattern: fc.Arbitrary<Pattern> = fc
  .array(fc.constantFrom<Token>("=", "-"), { minLength: 1, maxLength: 10 })
  .chain((tokens) =>
    fc
      .uniqueArray(fc.integer({ min: 1, max: Math.max(1, tokens.length - 1) }), { maxLength: 2 })
      .map((cs) => ({ tokens, caesuras: tokens.length > 1 ? cs.sort((a, b) => a - b) : [] })),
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
  if (!path) return undefined;
  const concrete = path.weights.map((w) => (w === "x" ? (next() % 2 ? "=" : "-") : w));
  if (next() % 2 === 0) {
    // Fixed: caesuras on real plain boundaries, or (sometimes) anywhere.
    const offered =
      next() % 3 === 0 ? concrete.map((_, i) => i).filter((i) => i > 0) : [...path.plainBoundaries];
    const caesuras = offered.filter(() => next() % 3 === 0).sort((a, b) => a - b);
    return { tokens: concrete as Token[], caesuras };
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
  return { tokens: tokens.length > 15 ? tokens.slice(0, 15) : tokens, caesuras: [] };
}

export const scanCase: fc.Arbitrary<{ lattice: Lattice; patterns: Pattern[] }> = fc
  .tuple(
    lattice,
    fc.array(fc.oneof(fixedPattern, hindiPattern), { maxLength: 6 }),
    fc.array(fc.array(fc.nat(1000), { minLength: 8, maxLength: 8 }), {
      minLength: 1,
      maxLength: 4,
    }),
  )
  .map(([lat, random, seedSets]) => {
    const fromPaths = seedSets.flatMap((seeds) => {
      const p = derived(lat, seeds);
      return p ? [p] : [];
    });
    const patterns = [...random, ...fromPaths];
    return {
      lattice: lat,
      patterns: patterns.length > 0 ? patterns : [{ tokens: ["="], caesuras: [] }],
    };
  });
