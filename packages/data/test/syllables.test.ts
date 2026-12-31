// SPDX-License-Identifier: GPL-2.0-only
// R-WGT-090 (#140): the letters under each weight. Checked against the
// lexicon's own files: what the built artefact gives for a reading, put
// together, is the row's `syllables` column, and each piece has the letters
// its weight needs. Examples are written by hand.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEngine } from "@zihaf/engine";
import { lettersByWeight, lookupImproved, openLexicon, packPieces } from "@zihaf/engine/internal";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { encodeLexicon, keyReadings, weightSyllables } from "../src/lexicon/index.ts";
import type { LexRow } from "../src/lexicon/model.ts";
import { built, byId, ROOT, rows } from "./dictionaries.ts";

const bare = (s: string): string => s.replace(/[\p{M}]/gu, "");
const SWITCHES = {
  derived: true,
  compound: true,
  noonVariant: true,
  model: true,
  lists: false,
  loanShort: false,
  finalCluster: false,
  spelling: false,
  hehAspirate: false,
  typedMarks: false,
};

describe("R-WGT-090: a split cut by its weights", () => {
  const cases: [string, string, string, string[] | null][] = [
    // One unit, several weights.
    ["کتاب", "کِتاب", "-=-", ["کِ", "تا", "ب"]],
    ["نگاہ", "نِگاہ", "-=-", ["نِ", "گا", "ہ"]],
    ["روحانیت", "رُو+حا+نِیَت", "==-=", ["رُو", "حا", "نِ", "یَت"]],
    ["دل", "دِل", "=", ["دِل"]],
    // آ is a long by itself.
    ["آپ", "آپ", "=-", ["آ", "پ"]],
    // ھ and ں stay with the letter before them (R-WGT-050, R-WGT-060).
    ["جہاں", "جَہاں", "-=", ["جَ", "ہاں"]],
    ["دھواں", "دھُواں", "-=", ["دھُ", "واں"]],
    // A nasal ن adds no weight.
    ["باندھ", "بانْدھ", "=-", ["بانْ", "دھ"]],
    // A doubled letter closes one syllable and opens the next.
    ["محبت", "مَحَب+بَت", "-==", ["مَ", "حَب", "بَت"]],
    // The word leaves its final long flexible (R-WGT-020).
    ["ہستی", "ہَس+تی", "=x", ["ہَس", "تی"]],
    // Units and weight disagree: دوسْت weighs `=--`, its exception `=-`.
    ["دوست", "دوسْت", "=-", null],
    ["ہنس", "ہَنْس", "=", ["ہَنْس"]],
    // A letter's name is not the letter.
    ["ب", "بے", "-", null],
    // Another word's split.
    ["دل", "دِن", "=", null],
    // Not letters.
    ["موت", "مَوت+(و", "=--", null],
    ["دل", "", "=", null],
    ["دل", "دِل", "", null],
  ];
  for (const [key, split, weight, want] of cases)
    test(`R-WGT-090: ${key} ${split || "(none)"} ${weight || "(none)"}`, () => {
      expect(weightSyllables(key, split, weight)).toEqual(want);
    });
});

