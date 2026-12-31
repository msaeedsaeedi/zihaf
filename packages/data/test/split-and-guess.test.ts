// SPDX-License-Identifier: GPL-2.0-only
// R-LEX-030 with the unknown-word model (#231): a word that can be cut into
// two known words is weighed from its letters too, and the metre decides.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEngine, type EngineConfig } from "@zihaf/engine";
import {
  lookupImproved,
  type LookupSwitches,
  openG2p,
  PROVISIONAL_LOOKUP_COSTS,
} from "@zihaf/engine/internal";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { trainG2p, trainingWords } from "../src/g2p/index.ts";
import { encodeLexicon, keyReadings } from "../src/lexicon/index.ts";
import { built, ROOT, rows } from "./dictionaries.ts";

const read = (...p: string[]): string => readFileSync(join(ROOT, "data", ...p), "utf8");
const readings = keyReadings(rows);
const g2p = trainG2p(trainingWords(readings)).bytes;
const model = openG2p(g2p);
const engine = createEngine({
  lexicon: encodeLexicon(readings).bytes,
  g2p,
  catalogue: JSON.parse(
    JSON.stringify(
      catalogueArtefact(
        readMetres(read("catalogue", "metres.tsv")),
        readFeet(read("catalogue", "feet.tsv")),
      ),
    ),
  ) as unknown,
});
const ON: LookupSwitches = {
  derived: true,
  compound: true,
  noonVariant: true,
  model: true,
  lists: true,
  loanShort: false,
  finalCluster: true,
  spelling: true,
  hehAspirate: true,
  typedMarks: true,
};
const look = (key: string, sw: Partial<LookupSwitches> = {}, joins: number[] = []) =>
  lookupImproved(built, { key, joins }, { ...ON, ...sw }, PROVISIONAL_LOOKUP_COSTS, model).readings;
const KHAFIF = "khafif-musaddas-makhbun-mahzuf-maqtu";
const scan = (line: string, o: Partial<EngineConfig> = {}) =>
  engine.scanLine(line, { metre: KHAFIF, ...o });

describe("R-LEX-030: a word cut in two is weighed from its letters too", () => {
  test("the split's readings and the model's, one per weight, the cheaper kept, cheapest first", () => {
    const split = look("مشتاک", { model: false });
    const guess = look("مشتاک", { compound: false });
    const both = look("مشتاک");
    expect(split.map((r) => r.weight)).toEqual(["=-=", "-=="]);
    expect(guess.some((r) => r.weight === "==-")).toBe(true);
    expect(split.some((r) => r.weight === "==-")).toBe(false);
    expect(new Set(both.map((r) => r.weight))).toEqual(
      new Set([...split, ...guess].map((r) => r.weight)),
    );
    expect(new Set(both.map((r) => r.weight)).size).toBe(both.length);
    for (const r of both) {
      const costs = [...split, ...guess].filter((x) => x.weight === r.weight).map((x) => x.cost);
      expect(r.cost).toBe(Math.min(...costs));
    }
    expect(both.map((r) => r.cost)).toEqual(both.map((r) => r.cost).sort((a, b) => a - b));
  });

  test("of two readings with one weight and one cost, the split's is kept", () => {
    // مستاک: مس + تاک, and the letters say the same.
    const split = look("مستاک", { model: false });
    const guess = look("مستاک", { compound: false });
    const tie = split.find((r) => guess.some((g) => g.weight === r.weight && g.cost === r.cost));
    expect(tie).toBeDefined();
    expect(look("مستاک").find((r) => r.weight === tie?.weight)?.source).toBe("compound");
  });

  test("a ZWNJ keeps the split alone, as does no model", () => {
    const split = look("مشتاک", { model: false }, [3]);
    expect(split.length).toBeGreaterThan(0);
    expect(look("مشتاک", {}, [3])).toEqual(split);
    expect(look("مشتاک").length).toBeGreaterThan(split.length);
  });

  test("R-NRM-016: the same under an izafat hamza", () => {
    const at = (key: string, sw: Partial<LookupSwitches> = {}) =>
      lookupImproved(
        built,
        { key, joins: [], followed: true },
        { ...ON, ...sw },
        PROVISIONAL_LOOKUP_COSTS,
        model,
      );
    const got = at("کیشوخئ");
    expect(got.izafatOn).toBe("کیشوخی");
    expect(new Set(got.readings.map((r) => r.source))).toEqual(new Set(["compound", "g2p"]));
    expect(at("کیشوخئ", { model: false }).readings.every((r) => r.source === "compound")).toBe(
      true,
    );
  });

  test("a word of the lexicon, a derived word and one with no cut are as before", () => {
    for (const w of ["مشتاق", "کتابیں", "مستاق"])
      expect(look(w).map((r) => [r.weight, r.source])).toEqual(
        look(w, { compound: false }).map((r) => [r.weight, r.source]),
      );
  });
});

