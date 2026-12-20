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
  checkMetamorphic,
  type Metamorphic,
  diacriticVariant,
  gateMetamorphic,
  verdictOf,
  vowelled,
  whitespaceVariant,
  ZWNJ,
  zwnjVariant,
  type MetamorphicSource,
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
    const broken = (ws: readonly string[]) => ` ${ws.slice(1).join("  ")} `;
    const m = checkMetamorphic(engine, tiled("improved").slice(0, 40), "improved", {
      whitespace: broken,
      zwnj: zwnjVariant,
    });
    expect(m.inMetre).toBe(40);
    expect(m.failures.length).toBeGreaterThan(30);
    expect(new Set(m.failures.map((f) => f.check))).toEqual(new Set(["whitespace"]));
    expect(gateMetamorphic(m).unexpected.length).toBe(m.failures.length);
  });

  test("a ZWNJ variant that moves the metre away is reported as a ZWNJ failure", () => {
    // Replacing the vowels of every word by nothing: the verdict changes.
    const broken = (ws: readonly string[]) => ws.map((w) => w.replace(/[ا-ی]/gu, "")).join(" ");
    const m = checkMetamorphic(engine, tiled("parity").slice(0, 40), "parity", {
      whitespace: whitespaceVariant,
      zwnj: broken,
    });
    expect(m.failures.length).toBeGreaterThan(0);
    expect(new Set(m.failures.map((f) => f.check))).toEqual(new Set(["zwnj"]));
    // Parity has no known bug here, so every one is unexpected.
    expect(gateMetamorphic(m).unexpected.length).toBe(m.failures.length);
  });

  test("a known bug explains only the inputs it names: #211", () => {
    const fail = (check: "zwnj" | "whitespace", words: string[]) => ({
      id: "line",
      check,
      words,
      text: "",
      expected: "",
      got: "",
    });
    const m = (failures: ReturnType<typeof fail>[]) => ({
      profile: "improved" as const,
      inMetre: 1,
      diacritic: 0,
      failures,
    });
    expect(gateMetamorphic(m([fail("zwnj", ["جوہرِ", "اندیشہ"])]))).toEqual({
      unexpected: [],
      stale: [],
    });
    expect(gateMetamorphic(m([fail("zwnj", ["کیا", "دل", "و", "جان"])])).unexpected).toEqual([]);
    // Without a word the bug names (izafat, ataf, a final letter of #211) it is not that bug.
    expect(gateMetamorphic(m([fail("zwnj", ["سخن", "گوی"])])).unexpected).toEqual([
      "improved zwnj line",
    ]);
    // A whitespace failure is not that bug either.
    expect(gateMetamorphic(m([fail("whitespace", ["جوہرِ"])])).unexpected).toEqual([
      "improved whitespace line",
    ]);
  });

  test("a known bug that no longer fails is stale and fails the gate", () => {
    const none: Metamorphic = { profile: "improved", inMetre: 1, diacritic: 0, failures: [] };
    expect(gateMetamorphic(none)).toEqual({ unexpected: [], stale: ["#211"] });
    const other: Metamorphic = { ...none, profile: "parity" };
    expect(gateMetamorphic(other)).toEqual({ unexpected: [], stale: [] });
  });

  test("#211 (R-TOK-010): the two minimal inputs still change the verdict in improved only", () => {
    const verdict = (text: string, profile: "parity" | "improved") =>
      verdictOf(engine.scanLine(text, { profile }));
    const cases: [string, string][] = [
      ["لاف فریبِ سادہ دلی", `لاف فریبِ${ZWNJ} سادہ دلی`],
      ["کیا دل و جان", `کیا دل و${ZWNJ} جان`],
    ];
    for (const [plain, joined] of cases) {
      expect(verdict(joined, "improved")).not.toBe(verdict(plain, "improved"));
      expect(verdict(joined, "parity")).toBe(verdict(plain, "parity"));
    }
  });
});

describe("through the engine (both profiles)", () => {
  // Development lines with their poem's metre (Pritchett's labels, ADR-033); every
  // third, so the test stays inside the time limit. The report runs them all.
  const development: MetamorphicSource[] = ghalib
    .flatMap((r) => {
      const metre = labels.get(r.poem);
      const lineWords = r.text.split(" ").filter((w) => w !== "");
      return metre === undefined ? [] : [{ id: `${r.poem}:${r.n}`, metre, words: lineWords }];
    })
    .filter((_, i) => i % 3 === 0);

  test("BM-ACC-08, R-TOK-010, R-NRM-040: whitespace and ZWNJ keep the verdict; diacritics keep the metre", () => {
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
      // Enough lines, and enough diacritic variants, for the check to mean something.
      expect(m.inMetre).toBeGreaterThan(400);
      expect(m.diacritic).toBeGreaterThan(200);
      const gate = gateMetamorphic(m);
      expect(gate.unexpected).toEqual([]);
      expect(gate.stale).toEqual([]);
    }
  });
});