describe("R-WGT-090: the built lexicon against the TSV", () => {
  test("R-WGT-090: every split is its row's syllables, with the letters each weight needs", () => {
    const wrong: string[] = [];
    let checked = 0;
    let unsettled = 0;
    for (const key of built.keyList())
      for (const r of built.readings(key)) {
        const row = byId.get(r.id);
        if (r.syllables === null) {
          if (row && row.syllables !== "" && r.source !== "noon-ghunna") unsettled++;
          continue;
        }
        checked++;
        const say = (why: string): number =>
          wrong.push(`${key} ${r.id} ${r.weight} ${r.syllables?.join("|")}: ${why}`);
        if (r.syllables.length !== r.weight.length) say("one per weight");
        const column = (row?.syllables ?? "").replace(/[+ ]/g, "");
        const whole = r.syllables.join("");
        if (r.source === "noon-ghunna") {
          if (bare(whole) !== bare(column).replace(/ن$/, "ں")) say("not the ن entry's");
        } else if (whole !== column) say(`row has ${column}`);
        // ھ and ں are no letters here, آ is two; a nasal ن may be one too many.
        r.syllables.forEach((s, i) => {
          const n = Array.from(bare(s).replace(/[ھں]/g, "")).reduce(
            (m, c) => m + (c === "آ" ? 2 : 1),
            0,
          );
          const need = r.weight[i] === "-" ? 1 : 2;
          // A ں variant keeps its ن entry's weight but for a final short
          // (R-WGT-050): the ں of سَں stands for the ن the weight counts.
          if (r.source === "noon-ghunna" && s.endsWith("ں") && n === need - 1) return;
          if (n !== need && !(n === need + 1 && s.includes("نْ")))
            say(`${n} letters under ${r.weight[i]}`);
        });
      }
    expect(wrong.slice(0, 20)).toEqual([]);
    expect(checked).toBeGreaterThan(49_000);
    expect(unsettled).toBeLessThan(3_000);
  }, 60_000);

  test("R-WGT-090: a variation read through its parent's key does not lend its spelling", () => {
    const row = (
      id: string,
      key: string,
      syllables: string,
      more: Partial<LexRow> = {},
    ): LexRow => ({
      id,
      key,
      sense: 0,
      muarrab: "",
      syllables,
      language: "",
      kind: "base",
      parent: "",
      codes: "",
      note: "",
      ...more,
    });
    const lex = openLexicon(
      encodeLexicon(
        keyReadings([
          row("m:1", "زمین", "زَ+مِین"),
          row("v:2", "زمی", "زَ+مِی", { kind: "variation", parent: "m:1" }),
        ]),
      ).bytes,
    );
    expect(lex.readings("زمین").map((r) => [r.id, r.syllables])).toEqual([
      ["m:1", ["زَ", "مِی", "ن"]],
      ["v:2", null],
    ]);
    expect(lex.readings("زمی")[0]?.syllables).toEqual(["زَ", "مِی"]);
    // R-WGT-050: the ں variant, its ن no longer a syllable.
    expect(lex.readings("زمیں")[0]?.syllables).toEqual(["زَ", "مِیں"]);
  });

  test("a syllable the format cannot hold is refused", () => {
    expect(() => packPieces("دل", ["د*"])).toThrow("has");
    expect(() => packPieces("دل", ["د\n"])).toThrow("has");
  });
});

describe("R-WGT-091: the rule against the lexicon's own splits", () => {
  // Letters only: the rule gives no vowel marks. The lexicon spells ئ and ؤ
  // as ا, a ؤ that is a long by itself as او, and a nasal ن with a jazm or as ں.
  const plain = (s: string): string =>
    bare(s)
      .replace(/ں/g, "ن")
      .replace(/^ؤ(?=ن?$)/, "او")
      .replace(/[ئؤ]/g, "ا")
      .replace("اون", "ون");
  test("R-WGT-091: the syllables break where the lexicon's do", () => {
    const differ: string[] = [];
    let given = 0;
    let known = 0;
    for (const key of built.keyList())
      for (const r of built.readings(key)) {
        if (r.syllables === null || r.weight.length < 2 || r.source === "noon-ghunna") continue;
        known++;
        const got = lettersByWeight(key, r.weight);
        if (got === null) continue;
        given++;
        const sizes = (p: readonly string[]): string =>
          p.map((x) => Array.from(bare(x).replace(/[ھں]/g, "")).length).join();
        if (
          sizes(got) !== sizes(r.syllables) &&
          got.map(plain).join() !== r.syllables.map(plain).join()
        )
          differ.push(`${key} ${r.weight} ${got.join("+")} / ${r.syllables.join("+")}`);
      }
    expect(given / known).toBeGreaterThan(0.8);
    // Where a silent and a doubled letter cancel out (خرانٹ: خُر, رانْ, ٹ), or a
    // sourced row has a nasal ن or a hamza the letters do not show (اندھیرے, آئینے).
    // 43 of 41,137.
    expect(differ.length / given).toBeLessThan(0.0012);
    expect(differ.length).toBeGreaterThan(0);
  }, 60_000);

  test("L-04: an exception row has no split, so one by rule cannot pass for the lexicon's", () => {
    // Every exception row is still without a split (L-04).
    const exceptions = rows.filter((r) => r.kind === "exception");
    expect(exceptions.length).toBeGreaterThan(800);
    expect(exceptions.filter((r) => r.syllables !== "")).toEqual([]);
    for (const key of ["میرا", "ہوا", "کہتے"])
      for (const r of built.readings(key))
        if (r.source === "exception") expect(r.syllables).toBeNull();
  });
});

