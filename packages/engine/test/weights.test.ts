// SPDX-License-Identifier: GPL-2.0-only
// WP-ENG-03: the port of the legacy weight assignment. Test names carry the
// rule ID. Two oracle fixtures (tools/oracle, modes `assign` and `guess`,
// written by tools/oracle/scripts/weights-parity.ts) pin every branch the
// random inputs reach, including inputs where the legacy code throws. The
// rule examples below were also run through the oracle (`assign`).

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  assignCode,
  type AssignInput,
  guessCode,
  LegacyFault,
  lengthTwoScan,
  removeAraab,
  removeTashdid,
} from "../src/internal.ts";

const FIXTURES = join(import.meta.dir, "fixtures");
const table = (name: string): string[][] =>
  readFileSync(join(FIXTURES, name), "utf8")
    .replace(/\n$/, "")
    .split("\n")
    .slice(1)
    .map((l) => l.split("\t"));

/** The port's result, or `!` and the exception, as the fixtures write it. */
function outcome(f: () => string): string {
  try {
    return f();
  } catch (e) {
    if (e instanceof LegacyFault) return `!${e.exception}`;
    throw e;
  }
}

const w = (word: string, syllables: string, more: Partial<AssignInput> = {}): string =>
  assignCode({ word, syllables, arabic: false, persian: false, modified: false, ...more });

describe("R-WGT-010: assignCode agrees with the oracle", () => {
  const rows = table("weights-assign.tsv");
  test(`R-WGT-010: ${rows.length} random readings give legacy's weight or exception`, () => {
    const bad: string[] = [];
    for (const [word = "", syllables = "", langs = "", modified, legacy] of rows) {
      const ls = langs === "" ? [] : langs.split("|");
      const got = outcome(() =>
        assignCode({
          word,
          syllables,
          arabic: ls.includes("عربی"),
          persian: ls.includes("فارسی"),
          modified: modified === "1",
        }),
      );
      if (got !== legacy) bad.push(`${word} ${syllables} ${langs} ${modified}: ${got} ≠ ${legacy}`);
    }
    expect(bad).toEqual([]);
  });
  test("R-WGT-010: the fixture is not trivial", () => {
    // Guards the fixture itself: many distinct weights, faults and flexible endings.
    const legacy = rows.map((r) => r[4] ?? "");
    expect(rows.length).toBeGreaterThanOrEqual(10_000);
    expect(new Set(legacy).size).toBeGreaterThan(200);
    expect(legacy.filter((x) => x.startsWith("!")).length).toBeGreaterThan(20);
    expect(legacy.filter((x) => x.endsWith("x")).length).toBeGreaterThan(500);
  });
});

describe("R-G2P-900: guesswork agrees with the oracle", () => {
  const rows = table("weights-guess.tsv");
  test(`R-G2P-900: ${rows.length} random unknown words`, () => {
    const bad: string[] = [];
    for (const [word = "", legacy] of rows) {
      const got = outcome(() => guessCode(word));
      if (got !== legacy) bad.push(`${word}: ${got} ≠ ${legacy}`);
    }
    expect(bad).toEqual([]);
    expect(rows.length).toBeGreaterThanOrEqual(1_000);
    // R-G2P-910: words no letter-count rule gives a code come back empty (legacy `---`).
    expect(rows.filter((r) => r[1] === "").length).toBeGreaterThan(10);
  });
});

