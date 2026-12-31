// SPDX-License-Identifier: GPL-2.0-only
// lookupParity on an empty dictionary, for what the oracle's `words` output
// does not show: legacy's `Words.length`, which the izafat rule reads
// (R-CRW-010). Readings are checked against the oracle in
// packages/data/test/lookup-time.test.ts.

import { describe, expect, test } from "bun:test";
import { type Lexicon, lookupParity, type Reading } from "../src/internal.ts";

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
      parityOnly: false,
      syllables: null,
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
      from: [
        [
          { id: "m:1", source: "base", languages: [], syllables: null },
          { id: "m:2", source: "base", languages: [], syllables: null },
        ],
      ],
    });
  });
});

describe("R-LEX-001 R-LEX-020: lookupParity's provenance", () => {
  const row = (
    id: string,
    weight: string,
    source: Reading["source"],
    shadowed = false,
  ): Reading => ({
    weight,
    id,
    source,
    languages: [],
    sense: 0,
    viaParent: false,
    shadowed,
    parityOnly: false,
    syllables: null,
  });
  const lexicon = (words: Map<string, Reading[]>): Lexicon => {
    const keys = [...words.keys()].sort();
    return {
      keys: keys.length,
      records: [...words.values()].flat().length,
      find: (k) => keys.indexOf(k),
      readings: (k) => words.get(k) ?? [],
      keyList: () => keys,
    };
  };

  test("each reading names its row; an exception row's codes share it; shadowed rows give none", () => {
    const lex = lexicon(
      new Map([
        [
          "سسس",
          [
            row("e:5", "=-", "exception"),
            row("e:5", "-=", "exception"),
            row("m:3", "==", "base"),
            row("m:9", "=", "base", true),
          ],
        ],
      ]),
    );
    const l = lookupParity(lex, "سسس");
    expect(l.readings.map((r) => r.code)).toEqual(["=-", "-=", "=="]);
    expect(l.from).toEqual([
      [{ id: "e:5", source: "exception", languages: [], syllables: null }],
      [{ id: "e:5", source: "exception", languages: [], syllables: null }],
      [{ id: "m:3", source: "base", languages: [], syllables: null }],
    ]);
  });

  test("a derived reading keeps its stem's row; a guess has none", () => {
    // ں for ن (Scansion.cs:1881): سسسن found, its final short dropped.
    const lex = lexicon(new Map([["سسسن", [row("m:4", "=-", "base")]]]));
    const l = lookupParity(lex, "سسسں");
    expect(l.readings).toEqual([{ code: "=", rules: ["R-LEX-020"] }]);
    expect(l.from).toEqual([[{ id: "m:4", source: "base", languages: [], syllables: null }]]);
    expect(lookupParity(EMPTY, "دل").from).toEqual([[]]);
  });
});
