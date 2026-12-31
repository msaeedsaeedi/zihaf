// SPDX-License-Identifier: GPL-2.0-only
// R-CRW-013 (#239): an Arabic word's doubled last consonant before izafat and
// و; and R-CRW-011, R-CRW-012 on a sounded و. The words are as Platts prints
// them (muḥibb, partav "when followed by iẓāfat"), the weights the handbook's
// (§3.2: fan-ne, ja-ve), and the misras are held to their poem's metre.

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEngine, type LineResult } from "@zihaf/engine";
import { lookupParity } from "@zihaf/engine/internal";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { trainG2p, trainingWords } from "../src/g2p/index.ts";
import { encodeLexicon, keyReadings } from "../src/lexicon/index.ts";
import { built, ROOT, rows } from "./dictionaries.ts";

const read = (f: string): string => readFileSync(join(ROOT, "data", "catalogue", f), "utf8");
const readings = keyReadings(rows);
const engine = createEngine({
  lexicon: encodeLexicon(readings).bytes,
  g2p: trainG2p(trainingWords(readings)).bytes,
  catalogue: JSON.parse(
    JSON.stringify(catalogueArtefact(readMetres(read("metres.tsv")), readFeet(read("feet.tsv")))),
  ) as unknown,
});
const metresOf = (r: LineResult): string[] => r.matches.map((m) => m.metreId);
const supplied = (r: LineResult, metre: string): string[] =>
  r.matches.find((m) => m.metreId === metre)?.impliedIzafat?.words.map((w) => w.spelling) ?? [];

const RAMAL = "ramal-musaddas-mahzuf";
const KHAFIF = "khafif-musaddas-makhbun-mahzuf-maqtu";
const MUJTASS = "mujtass-musamman-makhbun-mahzuf";
const MUZARE = "muzare-musamman-akhrab-makfuf-mahzuf";
// The metre of the other misras of ghalib:35:96, which Pritchett does not list.
const RAJAZ = "rajaz-musamman-matvi-makhbun";

describe("R-CRW-013: a doubled last consonant before izafat", () => {
  test.each([
    ["مستحق لعنت عالم ہوا", RAMAL, "مستحقِ"], // Mir: mus-ta-ḥaq-qe
    ["دلا ہے موسم پیری محل جام شراب", MUJTASS, "محلِ"], // Nasikh: ma-ḥal-le
  ])("R-CRW-013: %s fits its poem's metre", (text, metre, spelling) => {
    const r = engine.scanLine(text);
    expect(metresOf(r)).toContain(metre);
    expect(supplied(r, metre)).toContain(spelling);
    expect(
      r.matches.find((m) => m.metreId === metre)?.spans?.some((s) => s.rules.includes("R-CRW-013")),
    ).toBe(true);
  });

  test("R-CRW-013: Ghalib's مُحبِّ چار یار, as typed, and with the marks in the other order", () => {
    // ghalib:35:96, line 18: mu-ḥib-be chār yār.
    for (const w of ["مُحبِّ", "محب\u0651\u0650", "محبِ"]) {
      const r = engine.scanLine(`ایک ${w} چار یار، عاشقِ ہشت و چار ایک`);
      expect([w, metresOf(r)]).toEqual([w, expect.arrayContaining([RAJAZ])]);
      expect(r.matches.every((m) => m.impliedIzafat === null)).toBe(true);
    }
  });

  test("R-CRW-013: a consonant no source doubles stays single", () => {
    // نظرِ is `--x`, the handbook's own example (§3.2).
    const doubled = engine
      .scanLine("نظرِ یار سے کوئی نہ بچا")
      .matches.flatMap((m) => (m.spans ?? []).flatMap((s) => s.rules));
    expect(doubled).not.toContain("R-CRW-013");
  });

  test("the parity profile reads the words as before", () => {
    for (const w of ["محب", "محل", "مستحق"])
      expect([w, new Set(lookupParity(built, w).readings.map((r) => r.code)).size]).toEqual([w, 1]);
  });
});

describe("R-CRW-011 R-CRW-012: izafat on a sounded و", () => {
  test.each([
    ["رہرو راہ عشق تھے لاکھوں", KHAFIF, "رہروِ"], // Dagh: rah-ra-ve
    ["شب ہم کو میرؔ پرتو مہتاب لے گیا", MUZARE, "پرتوِ"], // Mir: par-ta-ve
    ["زیر نگیں قلمرو ہندوستاں ہوا", MUZARE, "قلمروِ"], // Atish: qa-lam-ra-ve
  ])("R-CRW-012: %s has it though no zer is typed", (text, metre, spelling) => {
    const r = engine.scanLine(text);
    expect(metresOf(r)).toContain(metre);
    expect(supplied(r, metre)).toContain(spelling);
  });

  test("R-CRW-012: none after a و that is a long vowel, or may be one", () => {
    // آہو, ابرو: ū takes ئے. پہلو is pahlū and pahlav, and is not settled.
    for (const w of ["آہو", "ابرو", "پہلو"]) {
      const all = engine
        .scanLine(`${w} یار کی قسم`)
        .matches.flatMap((m) => m.impliedIzafat?.words ?? []);
      expect([w, all.filter((x) => x.word === 0)]).toEqual([w, []]);
    }
  });

  test("R-CRW-011: typed, -ve is the usual reading and costs nothing more", () => {
    const cost = (text: string): number | undefined =>
      engine.scanLine(text).matches.find((m) => m.metreId === MUZARE)?.cost;
    expect(cost("شب ہم کو میرؔ پرتوِ مہتاب لے گیا")).toBe(0);
  });
});
