// SPDX-License-Identifier: GPL-2.0-only
// R-LEX-026 (#235): verb forms from the root of an infinitive the lexicon has,
// after Platts' grammar. The weights are held against the lexicon's own rows.
import { describe, expect, test } from "bun:test";
import {
  createEngine,
  type Lexicon,
  lookupImproved,
  type LookupSwitches,
  openG2p,
  PROVISIONAL_LOOKUP_COSTS,
} from "@zihaf/engine";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { trainG2p, trainingWords } from "../src/g2p/index.ts";
import { encodeLexicon, keyReadings } from "../src/lexicon/index.ts";
import { built, ROOT, rows } from "./dictionaries.ts";

const readings = keyReadings(rows);
const g2p = trainG2p(trainingWords(readings)).bytes;
const model = openG2p(g2p);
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
};
const look = (key: string, sw: Partial<LookupSwitches> = {}, lex: Lexicon = built) =>
  lookupImproved(lex, { key, joins: [] }, { ...ON, ...sw }, PROVISIONAL_LOOKUP_COSTS, model)
    .readings;
const has = (key: string): boolean => built.find(key) >= 0;
const byRule = (key: string, lex: Lexicon = built) =>
  look(key, {}, lex).filter((r) => r.rules.includes("R-LEX-026"));
const weights = (key: string, lex: Lexicon = built): string[] =>
  byRule(key, lex).map((r) => r.weight);
/** The lexicon without some words, so that the rule must make them. */
const without = (...gone: readonly string[]): Lexicon => ({
  keys: built.keys,
  records: built.records,
  find: (k) => (gone.includes(k) ? -1 : built.find(k)),
  readings: (k) => (gone.includes(k) ? [] : built.readings(k)),
  keyList: () => built.keyList(),
});

