// SPDX-License-Identifier: GPL-2.0-only
// R-LEX-025 (#234): the ـے and ـی forms of words in ـا and silent ـہ, from
// Platts' grammar. The weights are held against the lexicon's own rows.
import { describe, expect, test } from "bun:test";
import { createEngine } from "@zihaf/engine";
import {
  type Lexicon,
  lookupImproved,
  type LookupSwitches,
  openG2p,
  PROVISIONAL_LOOKUP_COSTS,
} from "@zihaf/engine/internal";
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
  typedMarks: true,
};
const look = (key: string, sw: Partial<LookupSwitches> = {}, lex: Lexicon = built) =>
  lookupImproved(lex, { key, joins: [] }, { ...ON, ...sw }, PROVISIONAL_LOOKUP_COSTS, model)
    .readings;
const has = (key: string): boolean => built.find(key) >= 0;
const byRule = (key: string, lex: Lexicon = built) =>
  look(key, {}, lex).filter((r) => r.rules.includes("R-LEX-025"));

describe("R-LEX-025: ـا and silent ـہ change to ـے, and ـا to ـی", () => {
  // آتی is آنا's participle, so R-LEX-026 reads it first, at the same weight.
  test("a participle with an infinitive is read from the verb (R-LEX-026)", () => {
    expect(look("آتی").map((r) => [r.weight, r.rules])).toEqual([["=x", ["R-LEX-026"]]]);
  });

  test("a noun, an adjective, an infinitive and a participle have the weights of their base", () => {
    for (const [form, base, weight] of [
      ["کرنے", "کرنا", "=x"],
      ["ہونے", "ہونا", "=x"],
      ["والے", "والا", "=x"],
      ["جیسے", "جیسا", "=x"],
      ["ناقے", "ناقہ", "=x"],
    ] as const) {
      expect([form, has(form), has(base)]).toEqual([form, false, true]);
      const got = look(form);
      expect([form, got.map((r) => r.weight)]).toEqual([form, [weight]]);
      expect(got[0]).toMatchObject({ source: "derived", cost: 1, rules: ["R-LEX-025"] });
      const ids = built.readings(base).map((r) => r.id);
      expect(got[0]?.ids.length).toBeGreaterThan(0);
      expect(got[0]?.ids.every((id) => ids.includes(id))).toBe(true);
    }
  });

  test("a word in ـا of Persian or Arabic origin only does not change (Platts §41, §45)", () => {
    // The lexicon has ملا as Arabic alone; ملے is from ملنا (R-LEX-026).
    expect([has("ملے"), has("ملا")]).toEqual([false, true]);
    expect(byRule("ملے")).toEqual([]);
  });

  test("ہ after a vowel is sounded, so it does not change", () => {
    for (const [form, base] of [
      ["جاے", "جاہ"],
      ["راے", "راہ"],
    ] as const) {
      expect(has(base)).toBe(true);
      expect(byRule(form)).toEqual([]);
    }
  });

  test("ارے is an interjection (Platts §248), not a form of ارہ", () => {
    expect([has("ارے"), has("ارہ")]).toEqual([false, true]);
    expect(byRule("ارے")).toEqual([]);
  });

  test("کیے is from کیا, did, and not from کیا, what, whose own form is کاہے", () => {
    expect(new Set(look("کیا").map((r) => r.weight.length))).toEqual(new Set([1, 2]));
    // R-LEX-026 gives `-x` too, from کرنا; from "what" it would also be `x`.
    expect(look("کیے").map((r) => r.weight)).toEqual(["-x"]);
  });

  test("a word with a row, or that the older derivation reads, keeps its reading", () => {
    for (const w of ["لکھے", "دیکھے", "رکھنے"]) {
      expect(look(w).length).toBeGreaterThan(0);
      expect(byRule(w)).toEqual([]);
    }
  });

  test("off with lookupDerived, and never a word the lexicon has no base for", () => {
    expect(look("کرنے", { derived: false }).some((r) => r.rules.includes("R-LEX-025"))).toBe(false);
    for (const w of ["ژپے", "ے", "لے"]) expect(byRule(w)).toEqual([]);
  });

  // Independent of the rule: the rows these forms have when the lexicon lists them.
  test("the weights agree with the lexicon's own rows for such forms", () => {
    const agree = (a: string, b: string): boolean =>
      a.length === b.length &&
      Array.from(a).every((c, i) => c === b[i] || c === "x" || b[i] === "x");
    const count = { ے: [0, 0], ی: [0, 0] } as Record<string, [number, number]>;
    for (const key of new Set(rows.map((r) => r.key))) {
      const end = key.at(-1) ?? "";
      const tally = count[end];
      if (tally === undefined || key.length < 3) continue;
      const own = look(key, { derived: false, compound: false, model: false });
      if (own.length === 0) continue;
      // The lexicon without this one word, so that the rule must make it.
      const lex: Lexicon = {
        keys: built.keys,
        records: built.records,
        find: (k) => (k === key ? -1 : built.find(k)),
        readings: (k) => (k === key ? [] : built.readings(k)),
        keyList: () => built.keyList(),
      };
      if (!has(`${key.slice(0, -1)}ا`) && !(end === "ے" && has(`${key.slice(0, -1)}ہ`))) continue;
      // A verb's form has its weight from R-LEX-026 first, and once only.
      const got = look(key, {}, lex).filter((r) => /R-LEX-02[56]/.test(r.rules.join()));
      if (got.length === 0) continue;
      tally[1]++;
      if (got.some((g) => own.some((o) => agree(g.weight, o.weight)))) tally[0]++;
    }
    for (const [end, floor, least] of [
      ["ے", 0.98, 300],
      ["ی", 0.93, 300],
    ] as const) {
      const [n, of] = count[end] ?? [0, 0];
      expect(of).toBeGreaterThan(least);
      expect(n / of).toBeGreaterThan(floor);
    }
  }, 60_000);
});

describe("R-LEX-025: in a scan", () => {
  const read = (f: string): string => readFileSync(join(ROOT, "data", "catalogue", f), "utf8");
  const engine = createEngine({
    lexicon: encodeLexicon(readings).bytes,
    g2p,
    catalogue: JSON.parse(
      JSON.stringify(catalogueArtefact(readMetres(read("metres.tsv")), readFeet(read("feet.tsv")))),
    ) as unknown,
  });

  test("the word is not marked as guessed", () => {
    const { words, diagnostics } = engine.scanLine("کام کرنے والے");
    expect(words.map((w) => w.confidence)).toEqual(["lexicon", "derived", "derived"]);
    expect(diagnostics.map((d) => d.code)).not.toContain("lex.guessed_word");
    expect(words[1]?.readings[0]).toMatchObject({ source: "derived", weights: "=x" });
  });

  test("the parity profile does not use it", () => {
    const [w] = engine.scanLine("کرنے", { profile: "parity" }).words;
    expect(w?.readings.map((r) => r.source)).toEqual(["g2p"]);
  });
});
