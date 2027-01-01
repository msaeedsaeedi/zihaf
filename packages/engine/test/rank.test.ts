// SPDX-License-Identifier: GPL-2.0-only
// R-RNK-050: the order of matches, on made-up matches of one word that has an
// exception row (reading 0) and a base row (reading 1).

import { describe, expect, test } from "bun:test";
import { type Rankable, rankMatches } from "../src/api/rank.ts";
import type { ReadingResult } from "../src/api/result.ts";

const reading = (source: ReadingResult["source"]): ReadingResult => ({
  weights: "=",
  syllables: null,
  ruleSyllables: null,
  cost: 0,
  rules: [],
  source,
  entryIds: [],
});
const WORDS = [{ readings: [reading("exception"), reading("lexicon")] }];

interface Named extends Rankable {
  readonly id: string;
}
const match = (id: string, order: number, taken: number, cost = 0): Named => ({
  id,
  family: id.charAt(0),
  order,
  cost,
  readings: [taken],
});
const ids = (matches: readonly Named[], words = WORDS): string[] =>
  rankMatches(matches, words).map((m) => m.id);

describe("R-RNK-050 rankMatches", () => {
  test("R-RNK-050 families that alternate keep their places, each ordered within", () => {
    const given = [match("a1", 0, 1), match("b1", 1, 1), match("a2", 2, 0), match("b2", 3, 0)];
    expect(ids(given)).toEqual(["a2", "b2", "a1", "b1"]);
  });

  test("R-RNK-050 another family is not passed, though it sets a row aside", () => {
    expect(ids([match("b1", 1, 0), match("a1", 0, 1)])).toEqual(["a1", "b1"]);
  });

  test("R-RNK-050 a cheaper match stays first, though it sets a row aside", () => {
    expect(ids([match("a2", 1, 0, 2), match("a1", 0, 1, 1)])).toEqual(["a1", "a2"]);
  });

  test("R-RNK-050 equals, words without an exception row and words not read keep the search order", () => {
    const base = [{ readings: [reading("lexicon"), reading("lexicon")] }];
    expect(ids([match("a2", 1, 0), match("a1", 0, 1)], base)).toEqual(["a1", "a2"]);
    expect(ids([match("a2", 1, 0), match("a1", 0, -1)])).toEqual(["a1", "a2"]);
  });
});