describe("R-RNK-040: a line with a word cut in two", () => {
  test("مشتاک fits as مشتاق does, by a guess, and says so", () => {
    const r = scan("ہم ہیں مشتاک اور وہ بیزار");
    expect(r.level).toBe("fits");
    const [m] = r.matches;
    const span = m?.spans?.[2];
    expect(m?.weights?.slice(span?.start, span?.end)).toBe("==-");
    expect(r.words[2]?.confidence).toBe("model");
    expect(r.diagnostics.map((d) => d.code)).toContain("lex.guessed_word");
    expect(scan("ہم ہیں مشتاک اور وہ بیزار", { lookupModel: false }).level).toBe("noFit");
  });

  test("two words typed as one still fit by the split", () => {
    const r = scan("یا الٰہی یہماجرا کیا ہے");
    expect(r.level).toBe("fits");
    const word = r.words.findIndex((w) => w.key === "یہماجرا");
    const at = r.matches[0]?.path?.[word] ?? -1;
    expect(r.words[word]?.readings[at]?.source).toBe("compound");
  });

  // Ghalib, two words of the line run together; no guess of قیساور has its weights.
  test("a split is sure however dear, a guess as dear is not", () => {
    const { costs } = engine.config;
    const r = engine.scanLine("جز قیساور کوئی نہ آیا بروئے کار", {
      metre: "muzare-musamman-akhrab-makfuf-mahzuf",
      costs: { ...costs, lookup: { ...costs.lookup, compound: 6 } },
    });
    const word = r.words[1]?.readings[r.matches[0]?.path?.[1] ?? -1];
    expect([word?.source, word?.cost]).toEqual(["compound", 6]);
    expect(r.words[1]?.confidence).toBe("model");
    expect(r.level).toBe("fits");
    // Ghalib 40:240 fits only with an unlikely guess of جانکاہئ, no dearer than that split.
    const g = engine.scanLine("کہیں حقیقتِ جانکاہئِ مرض لکھیے");
    const guess = g.words[2]?.readings[g.matches[0]?.path?.[2] ?? -1];
    expect(guess?.source).toBe("g2p");
    expect(guess?.cost).toBeLessThanOrEqual(6);
    expect(g.level).toBe("notSure");
  });

  test("a misfit is not checked: the word's weights are not known", () => {
    const line = "ہم مشتاک اور بیزار";
    expect(scan(line, { lookupModel: false }).level).toBe("noFit");
    const r = scan(line);
    expect([r.level, r.matches]).toEqual(["notChecked", []]);
    expect(r.diagnostics.map((d) => d.code)).toContain("lex.guess_unfit");
  });

  // The scan will not call it broken, but who asks for islah is told what the metre needs.
  test("R-ISL-010: islah diagnoses a misfit with a guessed word, and marks the word", () => {
    // One word cut in two, and one the model alone reads; بیزار is left without وہ.
    for (const w of ["مشتاک", "مستاق"]) {
      const r = engine.islah([`ہم ہیں ${w} اور بیزار`], 0, { metre: KHAFIF });
      expect(r.line.level).toBe("notChecked");
      expect(r.line.words[2]?.confidence).toBe("model");
      // Its family's forms (R-RNK-060).
      expect(r.candidates.map((c) => c.metreId)).toContain(KHAFIF);
      for (const c of r.candidates) expect(c.metreId).toStartWith("khafif-musaddas-makhbun-mahzuf");
      expect(r.candidates[0]?.edits).toBeGreaterThan(0);
      expect(r.candidates[0]?.deviations.length).toBeGreaterThan(0);
    }
    // With nothing to scan, or a word no source reads, there is still nothing to say.
    expect(engine.islah(["۔"], 0, { metre: KHAFIF }).candidates).toEqual([]);
    const none = engine.islah(["ہم ہیں مستاق اور بیزار"], 0, { metre: KHAFIF, lookupModel: false });
    expect([none.line.level, none.candidates]).toEqual(["notChecked", []]);
  });

  test("R-ISL-040: islah still gives the word that was meant", () => {
    const r = engine.islah(["ہم ہیں مشتاک اور وہ بیزار"], 0, { metre: KHAFIF });
    expect(r.closeWords.map((x) => x.spelling)).toEqual(["مشتاق"]);
  });
});