describe("R-WGT-090: syllables in results", () => {
  const read = (f: string): string => readFileSync(join(ROOT, "data", "catalogue", f), "utf8");
  const engine = createEngine({
    lexicon: encodeLexicon(keyReadings(rows)).bytes,
    catalogue: JSON.parse(
      JSON.stringify(catalogueArtefact(readMetres(read("metres.tsv")), readFeet(read("feet.tsv")))),
    ) as unknown,
  });
  const of = (line: string, word: number, profile: "improved" | "parity") =>
    engine
      .scanLine(line, { profile })
      .words[word]?.readings.map((r) => [r.weights, r.source, r.syllables]);

  test("R-WGT-090: rows of one weight that differ in marks share their letters", () => {
    // گِلا and گَلا are both `-x`: the reading does not say which.
    expect(lookupImproved(built, { key: "گلا", joins: [] }, SWITCHES).readings[0]).toMatchObject({
      weight: "-x",
      syllables: ["گ", "لا"],
    });
    // مَحَبّت and مُحَبّت differ in the first syllable only.
    expect(lookupImproved(built, { key: "محبت", joins: [] }, SWITCHES).readings[0]).toMatchObject({
      weight: "-==",
      syllables: ["م", "حَب", "بَت"],
    });
    // An exception has no split; the row under it has one of that weight.
    expect(lookupImproved(built, { key: "باندھ", joins: [] }, SWITCHES).readings[0]).toMatchObject({
      weight: "=-",
      source: "exception",
      syllables: ["بانْ", "دھ"],
    });
    // Parity reads the exception alone.
    expect(of("باندھ", 0, "parity")).toEqual([["=-", "exception", null]]);
    // دوست is `=-` by its exception; its own row weighs `=--`.
    const dost = lookupImproved(built, { key: "دوست", joins: [] }, SWITCHES).readings;
    expect(dost.find((r) => r.weight === "=-")?.syllables).toBeNull();
  });

  test("R-WGT-090: filled in both profiles, null where no row settles it", () => {
    for (const profile of ["improved", "parity"] as const)
      expect(of("دل کتاب ہے", 1, profile)).toContainEqual(["-=-", "lexicon", ["کِ", "تا", "ب"]]);
    // کتابیں is not looked at here; a derived reading has no row of its own.
    const derived = engine
      .scanLine("نگاہِ ناز کے کتابیے ژپکوں میں")
      .words.flatMap((w) => w.readings)
      .filter((r) => r.source !== "lexicon" && r.source !== "plural" && r.source !== "variation");
    for (const r of derived.filter((x) => x.source !== "exception")) expect(r.syllables).toBeNull();
  });

  test("R-WGT-091: a split made by rule is kept apart from the lexicon's", () => {
    const readings = (line: string, word: number, profile: "improved" | "parity" = "improved") =>
      engine
        .scanLine(line, { profile })
        .words[word]?.readings.map((r) => [r.weights, r.syllables, r.ruleSyllables]);
    // The exception میرا: no split of its own, in either profile.
    for (const profile of ["improved", "parity"] as const)
      expect(readings("میرا", 0, profile)).toContainEqual(["=x", null, ["می", "را"]]);
    // The lexicon's split wins, and the rule's is not given beside it.
    expect(readings("کتاب", 0)).toEqual([["-=-", ["کِ", "تا", "ب"], null]]);
    expect(readings("کتاب", 0, "parity")).toContainEqual(["-=-", ["کِ", "تا", "ب"], null]);
    // A silent letter: neither.
    expect(readings("دوست", 0, "parity")).toContainEqual(["=-", null, null]);
    // Improved: the row whose cluster is closed gives the letters (R-WGT-030).
    expect(readings("دوست", 0)).toEqual([["=-", ["دوسْ", "ت"], null]]);
    // A typed shadda doubles its letter: the count could agree by chance.
    for (const profile of ["improved", "parity"] as const) {
      const typed = readings("میرّا", 0, profile) ?? [];
      expect(typed.length).toBeGreaterThan(0);
      for (const r of typed) expect(r[2]).toBeNull();
    }
    // Parity weights are taken after the cross-word rules.
    expect(readings("درخورِ", 0, "parity")).toContainEqual(["=-x", null, null]);
    for (const line of ["نگاہِ ناز کے کتابیے ژپکوں میں", "میرا دل ہوا ہے کہتے جیسے"])
      for (const w of engine.scanLine(line).words)
        for (const r of w.readings) {
          if (r.syllables) expect(r.ruleSyllables).toBeNull();
          if (r.ruleSyllables) expect(r.ruleSyllables.length).toBe(r.weights.length);
        }
  });

  test("R-WGT-090: a parity reading changed by a cross-word rule has none", () => {
    let changed = 0;
    for (const w of engine.scanLine("نگاہِ ناز اور کتاب", { profile: "parity" }).words)
      for (const r of w.readings) {
        if (r.syllables) expect(r.syllables.length).toBe(r.weights.length);
        if (!r.rules.some((x) => x.startsWith("R-CRW-"))) continue;
        changed++;
        expect(r.syllables).toBeNull();
      }
    expect(changed).toBeGreaterThan(0);
  });
});
