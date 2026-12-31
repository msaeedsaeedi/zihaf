// SPDX-License-Identifier: GPL-2.0-only
// Metamorphic checks (WP-QA-03, BM-ACC-08; §11 "Metamorphic"): whitespace and
// ZWNJ variants of an in-metre line keep its verdict, and diacritics that
// agree with the reading the engine chose keep its metre (R-NRM-040,
// R-LEX-010, R-TOK-010).

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEngine, PROFILES, type LineResult } from "@zihaf/engine";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { readMetreLabels, readTable } from "../src/corpus/index.ts";
import { generate, vocabulary } from "../src/generated/run.ts";
import {
  atOdds,
  checkMetamorphic,
  checkWrongMarks,
  diacriticVariant,
  failureLines,
  verdictOf,
  vowelled,
  whitespaceVariant,
  ZWNJ,
  zwnjVariant,
  type MetamorphicSource,
  STANDARD_VARIANTS,
} from "../src/generated/metamorphic.ts";
import { encodeLexicon, keyReadings, readLexicon } from "../src/lexicon/index.ts";

const ROOT = join(import.meta.dir, "..", "..", "..");

const metres = readMetres(readFileSync(join(ROOT, "data", "catalogue", "metres.tsv"), "utf8"));
const catalogue: unknown = JSON.parse(
  JSON.stringify(
    catalogueArtefact(
      metres,
      readFeet(readFileSync(join(ROOT, "data", "catalogue", "feet.tsv"), "utf8")),
    ),
  ),
);
const LEXICON = encodeLexicon(keyReadings(await readLexicon(join(ROOT, "data", "lexicon")))).bytes;
const engine = createEngine({ lexicon: LEXICON, catalogue });
const ghalib = readTable(
  "ghalib",
  readFileSync(join(ROOT, "data", "corpus", "ghalib.tsv"), "utf8"),
  "ghalib.tsv",
);
const words = ghalib.flatMap((r) => r.text.split(" "));
const labels = readMetreLabels(
  readFileSync(join(ROOT, "data", "corpus", "pritchett-ghalib.tsv"), "utf8"),
);

describe("variant builders", () => {
  test("whitespace: doubled spaces between words, one space at each end", () => {
    expect(whitespaceVariant(["دل", "نشیں"])).toBe(" دل  نشیں ");
    expect(whitespaceVariant(["دل"])).toBe(" دل ");
  });
  test("R-TOK-010 ZWNJ: one at the end of each word, before its space, none added to letters", () => {
    expect(zwnjVariant(["دل", "نشیں"])).toBe(`دل${ZWNJ} نشیں${ZWNJ}`);
    expect(zwnjVariant(["دل", "نشیں"]).replaceAll(ZWNJ, "")).toBe("دل نشیں");
  });
  test("R-NRM-040 diacritics: a word takes the marks of its chosen reading only when they spell its letters", () => {
    expect(vowelled("دل", ["دِل"])).toBe("دِل");
    expect(vowelled("من", ["مَن"])).toBe("مَن");
    // The lexicon's marks spell a different letter (alif, R-NRM): not a variant of this word.
    expect(vowelled("وائے", ["وااے"])).toBeNull();
    // In izafat, the shadda on the same letter or not (R-CRW-013): its mark must stay.
    for (const w of ["حظِ", "حظِّ"]) expect([w, vowelled(w, ["حَظّ"])]).toEqual([w, null]);
    expect(vowelled("دل", [])).toBeNull();
    expect(vowelled("دل", null)).toBeNull();
  });
  test("R-NRM-040 diacritic variant: words without a reading keep their text", () => {
    expect(diacriticVariant(["من", "نشیں"], ["مَن", null])).toBe("مَن نشیں");
    expect(diacriticVariant(["من"], [null])).toBe("من");
  });
  test("verdict: the level and the set of metres, in any order", () => {
    const line = (level: string, ids: string[]) =>
      ({ level, matches: ids.map((metreId) => ({ metreId })) }) as unknown as LineResult;
    expect(verdictOf(line("fits", ["b", "a"]))).toBe("fits|a,b");
    expect(verdictOf(line("fits", ["a", "b"]))).toBe("fits|a,b");
    expect(verdictOf(line("notSure", ["a", "b"]))).not.toBe(verdictOf(line("fits", ["a", "b"])));
    expect(verdictOf(line("noFit", []))).toBe("noFit|");
  });
});