describe("weights: rule examples (oracle `assign`)", () => {
  test("R-WGT-010: syllables are weighed one by one", () => {
    expect(w("دشمن", "دش+من")).toBe("==");
    expect(w("دشمن", "دش من")).toBe("==");
    expect(w("کتاب", "کِ+تا+ب")).toBe("-=-");
  });
  test("R-WGT-020: a final long vowel becomes flexible", () => {
    expect(w("راجا", "را+جا")).toBe("=x");
    expect(w("دل", "دل")).toBe("=");
  });
  test("R-WGT-020: Arabic in ا or ی, Persian in ا, stay long unless derived", () => {
    expect(w("دنیا", "دُن+یا", { arabic: true })).toBe("==");
    expect(w("دنیا", "دُن+یا", { arabic: true, modified: true })).toBe("=x");
    expect(w("دانا", "دا+نا", { persian: true })).toBe("==");
    expect(w("ساقی", "سا+قی", { persian: true })).toBe("=x");
    expect(w("ساقی", "سا+قی", { arabic: true })).toBe("==");
    expect(w("راجے", "را+جے", { arabic: true })).toBe("=x");
  });
  test("R-LEX-050: two-letter words skip the syllables", () => {
    expect(w("کی", "کی")).toBe("x");
    expect(w("ہے", "ہے")).toBe("x");
    expect(w("آج", "آج")).toBe("=-");
    expect(w("دل", "د+ل+ل")).toBe("=");
    expect(lengthTwoScan("تو")).toBe("x");
  });
  test("R-WGT-030: legacy has no final-cluster rule: = after the long, or =-- with a jazm", () => {
    // Oracle `assign` (11 Dec 2026): legacy reads دوست =- only from its
    // exceptions table; its weighing of the syllables gives these.
    expect(w("دوست", "دوست")).toBe("==");
    expect(w("گوشت", "گوشت")).toBe("==");
    expect(w("دوست", "دوسْت")).toBe("=--");
    expect(w("گوشت", "گوشْت")).toBe("=--");
    // Oracle `guess`: an unknown word with a final cluster.
    expect(guessCode("کارد")).toBe("==");
  });
  test("R-WGT-040: a long vowel and a consonant scan =-", () => {
    expect(w("کار", "کار")).toBe("=-");
    expect(w("یار", "یار")).toBe("=-");
  });
  test("R-WGT-050: ں adds no letter; ن with jazm after a vowel is nasal", () => {
    expect(w("جہاں", "جَ+ہاں")).toBe("-x");
    expect(w("جہا", "جَ+ہا")).toBe("-x");
    expect(w("اونٹ", "اونْٹ")).toBe("=-");
    expect(w("اونٹ", "اونٹ")).toBe("==");
  });
  test("R-WGT-060: ھ adds no letter", () => {
    expect(w("بھائی", "بھا+ئی")).toBe("=x");
    expect(w("بائی", "با+ئی")).toBe("=x");
  });
  test("R-G2P-900: letters are counted with ھ and ں; the scan runs without them (oracle `guess`)", () => {
    expect(guessCode("محبّت")).toBe("-=-");
    expect(guessCode("کھلا")).toBe("-x");
    // Six letters counted with ھ or ں: no rule, legacy `---` (R-G2P-910).
    expect(guessCode("ابھرتا")).toBe("");
    expect(guessCode("پھولوں")).toBe("");
    // Five letters, but this scan sets no code.
    expect(guessCode("ببیَبب")).toBe("");
  });
  test("R-WGT-070: shadd doubles its letter", () => {
    expect(removeTashdid("محبّت")).toBe("محبْبَت");
    expect(removeTashdid("محبت")).toBe("محبت");
  });
  test("R-WGT-010: inputs legacy cannot weigh throw as it did", () => {
    // An empty word with a long final syllable: legacy reads word1[-1].
    expect(() => w("", "با")).toThrow(LegacyFault);
    expect(outcome(() => w("", "با"))).toBe("!IndexOutOfRangeException");
    // A syllable of marks only has no letters and is skipped, not a fault.
    expect(w("بببب", "\u064E\u064F\u0650")).toBe("");
  });
  test("R-WGT-010: syllables are trimmed as .NET Trim() trims (oracle)", () => {
    // U+0085 and U+2028 are white space to .NET; U+FEFF and U+200B are not,
    // so they stay in the first syllable and make it three letters.
    // Every range of .NET's white-space table trims; U+180E, U+FEFF and U+200B do not.
    for (const c of [
      0x0b, 0x0c, 0x20, 0x85, 0xa0, 0x1680, 0x2000, 0x2005, 0x200a, 0x2028, 0x2029, 0x202f, 0x205f,
      0x3000,
    ])
      expect(w("باتا", `با+تا${String.fromCharCode(c)}`)).toBe("=x");
    for (const c of [0x180e, 0xfeff, 0x200b])
      expect(w("باتا", `با+تا${String.fromCharCode(c)}`)).toBe("==-");
    expect(w("باتا", "\u0085با+تا")).toBe("=x");
    expect(w("باتا", "با+تا\u2028")).toBe("=x");
    expect(w("باتا", "\uFEFFبا+تا")).toBe("-=x");
    expect(w("باتا", "\u200Bبا+تا")).toBe("-=x");
  });
  test("R-WGT-010: syllables of six or more letters are dropped silently (L-09)", () => {
    expect(w("کتابخانہ", "کتابخان+ہ")).toBe("-");
  });
});

test("R-WGT-010: removeAraab takes out legacy's eleven marks and no other character", () => {
  // Araab.characters (HelperClasses.cs:520).
  const marks = "\u0651\u0650\u0652\u0656\u0658\u0670\u064B\u064D\u064E\u064F\u0654";
  const wrong = Array.from({ length: 0x10000 }, (_, c) => String.fromCharCode(c)).filter((ch) => {
    const kept = marks.includes(ch) ? "" : ch;
    // First, in the middle, last, and twice running.
    return removeAraab(`${ch}د${ch}${ch}ل${ch}`) !== `${kept}د${kept}${kept}ل${kept}`;
  });
  expect(wrong).toEqual([]);
  expect(removeAraab("")).toBe("");
});
