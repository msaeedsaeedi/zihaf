// SPDX-License-Identifier: GPL-2.0-only
// R-WGT-090 (#140): the letters under each weight. Checked against the
// lexicon's own files: what the built artefact gives for a reading, put
// together, is the row's `syllables` column, and each piece has the letters
// its weight needs. Examples are written by hand.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEngine, lookupImproved, openLexicon, packPieces } from "@zihaf/engine";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { encodeLexicon, keyReadings, weightSyllables } from "../src/lexicon/index.ts";
import type { LexRow } from "../src/lexicon/model.ts";
import { built, byId, ROOT, rows } from "./dictionaries.ts";

const bare = (s: string): string => s.replace(/[\p{M}]/gu, "");
const SWITCHES = { derived: true, compound: true, noonVariant: true, model: true };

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