describe("R-LEX-026: verb forms from the infinitive", () => {
  test("each ending joins the last consonant of the root (Platts §165, §174, §176, §183)", () => {
    for (const [form, infinitive, want] of [
      ["ملے", "ملنا", ["-x"]],
      ["لگے", "لگنا", ["-x"]],
      ["مچی", "مچنا", ["-x"]],
      ["توڑا", "توڑنا", ["=x"]],
      ["گزرا", "گزرنا", ["=x"]],
      ["بولو", "بولنا", ["=x"]],
      ["رہوں", "رہنا", ["-x"]],
      ["اڑیں", "اڑنا", ["-x"]],
      ["بیٹھ", "بیٹھنا", ["=-"]],
      ["اڑ", "اڑنا", ["="]],
    ] as const) {
      expect([form, has(form), has(infinitive)]).toEqual([form, false, true]);
      expect([form, weights(form)]).toEqual([form, [...want]]);
      const [r] = byRule(form);
      expect(r).toMatchObject({ source: "derived", cost: 1, rules: ["R-LEX-026"] });
      const ids = built.readings(infinitive).map((x) => x.id);
      expect(r?.ids.length).toBeGreaterThan(0);
      expect(r?.ids.every((id) => ids.includes(id))).toBe(true);
    }
  });

  test("a root in a vowel keeps its weight before the ending (Platts §165, §184)", () => {
    for (const [form, want] of [
      ["جاوے", ["=x"]],
      ["ہووے", ["=x"]],
      ["ہوویں", ["=x"]],
      ["آویں", ["=x"]],
      ["جاؤ", ["=x"]],
      ["روئے", ["=x"]],
      ["پائی", ["=x"]],
      ["جائیے", ["=-x"]],
    ] as const) {
      expect([form, has(form)]).toEqual([form, false]);
      expect([form, weights(form)]).toEqual([form, [...want]]);
    }
  });

  test("the polite forms have a full and a short weight, in each spelling (Platts §176, §178)", () => {
    for (const [form, want] of [
      ["کہئے", ["--x", "=x"]],
      ["رہیے", ["--x", "=x"]],
      ["کہیو", ["--x", "=x"]],
      ["چاہیے", ["=-x"]],
      ["چاہیئے", ["=-x"]],
      ["دیکھیے", ["=-x"]],
    ] as const) {
      expect([form, has(form)]).toEqual([form, false]);
      expect([form, weights(form)]).toEqual([form, [...want]]);
    }
  });

  test("the polite form ملیے comes before the reading from ملیا", () => {
    const got = look("ملیے");
    expect(got.slice(0, 2).map((r) => r.weight)).toEqual(["--x", "=x"]);
    expect(got.slice(2).every((r) => r.rules.includes("R-LEX-025"))).toBe(true);
  });

  test("the irregular verbs have their own forms (Platts §166, §175, §177, §178, §184)", () => {
    for (const [forms, want] of [
      ["کئے دئے سیے جئے گئیں ہوے", ["-x"]],
      ["لی کیں دوں", ["x"]],
      ["دیجئے لیجئے لیجیے ہوجیے", ["=-x", "=x"]],
      ["کیجے دیجے لیجے دیوے", ["=x"]],
    ] as const)
      for (const form of forms.split(" ")) {
        expect([form, has(form)]).toEqual([form, false]);
        expect([form, weights(form)]).toEqual([form, [...want]]);
        expect(byRule(form).every((r) => r.ids.length > 0)).toBe(true);
      }
  });

  test("ارے, a one-letter root, a noun in نا and a word with no infinitive are left alone", () => {
    expect([has("ارے"), has("ارنا")]).toEqual([false, true]);
    expect(byRule("ارے")).toEqual([]);
    // ثنا, praise, is Arabic; ث is no root.
    expect(has("ثنا")).toBe(true);
    for (const w of ["ثے", "ژپے", "ژپیے", "ے", "و"]) expect([w, byRule(w)]).toEqual([w, []]);
    expect(byRule("ملے", without("ملنا"))).toEqual([]);
    expect(byRule("کئے", without("کرنا"))).toEqual([]);
  });

  test("a word with a row, or that the 2015 derivation reads, keeps its reading", () => {
    for (const w of ["نکلے", "کیجیے", "دیکھے", "گئے"]) {
      expect(look(w).length).toBeGreaterThan(0);
      expect([w, byRule(w)]).toEqual([w, []]);
    }
  });

  test("off with lookupDerived", () => {
    for (const w of ["ملے", "کئے"])
      expect(look(w, { derived: false }).some((r) => r.rules.includes("R-LEX-026"))).toBe(false);
  });

  // Independent of the rule: the rows these forms have when the lexicon lists them.
  test("the weights agree with the lexicon's own rows for such forms", () => {
    const agree = (a: string, b: string): boolean =>
      a.length === b.length &&
      Array.from(a).every((c, i) => c === b[i] || c === "x" || b[i] === "x");
    const ENDS = /(?:یئے|ئیے|یے|ئے|یو|وے|ئیں|یں|ؤں|وں|یا|ئی|ؤ|و|ے|ی|ا)$/u;
    const tally = new Map<string, [number, number]>();
    for (const key of new Set(rows.map((r) => r.key))) {
      const own = look(key, { derived: false, compound: false, model: false });
      const got = own.length === 0 ? [] : byRule(key, without(key));
      if (got.length === 0) continue;
      const end = ENDS.exec(key)?.[0] ?? "root";
      const t = tally.get(end) ?? [0, 0];
      tally.set(end, t);
      t[1]++;
      if (got.some((g) => own.some((o) => agree(g.weight, o.weight)))) t[0]++;
    }
    const all = [...tally.values()].reduce((s, [n, of]) => [s[0] + n, s[1] + of] as const, [
      0, 0,
    ] as readonly [number, number]);
    expect(all[1]).toBeGreaterThan(1000);
    expect(all[0] / all[1]).toBeGreaterThan(0.88);
  }, 60_000);
});

describe("R-LEX-026: in a scan", () => {
  const read = (f: string): string => readFileSync(join(ROOT, "data", "catalogue", f), "utf8");
  const engine = createEngine({
    lexicon: encodeLexicon(readings).bytes,
    g2p,
    catalogue: JSON.parse(
      JSON.stringify(catalogueArtefact(readMetres(read("metres.tsv")), readFeet(read("feet.tsv")))),
    ) as unknown,
  });

  test("Ghalib's line with چاہیے fits its metre with no guess", () => {
    const r = engine.scanLine("آہ کو چاہیے اک عمر اثر ہونے تک");
    expect(r.level).toBe("fits");
    expect(r.words.map((w) => w.confidence)).not.toContain("model");
    expect(r.words[2]?.readings[0]).toMatchObject({ source: "derived", weights: "=-x" });
  });

  test("the parity profile does not use it", () => {
    const [w] = engine.scanLine("ملے", { profile: "parity" }).words;
    expect(w?.readings.map((r) => r.source)).toEqual(["g2p"]);
  });
});
