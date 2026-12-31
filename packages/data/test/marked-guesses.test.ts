// SPDX-License-Identifier: GPL-2.0-only
// R-LEX-010 for words the lexicon lacks (WP-ENG-10, #203): the marks a writer
// types choose among the guesses and the splits, and only ever remove. The
// right answers are the lexicon's own vowelled spellings, of words the model
// was not trained on.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEngine } from "@zihaf/engine";
import { guess, markedGuesses, openG2p } from "@zihaf/engine/internal";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { lemmaGroups, partOf, trainG2p, trainingWords } from "../src/g2p/index.ts";
import { encodeLexicon, keyReadings } from "../src/lexicon/index.ts";
import { ROOT, rows } from "./dictionaries.ts";

const readings = keyReadings(rows);
const words = trainingWords(readings);
const groups = lemmaGroups(words, readings, rows);
const inTest = (key: string): boolean => partOf(groups.get(key) ?? "") === "test";
const model = openG2p(trainG2p(words.filter((w) => !inTest(w.key))).bytes);

const tsv = (name: string): string => readFileSync(join(ROOT, "data", "catalogue", name), "utf8");
const catalogue: unknown = JSON.parse(
  JSON.stringify(catalogueArtefact(readMetres(tsv("metres.tsv")), readFeet(tsv("feet.tsv")))),
);
const engine = createEngine({
  lexicon: encodeLexicon(readings).bytes,
  catalogue,
  g2p: trainG2p(words).bytes,
});
const word = (text: string, typedMarks = true) => {
  const r = engine.scanLine(text, { typedMarks });
  const w = r.words[0];
  if (!w) throw new Error(`no word in ${text}`);
  return { ...w, notes: r.diagnostics.filter((d) => d.code === "lex.mark_unfit") };
};
const weights = (text: string): string[] => word(text).readings.map((r) => r.weights);

const VOWEL = /[\u064E\u064F\u0650]/u;
/** A spelling's letters and the marks on them. */
function spelt(text: string): { key: string; marks: { at: number; mark: string }[] } {
  let key = "";
  const marks: { at: number; mark: string }[] = [];
  for (const ch of text.normalize("NFC"))
    if (/\p{M}/u.test(ch)) marks.push({ at: key.length - 1, mark: ch });
    else key += ch;
  return { key, marks };
}

describe("R-LEX-010: typed marks choose among the guesses", () => {
  test("a letter with a vowel ends no long syllable, and one with a jazm ends one", () => {
    // خرقم is no word; the split خر + قم has one reading, ==.
    expect(weights("خرقم")).toContain("==");
    expect(weights("خرقم")).toContain("--=");
    expect(weights("خَرَقم")).toContain("--=");
    expect(weights("خَرَقم")).not.toContain("==");
    expect(weights("خَرْقم")).toContain("==");
    expect(weights("خَرْقم")).not.toContain("--=");
    expect(word("خَرَقم").notes).toEqual([]);
  });

  test("the likeliest guess that is left costs what the likeliest cost before", () => {
    // Neither is the likeliest guess for the bare letters.
    for (const [key, marks, weight] of [
      ["خرقم", [0, 1], "--="],
      ["بلگرم", [0, 1, 2], "---="],
    ] as const) {
      const all = guess(model, key, [], 1);
      const { guesses } = markedGuesses(
        model,
        key,
        [],
        1,
        marks.map((at) => ({ at, mark: "\u064E" })),
      );
      expect(guesses[0]?.weight).toBe(weight);
      expect(all[0]?.weight).not.toBe(weight);
      expect(guesses[0]?.cost).toBe(all[0]?.cost ?? -1);
    }
  });

  test("the mark of an aspirate may be on either letter", () => {
    for (const [a, b] of [
      ["ژَپھَلم", "ژَپَھلم"],
      ["ژَپھْلم", "ژَپْھلم"],
    ] as const) {
      expect(weights(a)).toEqual(weights(b));
      expect(weights(a)).not.toEqual(weights("ژپھلم"));
    }
  });

  test("words the model never saw, typed as the lexicon vowels them", () => {
    let n = 0;
    let first = 0;
    let firstMarked = 0;
    let offered = 0;
    let lost = 0;
    let removed = 0;
    for (const r of rows) {
      const { key, marks } = spelt(r.muarrab);
      const inner = marks.filter(
        (m) => m.at < key.length - 1 && (VOWEL.test(m.mark) || m.mark === "\u0652"),
      );
      if (key !== r.key || inner.length === 0 || !inTest(key)) continue;
      const own = (readings.get(key) ?? []).find((x) => x.id === r.id);
      const shadda = marks.filter((m) => m.mark === "\u0651").map((m) => m.at);
      if (own === undefined) continue;
      const plain = guess(model, key, shadda, 1);
      const { guesses, unfit } = markedGuesses(model, key, shadda, 1, marks);
      n++;
      if (plain[0]?.weight === own.weight) first++;
      if (guesses[0]?.weight === own.weight) firstMarked++;
      if (!plain.some((g) => g.weight === own.weight)) continue;
      offered++;
      if (!guesses.some((g) => g.weight === own.weight)) lost++;
      if (!unfit) removed += plain.length - guesses.length;
    }
    expect(n).toBeGreaterThan(1000);
    expect(removed).toBeGreaterThan(n);
    // The first guess is right more often, and the right one is seldom removed.
    expect(firstMarked / n).toBeGreaterThan(first / n + 0.05);
    expect(lost / offered).toBeLessThan(0.02);
  });
});

describe("R-LEX-010: typed marks and a word cut in two", () => {
  test("each part is read by its own marks", () => {
    // مُلک and مِلک are both =-, مَلِک is -=.
    const plain = weights("ملک‌دار");
    const typed = weights("مَلِک‌دار");
    expect(typed.length).toBeLessThan(plain.length);
    for (const w of typed) expect(w.startsWith("-=")).toBe(true);
  });

  test("a vowel on the letter before the cut rules out a part that ends long there", () => {
    expect(word("خرقم").readings.some((r) => r.source === "compound")).toBe(true);
    expect(word("خَرَقم").readings.some((r) => r.source === "compound")).toBe(false);
  });
});

describe("R-NRM-041 and FR-TAQ-05 on words the lexicon lacks", () => {
  const MARKS = ["\u064E", "\u0650", "\u064F", "\u0652"];
  test("any mark on any letter but the last adds no weight, and all stay only with the note", () => {
    let removed = 0;
    let unfit = 0;
    for (const key of ["خرقم", "ژپلمن", "مشتاک", "ملک‌دار", "خوابل", "ژپھلم", "ژہوئی", "بلگرم"]) {
      const plain = word(key).readings;
      expect(plain.every((r) => r.source === "g2p" || r.source === "compound")).toBe(true);
      const all = new Set(plain.map((r) => r.weights));
      for (let at = 1; at < key.length; at++)
        for (const mark of MARKS) {
          const typed = key.slice(0, at) + mark + key.slice(at);
          const w = word(typed);
          const left = w.readings.map((r) => r.weights);
          expect([typed, left.filter((x) => !all.has(x))]).toEqual([typed, []]);
          expect(left.length).toBeGreaterThan(0);
          if (w.notes.length > 0) {
            unfit++;
            expect(w.readings).toEqual(plain);
          } else removed += all.size - left.length;
          expect(word(typed, false).readings).toEqual(plain);
        }
    }
    expect(removed).toBeGreaterThan(20);
    expect(unfit).toBeGreaterThan(0);
  });
});