describe("the gate can fail (BM-ACC-08)", () => {
  const tiled = (p: (typeof PROFILES)[number]): MetamorphicSource[] =>
    generate(
      engine,
      vocabulary(engine, words, p),
      metres,
      p,
      1,
      "zihaf-metamorphic-test",
    ).tiled.map((t) => ({ id: t.id, metre: t.metre, words: t.words.map((w) => w.text) }));

  test("a whitespace variant that drops a word is reported on every line", () => {
    const m = checkMetamorphic(engine, tiled("improved").slice(0, 40), "improved", {
      ...STANDARD_VARIANTS,
      whitespace: (ws) => ` ${ws.slice(1).join("  ")} `,
    });
    expect(m.inMetre).toBe(40);
    expect(m.failures.length).toBeGreaterThan(30);
    expect(new Set(m.failures.map((f) => f.check))).toEqual(new Set(["whitespace"]));
  });

  test("a ZWNJ variant that loses letters is reported as a ZWNJ failure", () => {
    const m = checkMetamorphic(engine, tiled("parity").slice(0, 40), "parity", {
      ...STANDARD_VARIANTS,
      zwnj: (ws) => ws.map((w) => w.replace(/[ا-ی]/gu, "")).join(" "),
    });
    expect(m.failures.length).toBeGreaterThan(0);
    expect(new Set(m.failures.map((f) => f.check))).toEqual(new Set(["zwnj"]));
  });

  test("a diacritic variant with a mark the reading does not have is reported: a final zer is izafat (R-CRW-010)", () => {
    const m = checkMetamorphic(engine, tiled("improved").slice(0, 40), "improved", {
      ...STANDARD_VARIANTS,
      diacritic: (ws) => ws.map((w) => `${w}\u0650`).join(" "),
    });
    expect(m.failures.length).toBeGreaterThan(0);
    expect(new Set(m.failures.map((f) => f.check))).toEqual(new Set(["diacritic"]));
  });

  test("a line that is not in its metre is counted and left out; words with marks are counted", () => {
    const first = tiled("improved")[0];
    if (!first) throw new Error("no tiled line");
    const alone = checkMetamorphic(engine, [first], "improved");
    const both = checkMetamorphic(
      engine,
      [first, { ...first, id: "off", metre: "no-such-metre" }],
      "improved",
    );
    expect(both).toEqual({ ...alone, lines: 2 });
    expect(alone.words).toBe(first.words.length);
    // The words of the text as scanned that are not those of the line.
    let scanned: string[] = [];
    const m = checkMetamorphic(engine, [first], "improved", {
      ...STANDARD_VARIANTS,
      diacritic: (ws, marks) => {
        const text = diacriticVariant(ws, marks);
        scanned = text.split(" ");
        return text;
      },
    });
    expect(m.markedWords).toBeGreaterThan(0);
    expect(m.markedWords).toBe(scanned.filter((w, k) => w !== first.words[k]).length);
  });

  test("a failure is named by its profile, check and line", () => {
    const failure = {
      id: "g1:2",
      check: "zwnj",
      text: "",
      expected: "fits|a",
      got: "noFit|",
    } as const;
    const m = {
      profile: "improved",
      lines: 1,
      inMetre: 1,
      diacritic: 0,
      words: 1,
      markedWords: 0,
      failures: [failure],
    } as const;
    expect(failureLines(m)).toEqual(["improved zwnj g1:2: fits|a, got noFit|"]);
  });
});

describe("through the engine (both profiles)", () => {
  // Development lines with their poem's metre (Pritchett's labels, ADR-033).
  const development: MetamorphicSource[] = ghalib.flatMap((r) => {
    const metre = labels.get(r.poem);
    const lineWords = r.text.split(" ").filter((w) => w !== "");
    return metre === undefined ? [] : [{ id: `${r.poem}:${r.n}`, metre, words: lineWords }];
  });

  test("BM-ACC-08, R-TOK-010, R-NRM-040: whitespace and ZWNJ keep the verdict; correct diacritics do no harm to the metre", () => {
    for (const p of PROFILES) {
      const tiled = generate(
        engine,
        vocabulary(engine, words, p),
        metres,
        p,
        2,
        "zihaf-metamorphic-test",
      ).tiled.map((t) => ({ id: t.id, metre: t.metre, words: t.words.map((w) => w.text) }));
      const m = checkMetamorphic(engine, [...tiled, ...development], p);
      expect(failureLines(m)).toEqual([]);
      // Enough lines, and enough diacritic variants, for the check to mean something.
      expect(m.inMetre).toBeGreaterThan(1500);
      expect(m.diacritic).toBeGreaterThan(1400);
    }
  }, 60_000);

  test("R-LEX-010: the marks of another reading remove the one the engine chose, or make it dearer", () => {
    const m = checkWrongMarks(engine, development);
    expect(m.failures).toEqual([]);
    expect(m.removed).toBeGreaterThan(50);
    expect(m.removed).toBeGreaterThan(m.dearer);
  }, 60_000);

  test("the wrong-marks check can fail: with the rule off every word fails it", () => {
    const off = createEngine({ lexicon: LEXICON, catalogue }, { typedMarks: false });
    const m = checkWrongMarks(off, development);
    expect(m.words).toBeGreaterThan(50);
    expect(m.failures.length).toBe(m.words);
  });

  test("marks are at odds only where both give a letter a vowel, and not on the last", () => {
    expect(atOdds("عِلْم", "عَلَم")).toBe(true);
    expect(atOdds("عِلم", "عِلْم")).toBe(false);
    expect(atOdds("علم", "عِلم")).toBe(false);
    expect(atOdds("دِلِ", "دِلَ")).toBe(false);
  });
});
