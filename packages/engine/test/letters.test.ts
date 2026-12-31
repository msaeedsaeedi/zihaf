// SPDX-License-Identifier: GPL-2.0-only
// R-WGT-091: letters shared out by the weights alone. The splits are written
// by hand; packages/data/test/syllables.test.ts compares the rule with the
// lexicon's own splits.
import { describe, expect, test } from "bun:test";
import { lettersByWeight } from "../src/internal.ts";

describe("R-WGT-091: letters by weight", () => {
  const cases: [string, string, string | null][] = [
    ["میرا", "=x", "می را"],
    ["ہوا", "-x", "ہ وا"],
    ["کوئی", "xx", "کو ئی"],
    ["کہیے", "--x", "ک ہ یے"],
    // آ is a long by itself.
    ["آئے", "==", "آ ئے"],
    ["مآل", "-=-", "م آ ل"],
    // ھ and ں stay with the letter before them.
    ["مکھڑا", "=x", "مکھ ڑا"],
    ["یہاں", "-x", "ی ہاں"],
    ["ٹھکرایا", "==x", "ٹھک را یا"],
    // A long vowel read short after the first letter: its و or ی is silent.
    ["میری", "-x", "م ری"],
    ["تیرا", "-x", "ت را"],
    ["ہوئے", "-x", "ہ ئے"],
    // Not before another vowel letter, where the ن is nasal, nor later in the word.
    ["کیونکہ", "-=x", "ک یون کہ"],
    ["پیالہ", "-=-", null],
    ["سانولا", "=-x", null],
    // A hamza and its vowel at the end are one syllable, short here.
    ["جائے", "=-", "جا ئے"],
    ["آئی", "=-", "آ ئی"],
    ["آئے", "-", null],
    ["ئے", "=-", null],
    // A nasal ن written in full stays with the long vowel before it.
    ["باندھتے", "=-x", "بان دھ تے"],
    ["مانگے", "=x", "مان گے"],
    ["آنکھ", "=-", "آن کھ"],
    // A ن with a sound of its own is counted as before.
    ["جانور", "=-=", "جا ن ور"],
    // ؤ at the end is a long by itself; مہ and نہ may be one letter.
    ["جاؤں", "=x", "جا ؤں"],
    ["تمہیں", "-x", "ت مہیں"],
    // A silent letter, or a doubled one: the count does not come out.
    ["دوست", "=-", null],
    ["شبیر", "==-", null],
    // Letters left over, and too few.
    ["میرا", "=", null],
    ["میر", "=x", null],
    ["میر", "=-=", null],
    // آ has no place under a short, nor as the second letter of a long.
    ["آپ", "-=", null],
    ["آنا", "-=", null],
    ["خودآگہی", "==-x", null],
    // ے alone is no syllable.
    ["غنچے", "-=-", null],
    ["غنچے", "=x", "غن چے"],
    // The long vowel of اللہ is not written.
    ["واللہ", "==-", null],
    // One weight needs no split.
    ["دل", "=", null],
    ["", "=-", null],
    // Marks, spaces, other scripts and other symbols.
    ["مِیرا", "=x", null],
    ["آپ ہی", "=-x", null],
    ["mera", "==", null],
    ["۱۲۳۴", "==", null],
    ["میرا", "=?", null],
    ["ںمیرا", "=x", null],
  ];
  for (const [key, weights, want] of cases)
    test(`R-WGT-091: ${key || "(empty)"} ${weights}`, () => {
      expect(lettersByWeight(key, weights)).toEqual(want === null ? null : want.split(" "));
    });
});
