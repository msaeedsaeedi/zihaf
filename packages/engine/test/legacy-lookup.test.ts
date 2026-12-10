// SPDX-License-Identifier: GPL-2.0-only
// lookupParity on an empty dictionary, for what the oracle's `words` output
// does not show: legacy's `Words.length`, which the izafat rule reads
// (R-CRW-010). Readings are checked against the oracle in
// packages/data/test/lookup-time.test.ts.

import { describe, expect, test } from "bun:test";
import { type Lexicon, lookupParity, type Reading } from "../src/index.ts";

const EMPTY: Lexicon = {
  keys: 0,
  records: 0,
  find: () => -1,
  readings: () => [],
  keyList: () => [],
};

describe("R-G2P-900 R-G2P-910 R-LEX-030: lookupParity's length", () => {
  test("a guessed word keeps its letter count", () => {
    // Scan sets length on the word itself (Scansion.cs:3645).
    expect(lookupParity(EMPTY, "دلِ").length).toBe(2);
    expect(lookupParity(EMPTY, "ززززززز").readings).toEqual([
      { code: "---", rules: ["R-G2P-910"] },
    ]);
  });

  test("a word the split was tried on gets the split's empty Words, length 0", () => {
    // compoundWord builds `new Words()` and returns it unsplit
    // (Scansion.cs:3185–3187, :3258–3260); Scan adds `---` to that object
    // (:3690–3730). Four letters or fewer never reach the split.
    expect(lookupParity(EMPTY, "ززززززز").length).toBe(0);
    expect(lookupParity(EMPTY, "زززز").length).toBe(4);
  });

  test("a split word gets length 0 and its parts without marks", () => {
    // compoundWord returns its `first` Words, also `new Words()`, with the
    // two parts joined (Scansion.cs:3196, :3236, :3255).
    const base = (id: string, weight: string): Reading => ({
      weight,
      id,
      source: "base",
      languages: [],
      sense: 0,
      viaParent: false,
      shadowed: false,
    });
    const words = new Map([
      ["ززز", [base("m:1", "==")]],
      ["سسسس", [base("m:2", "=-")]],
    ]);
    const keys = [...words.keys()].sort();
    const two: Lexicon = {
      keys: keys.length,
      records: 2,
      find: (k) => keys.indexOf(k),
      readings: (k) => words.get(k) ?? [],
      keyList: () => keys,
    };
    const l = lookupParity(two, "زَززسسسس");
    expect(l).toEqual({
      word: "زززسسسس",
      length: 0,
      ids: ["m:1"],
      readings: [{ code: "===-", rules: ["R-LEX-030"] }],
    });
  });
});
