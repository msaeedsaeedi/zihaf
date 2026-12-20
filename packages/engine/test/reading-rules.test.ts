// SPDX-License-Identifier: GPL-2.0-only
// WP-ENG-16 (#110): the shapes the reading rules look for, one by one. On the
// real lexicon they are tested in packages/data/test/reading-rules.test.ts.

import { describe, expect, test } from "bun:test";
import { improvedLattice } from "../src/lattice/improved.ts";
import { closedCluster } from "../src/lexicon/reading-rules.ts";

describe("R-WGT-030: a final cluster is closed only where a jazm after a long vowel shows it", () => {
  test("R-WGT-030 the jazm's letter joins the long before it", () => {
    expect(closedCluster("=--", ["دو", "سْ", "ت"])).toEqual(["دوسْ", "ت"]);
    expect(closedCluster("==--", ["دَر", "یا", "فْ", "ت"])).toEqual(["دَر", "یافْ", "ت"]);
  });

  test("R-WGT-030 no jazm, no long vowel, other weights or no split: not a cluster", () => {
    expect(closedCluster("=--", ["دو", "س", "ت"])).toBeNull();
    expect(closedCluster("=--", ["دَر", "سْ", "ت"])).toBeNull();
    expect(closedCluster("=-x", ["دو", "سْ", "تی"])).toBeNull();
    expect(closedCluster("=--", null)).toBeNull();
    expect(closedCluster("--", ["سْ", "ت"])).toBeNull();
  });
});

describe("R-MTR-002: which ends are an open vowel as the extra short", () => {
  const ends = (word: string, code: string, rules: string[] = []) => {
    const reading = { code, rules, cost: 0 };
    const lattice = improvedLattice([
      { word, readings: [reading] },
      { word, readings: [reading] },
    ]);
    return lattice.map((col) => col.some((e) => e.openFinal === true));
  };

  test("R-MTR-002 only the line's last word is marked", () => {
    expect(ends("اپنا", "=x")).toEqual([false, true]);
  });

  test("R-MTR-002 hamza and a vowel, typed marks or a nasal included, is not open", () => {
    for (const w of ["جائے", "جاۓ", "ہوئی", "جائیں", "جاؤ", "پاؤں", "جائِے"])
      expect(ends(w, "=x")).toEqual([false, false]);
    for (const w of ["کہیے", "میں", "کعبہ", "جاے"]) expect(ends(w, "=x")).toEqual([false, true]);
  });

  test("R-MTR-002 a short that a rule made of a long vowel is open; a consonant or کہ is not", () => {
    expect(ends("دنیا", "=-", ["R-WGT-020"])).toEqual([false, true]);
    expect(ends("واں", "-", ["R-LEX-050"])).toEqual([false, true]);
    expect(ends("کہ", "-", ["R-LEX-050"])).toEqual([false, false]);
    // کہ read in a compound leaves its rule on a word that ends in a consonant.
    expect(ends("کہکار", "-=-", ["R-LEX-050", "R-LEX-030"])).toEqual([false, false]);
    expect(ends("دوست", "=-")).toEqual([false, false]);
  });
});
