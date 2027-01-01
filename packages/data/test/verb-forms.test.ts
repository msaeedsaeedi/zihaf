// SPDX-License-Identifier: GPL-2.0-only
// R-LEX-026 (#235): verb forms from the root of an infinitive the lexicon has,
// after Platts' grammar. The weights are held against the lexicon's own rows.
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

  // Platts prints both farmā'iye and farmāye, one short less.
  test("a polite form after a vowel may drop the ending's i (Platts §178, Rem. b)", () => {
    for (const [form, want] of [
      ["جائیے", ["=-x", "=x"]],
      ["لائیے", ["=-x", "=x"]],
      ["فرمایئے", ["==-x", "==x"]],
      ["جائیو", ["=-x", "=x"]],
      ["کھایئو", ["=-x", "=x"]],
      ["جایو", ["=-x", "=x"]],
    ] as const) {
      expect([form, has(form)]).toEqual([form, false]);
      expect([form, weights(form)]).toEqual([form, [...want]]);
    }
    expect(weights("بتائیے")).toContain("-=x");
    // The other endings after a vowel have one weight.
    for (const form of ["لاؤ", "لائیں", "جاوے"])
      expect([form, weights(form)]).toEqual([form, ["=x"]]);
  });

  // #245: the infinitives' rows come from the sources in sourced-weights.test.ts.
  test("the forms of the infinitives weighed again from published sources (#245)", () => {
    for (const [form, want] of [
      ["جھڑکتا", ["-=x"]], // jhiṛaknā
      ["جھڑکتے", ["-=x"]],
      ["بندھیں", ["-x"]], // ba;Ndhnaa
      ["بندھتی", ["=x"]],
      ["بندھتا", ["=x"]],
      ["بندھ", ["="]],
      ["بندھو", ["-x"]],
      ["بندھیے", ["--x", "=x"]],
      ["بناویں", ["-=x"]], // right before #245 too
      ["چھوؤں", ["=x"]], // no source for a short weight
    ] as const)
      expect([form, look(form).map((r) => r.weight)]).toEqual([form, [...want]]);
    // The older weight stays beside the new one: a source prints it too, or none denies it.
    expect(weights("منگواؤ").sort()).toEqual(["=-=x", "==x"]);
    expect(weights("پہنچائیں").sort()).toEqual(["--=x", "-==x", "==x"]);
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

  test("a word with a row keeps its reading", () => {
    for (const w of ["نکلے", "کیجیے", "دیکھے", "گئے"]) {
      expect(look(w).length).toBeGreaterThan(0);
      expect([w, byRule(w)]).toEqual([w, []]);
    }
  });

  // The 2015 derivation matches endings by spelling: it cut پہچانے as پہچا + نے,
  // kept گزر's second vowel as a noun's and took الجھتا's ال for the article.
  test("R-LEX-001: a row spelt like a verb form does not hide it, and stays first", () => {
    // The rows are mallo and mullo, chillon, sambhala; the forms are Platts' (§165, §174, §183).
    for (const [form, own, verb] of [
      ["ملو", "=x", "-x"],
      ["چلوں", "=x", "-x"],
      ["بچوں", "=x", "-x"],
    ] as const) {
      expect(has(form)).toBe(true);
      const rs = look(form);
      expect([form, rs.map((r) => r.weight)]).toEqual([form, [own, verb]]);
      expect(rs[0]?.rules).not.toContain("R-LEX-026");
      expect([rs[0]?.cost, rs[1]?.cost]).toEqual([0, PROVISIONAL_LOOKUP_COSTS.derived]);
      expect(rs[1]?.rules).toContain("R-LEX-026");
      expect(look(form, { derived: false }).map((r) => r.weight)).toEqual([own]);
    }
  });

  test("R-LEX-001: a row whose end is fixed does not hide a form whose end is flexible (#343)", () => {
    // The rows: kurtā, a shirt; āyā, whether; binā, foundation. The forms are of کرنا, آنا and بننا.
    for (const [form, own, verb] of [
      ["کرتا", ["=="], "=x"],
      ["آیا", ["=="], "=x"],
      ["بنا", ["-=", "-=-"], "-x"],
    ] as const) {
      const rs = look(form);
      expect([form, rs.map((r) => r.weight)]).toEqual([form, [...own, verb]]);
      expect(rs[0]?.cost).toBe(0);
      expect(rs.at(-1)).toMatchObject({
        source: "derived",
        cost: PROVISIONAL_LOOKUP_COSTS.derived,
        rules: ["R-LEX-026"],
      });
      expect(look(form, { derived: false }).map((r) => r.weight)).toEqual([...own]);
    }
  });

  test("R-LEX-001: a form whose every weight the rows have is not read twice, nor is a bare root", () => {
    for (const w of ["کریں", "مرنا"]) expect([w, has(w), byRule(w)]).toEqual([w, true, []]);
    // One row may have the long end and another the short: لو is `=` and `-`, and the form `x`.
    expect(weights("لو", without("لو"))).toEqual(["x"]);
    expect(look("لو").map((r) => r.weight)).toEqual(["=", "-"]);
    expect(weights("جاتا", without("جاتا"))).toEqual(["=x"]);
    expect(look("جاتا").map((r) => r.weight)).toEqual(["=x"]);
    // کہ, that, is the root of کہنا too; بن is of بننا.
    for (const w of ["کہ", "بن", "مل", "چل"]) {
      expect(has(w) && has(`${w}نا`)).toBe(true);
      expect([w, byRule(w)]).toEqual([w, []]);
    }
  });

  test("a verb form is read from its verb, not by the suffix derivation (R-LEX-020)", () => {
    for (const [form, want] of [
      ["پہچانے", ["==x"]],
      ["پہچانی", ["==x"]],
      ["گزریں", ["=x"]],
      ["نکلیں", ["=x"]],
    ] as const) {
      expect([form, has(form)]).toEqual([form, false]);
      // All readings, not only the rule's: the derivation's are dropped.
      expect([form, look(form).map((r) => r.weight)]).toEqual([form, [...want]]);
    }
  });

  test("the imperfect participle keeps the root's weight (Platts §163)", () => {
    for (const [form, want] of [
      ["الجھتا", ["-=x"]],
      ["الجھتی", ["-=x"]],
      ["گزرتیں", ["-=x"]],
      ["ٹکرتا", ["-=x"]],
      ["پہچانتا", ["==-x"]],
      ["کھاتا", ["=x"]],
      ["جاتیں", ["=x"]],
    ] as const) {
      const lex = without(form);
      expect([form, look(form, {}, lex).map((r) => r.weight)]).toEqual([form, [...want]]);
      expect([form, weights(form, lex)]).toEqual([form, [...want]]);
    }
  });

  // کھینچ is `=-` and سنبھل `-=` by their rows; their infinitives' rows count the ن.
  test("a root with a row of its own gives the weight, not its infinitive's row", () => {
    for (const form of ["کھینچا", "سنبھلا"]) {
      expect([form, has(form)]).toEqual([form, false]);
      expect([form, look(form).map((r) => r.weight)]).toEqual([form, ["=x"]]);
      const [r] = byRule(form);
      const ids = built.readings(`${form.slice(0, -1)}نا`).map((x) => x.id);
      expect(r?.ids.some((id) => ids.includes(id))).toBe(true);
    }
  });

  test("a noun with no infinitive stays with R-LEX-020, and مکھی keeps R-LEX-025's reading", () => {
    expect(has("کتابنا")).toBe(false);
    const noun = look("کتابوں", {}, without("کتابوں"));
    expect(noun.length).toBeGreaterThan(0);
    expect(noun.every((r) => r.rules.includes("R-LEX-020"))).toBe(true);
    expect(
      look("مکھی")
        .filter((r) => r.rules.includes("R-LEX-025"))
        .map((r) => r.weight),
    ).toEqual(["=x"]);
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
    // The figures rules.md gives for R-LEX-026.
    expect(all).toEqual([2251, 2474]);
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

  test("lines with a participle or a verb form in یں fit", () => {
    for (const line of [
      "کیا کیا الجھتا ہے تری زلفوں کے تار سے",
      "بہت نکلیں گے روز حشر تیرے جور کے خواہاں",
    ])
      expect([line, engine.scanLine(line).level]).toEqual([line, "fits"]);
  });

  // Pritchett: ghazal 46 is in G14, `=-== =-== =-=`.
  test("Ghalib's line with پہنچائیں fits the metre Pritchett gives it (#245)", () => {
    const r = engine.scanLine("یا رب اپنے خط کو ہم پہنچائیں کیا");
    expect(r.level).toBe("fits");
    expect(r.matches.map((m) => m.metreId)).toContain("ramal-musaddas-mahzuf");
  });

  test("the parity profile keeps the 2015 reading of پہچانے", () => {
    const [w] = engine.scanLine("پہچانے", { profile: "parity" }).words;
    expect(w?.readings.map((r) => r.weights)).toEqual(["--=x"]);
  });

  test("R-LEX-001: Ameer Minai's misra with ملو has the metre of its rubai (bf:32c)", () => {
    const line = "ہم سے نہ ملو تو خاک سمجھیں تم کو";
    const top = (l: string) => engine.scanLine(l).matches[0]?.metreId;
    expect(top(line)).toBe("rubai-hazaj-musamman-akhrab-maqbuz-abtar");
    expect(engine.scanLine(line, { lookupDerived: false }).matches).toEqual([]);
  });

  test("the parity profile does not use it", () => {
    const [w] = engine.scanLine("ملے", { profile: "parity" }).words;
    expect(w?.readings.map((r) => r.source)).toEqual(["g2p"]);
  });
});
