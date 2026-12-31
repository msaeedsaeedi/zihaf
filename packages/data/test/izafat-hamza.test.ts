// SPDX-License-Identifier: GPL-2.0-only
// Izafat written as a hamza on the word's last letter, ۂ (R-NRM-014) and ئ
// (R-NRM-016), in the improved profile: the word is looked up without the
// mark and then read by R-CRW-011. Expected weights are the handbook's
// (§3.2 "izafat on ii"; exercise notes, ghazal 17 verse 5), not the engine's.

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEngine } from "@zihaf/engine";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { encodeLexicon, keyReadings } from "../src/lexicon/index.ts";
import { ROOT, rows } from "./dictionaries.ts";

const catalogue: unknown = JSON.parse(
  JSON.stringify(
    catalogueArtefact(
      readMetres(readFileSync(join(ROOT, "data", "catalogue", "metres.tsv"), "utf8")),
      readFeet(readFileSync(join(ROOT, "data", "catalogue", "feet.tsv"), "utf8")),
    ),
  ),
);
const engine = createEngine({ lexicon: encodeLexicon(keyReadings(rows)).bytes, catalogue });

/** The codes the first word can take before the next one, after the cross-word rules. */
const codes = (text: string): string[] => {
  const t = engine.traceImproved(text);
  return [...new Set((t?.lattice[0] ?? []).map((e) => e.code))].toSorted();
};
const word = (text: string, i = 0) => engine.scanLine(text).words[i];
const weights = (text: string, i = 0) => word(text, i)?.readings.map((r) => r.weights);
const fits = (text: string) => engine.scanLine(text).matches.map((m) => m.metreId);

describe("R-NRM-014 R-CRW-011: ۂ is izafat on a word in final ہ", () => {
  test("صدمۂ یک: sad-ma-he, = - x (handbook, exercise notes to ghazal 17)", () => {
    expect(codes("صدمۂ یک")).toEqual(["=-x"]);
  });
  test("the reading is the plain word's, at no cost, and names the rule", () => {
    const marked = word("صدمۂ یک")?.readings;
    const plain = word("صدمہ یک")?.readings;
    expect(plain?.length).toBeGreaterThan(0);
    expect(marked).toEqual(plain?.map((r) => ({ ...r, rules: [...r.rules, "R-NRM-014"] })) ?? []);
    expect(word("صدمۂ یک")?.surface).toBe("صدمۂ");
  });
  test("ۀ, and ہ with a combining hamza, read the same", () => {
    for (const w of ["صدمۀ", "صدمۂ", "صدمهٔ"]) expect(codes(`${w} یک`)).toEqual(["=-x"]);
  });
  test("R-CRW-010: at the line end it links to nothing, so the word is read plain", () => {
    expect(weights("یک صدمۂ", 1)).toEqual(weights("یک صدمہ", 1) ?? []);
    // The whole line as without the hamza, the izafat it may have before the word too (R-CRW-012).
    const read = (line: string) =>
      engine.traceImproved(line)?.lattice.map((col) => col.map((e) => e.code));
    expect(read("یک صدمۂ")).toEqual(read("یک صدمہ") ?? []);
  });
  test("a word the lexicon lacks without the mark stays unknown", () => {
    expect(weights("ظظظۂ دل")).toEqual([]);
    expect(weights("ۂ دل")).toEqual([]);
  });
});

describe("R-NRM-016 R-CRW-011: final ئ before a word is izafat on a word in final ی", () => {
  test("شوخئ تحریر: sho-xi-ye, = - x (handbook §3.2), and legacy's code for a long ī", () => {
    // The handbook's rare long ī is = = - (ساقیِ ازل); legacy's =xx holds it.
    expect(codes("شوخئ تحریر")).toEqual(["=-x", "=xx"]);
  });
  test("دشمنئ: dush-ma-ni-ye, = - - x (handbook §3.2)", () => {
    expect(codes("دشمنئ دل")).toContain("=--x");
  });
  test("ئ, ی with a combining hamza, and ی with a zer read the same", () => {
    for (const w of ["شوخیٔ", "شوخیِ"]) expect(codes(`${w} تحریر`)).toEqual(["=-x", "=xx"]);
  });
  test("the reading is the plain word's and names the rule", () => {
    expect(word("شوخئ تحریر")?.readings).toEqual(
      word("شوخی تحریر")?.readings.map((r) => ({ ...r, rules: [...r.rules, "R-NRM-016"] })) ?? [],
    );
  });
  test("not at the line end, where there is no word to join", () => {
    expect(weights("تحریر شوخئ", 1)).toEqual([]);
  });
  test("not where ئ is a misspelt ئی: کئ, گئ, کوئ stay unknown, never an izafat", () => {
    for (const w of ["کئ", "گئ", "کوئ", "ہوئ", "نئ"]) expect(weights(`${w} دل`), w).toEqual([]);
  });
});

describe("marks and joiners typed beside the hamza", () => {
  test("R-CRW-040: a zabar typed after it still marks the article, as on the plain word", () => {
    const lattice = (text: string) =>
      engine.traceImproved(text)?.lattice.map((col) => [...new Set(col.map((e) => e.code))]);
    for (const [marked, plain] of [
      ["بادۂ\u064E الفت", "بادہ\u064E الفت"],
      ["شوخئ\u064E الفت", "شوخی\u064E الفت"],
    ] as const) {
      expect(lattice(plain)).toEqual([["=="], ["="]]);
      expect(lattice(marked)).toEqual(lattice(plain) ?? []);
    }
  });
  test("a zer typed as well, or a ZWNJ after the word, changes nothing", () => {
    for (const end of ["\u0650", "\u200C"]) {
      expect(codes(`صدمۂ${end} یک`)).toEqual(["=-x"]);
      expect(codes(`شوخئ${end} تحریر`)).toEqual(["=-x", "=xx"]);
    }
  });
  test("R-CRW-010: a two-letter word is flexible twice (مۂ نو)", () => {
    expect(codes("مۂ نو")).toEqual(["xx"]);
  });
});

describe("R-CRW-011: whole lines of Ghalib in Pritchett's metre", () => {
  // Her ghazals 1 (G1) and 208 in Wikisource's section 40 (her 176, G16).
  test.each([
    ["نقش فریادی ہے کس کی شوخئ تحریر کا", "ramal-musamman-mahzuf"],
    ["قضا نے تھا مجھے چاہا خرابِ بادۂ الفت", "mujtass-musamman-makhbun"],
  ])("%s", (line, metre) => {
    expect(fits(line)).toContain(metre);
  });
});
