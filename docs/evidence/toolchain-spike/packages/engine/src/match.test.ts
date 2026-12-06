import { describe, expect, test } from "bun:test";
import fc from "fast-check";
import { matchFast, matchReference, type Reading, type Weight } from "./match.ts";

const weight = fc.constantFrom<Weight>("=", "-", "x");
// Readings of one word differ in length: the case the offset key exists for.
const reading = fc.record({
  weights: fc.array(weight, { minLength: 1, maxLength: 3 }),
  cost: fc.nat(9),
});
const word = fc.array(reading, { minLength: 1, maxLength: 3 });
const pattern = fc.stringMatching(/^[=-]{1,10}$/);

describe("ADR-007: fast matcher agrees with the reference matcher", () => {
  test("random lattices", () => {
    fc.assert(
      fc.property(
        fc.array(word, { minLength: 1, maxLength: 4 }),
        fc.array(pattern, { minLength: 1, maxLength: 8 }),
        (words, patterns) => {
          expect(matchFast(words, patterns)).toEqual(matchReference(words, patterns));
        },
      ),
      { numRuns: 2000 },
    );
  });

  test("izafat example: دل as = or -x", () => {
    const dil: Reading[] = [
      { weights: ["="], cost: 0 },
      { weights: ["-", "x"], cost: 1 },
    ];
    const ab: Reading[] = [{ weights: ["="], cost: 0 }];
    expect(matchFast([dil, ab], ["==", "-==", "-=-"])).toEqual([0, 1]);
  });
});

// The bug the review found: merging states by word boundary alone. A version
// that keeps one offset per boundary (the first it reached) must be caught.
function matchWithoutOffsetKey(
  words: readonly (readonly Reading[])[],
  patterns: readonly string[],
): number[] {
  let state: { offset: number; live: bigint } | undefined = {
    offset: 0,
    live: (1n << BigInt(patterns.length)) - 1n,
  };
  for (const readings of words) {
    let next: { offset: number; live: bigint } | undefined;
    for (const r of readings) {
      if (!state) break;
      let alive = state.live;
      patterns.forEach((p, i) => {
        if (!r.weights.every((w, k) => w === "x" || w === p[state!.offset + k]))
          alive &= ~(1n << BigInt(i));
      });
      if (alive === 0n) continue;
      next = next
        ? { offset: next.offset, live: next.live | alive }
        : { offset: state.offset + r.weights.length, live: alive };
    }
    state = next;
  }
  return patterns.flatMap((p, i) =>
    state && state.offset === p.length && state.live & (1n << BigInt(i)) ? [i] : [],
  );
}

test("property tests catch a matcher that merges across offsets", () => {
  const result = fc.check(
    fc.property(
      fc.array(word, { minLength: 1, maxLength: 4 }),
      fc.array(pattern, { minLength: 1, maxLength: 8 }),
      (words, patterns) => {
        expect(matchWithoutOffsetKey(words, patterns)).toEqual(matchReference(words, patterns));
      },
    ),
    { numRuns: 2000 },
  );
  expect(result.failed).toBe(true);
});
