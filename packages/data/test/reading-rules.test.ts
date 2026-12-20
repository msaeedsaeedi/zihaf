// SPDX-License-Identifier: GPL-2.0-only
// WP-ENG-16 (#110): the improved profile's final-vowel reading rules on the
// lexicon's own rows. The expected readings come from the decisions in
// docs/evidence/prosody-answers.md (A1, A9, A10) and the lists of handbook
// §2.1 with Thiesen §293, not from the code: R-LEX-050's closed lists,
// R-WGT-020's short final of a loanword at a cost, R-LEX-060's cost; and from
// A6, A7 and handbook §4.2 for part 2: R-WGT-030's final cluster, R-LEX-040's
// spelling variants and R-MTR-002's open final short.

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  checkCosts,
  createEngine,
  DEFAULT_CONFIG,
  FLOOR_COSTS,
  type LookupCosts,
  type LookupSwitches,
  lookupImproved,
  resolveConfig,
} from "@zihaf/engine";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { encodeLexicon, keyReadings } from "../src/lexicon/index.ts";
import { built, ROOT, rows } from "./dictionaries.ts";

const OFF: LookupSwitches = {
  derived: true,
  compound: true,
  noonVariant: true,
  model: false,
  lists: false,
  loanShort: false,
  finalCluster: false,
  spelling: false,
};
const LISTS: LookupSwitches = { ...OFF, lists: true };
const LOAN: LookupSwitches = { ...OFF, loanShort: true };
const CLUSTER: LookupSwitches = { ...OFF, finalCluster: true };
const SPELLING: LookupSwitches = { ...OFF, spelling: true };
// Distinct costs, so a test shows which one a reading pays.
const COSTS: LookupCosts = {
  ...FLOOR_COSTS.lookup,
  alifFinal: 2,
  flexUnlisted: 3,
  shortListedLong: 4,
  loanFinalShort: 5,
  longListedShort: 6,
  speltFull: 7,
  nahinOne: 8,
};
const look = (key: string, sw: LookupSwitches) =>
  lookupImproved(built, { key, joins: [] }, sw, COSTS).readings.map((r) => [r.weight, r.cost]);

describe("R-LEX-050: closed lists of monosyllables (handbook §2.1, Thiesen §293, A10)", () => {
  test("R-LEX-050 کہ and نہ are short, with the long reading at a cost", () => {
    expect(look("کہ", LISTS)).toEqual([
      ["-", 0],
      ["=", 4],
    ]);
    expect(look("نہ", LISTS)).toEqual([
      ["-", 0],
      ["=", 4],
    ]);
  });

  test("R-LEX-050 پہ is short, and long at a cost (the handbook's glossary has it flexible)", () => {
    expect(look("پہ", LISTS)).toEqual([
      ["-", 0],
      ["=", 4],
    ]);
  });

  test("R-LEX-050 بہ and چھ are always short", () => {
    for (const k of ["بہ", "چھ"]) expect(look(k, LISTS)).toEqual([["-", 0]]);
  });

  test("R-LEX-050 تا is always long", () => {
    expect(look("تا", LISTS)).toEqual([["=", 0]]);
  });

  test("R-LEX-050 گو, یا, واں and یاں are long, and short only at wgt.long_listed_short", () => {
    for (const k of ["گو", "یا", "واں", "یاں"])
      expect(look(k, LISTS)).toEqual([
        ["=", 0],
        ["-", 6],
      ]);
  });

  test("R-LEX-050 a listed flexible word stays flexible at no cost", () => {
    for (const k of ["بھی", "کی", "ہے", "میں", "ہیں", "کو", "یوں"])
      expect(look(k, LISTS)).toEqual([["x", 0]]);
  });

  test("R-LEX-050 an unlisted two-letter word is long, and short only at wgt.flex_unlisted", () => {
    for (const k of ["جا", "پا", "ما"])
      expect(look(k, LISTS)).toEqual([
        ["=", 0],
        ["-", 3],
      ]);
  });

  test("R-LEX-050 a longer word or a closed one is not touched", () => {
    for (const k of ["دل", "رہا", "دنیا", "ساقی"]) expect(look(k, LISTS)).toEqual(look(k, OFF));
  });

  test("R-LEX-050 off, the readings are the lexicon's as they are", () => {
    // Legacy's exceptions table and rows give کہ both readings free, تا
    // also flexible (Scansion.cs:682–697 and the exceptions table).
    expect(look("کہ", OFF)).toEqual([
      ["-", 0],
      ["x", 0],
    ]);
    expect(look("تا", OFF)).toEqual([
      ["=", 0],
      ["x", 0],
    ]);
    expect(look("جا", OFF)).toEqual([["x", 0]]);
  });
});

describe("R-WGT-020: a loanword's final long vowel may be short, at a cost (A1)", () => {
  test("R-WGT-020 دنیا, دریا and ساقی get the short final at wgt.loan_final_short", () => {
    expect(look("دنیا", LOAN)).toEqual([
      ["==", 0],
      ["=-", 5],
    ]);
    expect(look("دریا", LOAN)).toEqual([
      ["==", 0],
      ["=-", 5],
    ]);
    expect(look("ساقی", LOAN)).toEqual([
      ["==", 0],
      ["=-", 5],
    ]);
  });

  test("R-WGT-020 خدا (Persian in ا) and تمنا's every reading get it too", () => {
    expect(look("خدا", LOAN)).toEqual([
      ["-=", 0],
      ["--", 5],
    ]);
    expect(look("تمنا", LOAN)).toEqual([
      ["-==", 0],
      ["==", 0],
      ["-=-", 5],
      ["=-", 5],
    ]);
  });

  test("R-WGT-020 a native word, already flexible, and a consonant-final word are not touched", () => {
    for (const k of ["رہا", "دل", "دوست"]) expect(look(k, LOAN)).toEqual(look(k, OFF));
  });

  test("R-WGT-020 a word in final ں is long by the nasal, not the ban, and is not touched", () => {
    // زمیں (Persian), نشاں, گماں end `=` from the ں (R-WGT-050), whatever the language.
    for (const k of ["زمیں", "نشاں", "گماں"]) expect(look(k, LOAN)).toEqual(look(k, OFF));
  });

  test("R-WGT-020 off, legacy's ban stands", () => {
    expect(look("دنیا", OFF)).toEqual([["==", 0]]);
  });

  test("R-WGT-020 a row from legacy's exceptions table keeps its readings", () => {
    // دولہا ends `==` in the table, which is reviewed by hand.
    expect(look("دولہا", OFF)).toEqual([["==", 0]]);
    expect(look("دولہا", LOAN)).toEqual([["==", 0]]);
  });
});

describe("WP-ENG-16: the rules in a compound's parts, and the rows a reading cites", () => {
  const full = (key: string, sw: LookupSwitches) =>
    lookupImproved(built, { key, joins: [] }, sw, COSTS).readings;

  test("R-LEX-050 R-WGT-020 a compound's parts are read as the words alone", () => {
    // کہ + دنیا: کہ is never flexible, and دنیا may end short at its cost.
    const both = { ...OFF, lists: true, loanShort: true };
    expect(full("کہدنیا", both).map((r) => [r.weight, r.cost])).toEqual([
      ["-==", 1],
      ["-=-", 6],
      ["===", 5],
      ["==-", 10],
    ]);
  });

  test("R-LEX-050 a list-made reading cites every row of the word, not only the first", () => {
    const ids = (k: string) => [...new Set(built.readings(k).map((r) => r.id))].sort();
    for (const k of ["نہ", "پہ"])
      for (const r of full(k, LISTS)) expect([...r.ids].sort()).toEqual(ids(k));
  });
});

describe("R-LEX-060: the extra reading of a three-letter word in final alif costs lex.alif_final (A9)", () => {
  test("R-LEX-060 اچھا's extra reading pays the cost, its own does not", () => {
    for (const sw of [OFF, LISTS, LOAN])
      expect(look("اچھا", sw)).toEqual([
        ["=x", 0],
        ["-=", 2],
      ]);
  });

  test("R-LEX-060 an extra reading another row also gives is free", () => {
    // کیا has `-=` from legacy's exceptions table as well (rules.md R-LEX-060).
    expect(look("کیا", OFF)).toContainEqual(["-=", 0]);
  });
});

describe("R-WGT-030: two consonants after a long vowel at word end are `=-` (handbook §4.2, A9)", () => {
  const full = (key: string, sw: LookupSwitches) =>
    lookupImproved(built, { key, joins: [] }, sw, COSTS).readings;

  test("R-WGT-030 a row with a jazm in its final cluster reads =-, not =--", () => {
    for (const k of ["پوست", "کارڈ", "سوخت", "لارڈ"]) {
      expect(look(k, OFF)).toContainEqual(["=--", 0]);
      expect(look(k, CLUSTER)).toEqual([["=-", 0]]);
      expect(full(k, CLUSTER)[0]?.rules).toEqual(["R-WGT-030"]);
    }
    expect(look("دریافت", OFF)).toEqual([["==--", 0]]);
    expect(look("دریافت", CLUSTER)).toEqual([["==-", 0]]);
  });

  test("R-WGT-030 دوست, راست and گوشت have one reading, with its letters, citing both rows", () => {
    expect(look("دوست", OFF)).toEqual([
      ["=-", 0],
      ["=--", 0],
    ]);
    expect(full("دوست", CLUSTER)).toMatchObject([
      { weight: "=-", cost: 0, ids: ["e:344", "m:24109"], syllables: ["دوسْ", "ت"] },
    ]);
    for (const k of ["راست", "گوشت"]) expect(look(k, CLUSTER)).toEqual([["=-", 0]]);
  });

  test("R-WGT-030 words of the same letter shape with a vowel between the consonants stay ==", () => {
    for (const k of ["کاغذ", "عاجز", "آتش", "لوکل"]) expect(look(k, CLUSTER)).toEqual(look(k, OFF));
    expect(look("کاغذ", CLUSTER)).toEqual([["==", 0]]);
  });

  test("R-WGT-030 a cluster after a short vowel, and a single final consonant, are not touched", () => {
    for (const k of ["درد", "چاند", "ساتھ", "شکر"]) expect(look(k, CLUSTER)).toEqual(look(k, OFF));
  });

  test("R-WGT-030 a word derived from such a row keeps the cluster's short inside it", () => {
    // انداخت + ہ is an-dā-kh-ta, as the lexicon's own دوستی is do-s-ti.
    expect(look("انداختہ", CLUSTER)).toEqual(look("انداختہ", OFF));
    expect(look("انداختہ", CLUSTER).map(([w]) => w)).toEqual(["==-x"]);
  });
});

describe("R-LEX-040: full spellings read short, and نہیں as one long, at a cost (A6)", () => {
  test("R-LEX-040 ایک read as اک pays lex.spelt_full; its own reading is free", () => {
    expect(look("ایک", OFF)).toEqual([
      ["=-", 0],
      ["=", 0],
    ]);
    expect(look("ایک", SPELLING)).toEqual([
      ["=-", 0],
      ["=", 7],
    ]);
  });

  test("R-LEX-040 میرا, تیرا and their inflected forms are also read as مرا, ترا", () => {
    for (const k of ["میرا", "میری", "میرے", "تیرا", "تیری", "تیرے"]) {
      expect(look(k, OFF).map(([w]) => w)).not.toContain("-x");
      expect(look(k, SPELLING)).toEqual([...look(k, OFF), ["-x", 7]]);
    }
  });

  test("R-LEX-040 نہیں is also one long syllable, at lex.nahin_one", () => {
    expect(look("نہیں", OFF)).toEqual([["-x", 0]]);
    expect(look("نہیں", SPELLING)).toEqual([
      ["-x", 0],
      ["=", 8],
    ]);
  });

  test("R-LEX-040 وہاں, یہاں and the short spellings are not touched: no source reads them so", () => {
    for (const k of ["وہاں", "یہاں", "اک", "مرا", "تری", "کہیں"])
      expect(look(k, SPELLING)).toEqual(look(k, OFF));
  });

  test("R-LEX-040 the added reading names its rule and cites the word's rows", () => {
    const r = lookupImproved(built, { key: "میرا", joins: [] }, SPELLING, COSTS).readings.at(-1);
    expect(r?.rules).toContain("R-LEX-040");
    expect([...(r?.ids ?? [])].sort()).toEqual(["e:285", "m:55015", "m:55016"]);
    // میری has a row for each of two readings; the short one cites both.
    const two = lookupImproved(built, { key: "میری", joins: [] }, SPELLING, COSTS).readings.at(-1);
    expect([...(two?.ids ?? [])].sort()).toEqual(["e:290", "m:55064"]);
  });
});

describe("WP-ENG-16: the switches and costs are engine configuration", () => {
  const catalogue: unknown = JSON.parse(
    JSON.stringify(
      catalogueArtefact(
        readMetres(readFileSync(join(ROOT, "data", "catalogue", "metres.tsv"), "utf8")),
        readFeet(readFileSync(join(ROOT, "data", "catalogue", "feet.tsv"), "utf8")),
      ),
    ),
  );
  const engine = createEngine({ lexicon: encodeLexicon(keyReadings(rows)).bytes, catalogue });

  test("a non-boolean switch is refused", () => {
    for (const k of ["flexLists", "loanFinalShort", "finalCluster", "spellingVariants"] as const)
      expect(() => resolveConfig(DEFAULT_CONFIG, { [k]: 1 as unknown as boolean })).toThrow(
        `${k} must be true or false`,
      );
  });

  test("the new costs have a floor of 1 and are required", () => {
    expect(FLOOR_COSTS.lookup).toMatchObject({
      alifFinal: 1,
      flexUnlisted: 1,
      shortListedLong: 1,
      longListedShort: 1,
      loanFinalShort: 1,
      speltFull: 1,
      nahinOne: 1,
    });
    expect(FLOOR_COSTS.metre.finalShortOpen).toBe(1);
    const { alifFinal: _, ...missing } = FLOOR_COSTS.lookup;
    expect(() => checkCosts({ ...FLOOR_COSTS, lookup: missing })).toThrow("costs.lookup must have");
    expect(() =>
      checkCosts({ ...FLOOR_COSTS, lookup: { ...FLOOR_COSTS.lookup, loanFinalShort: 0 } }),
    ).toThrow("costs.lookup.loanFinalShort must be a whole number from 1");
  });

  test("the scan reads through the switches, and each changes the configuration hash", () => {
    const on = engine.scanLine("دنیا", { loanFinalShort: true, flexLists: true });
    const off = engine.scanLine("دنیا", { loanFinalShort: false, flexLists: false });
    expect(on.words[0]?.readings.map((r) => [r.weights, r.rules])).toEqual([
      ["==", []],
      ["=-", ["R-WGT-020"]],
    ]);
    expect(off.words[0]?.readings.map((r) => r.weights)).toEqual(["=="]);
    expect(on.versions.config).not.toBe(off.versions.config);
    const lists = engine.scanLine("کہ", { flexLists: true });
    expect(lists.words[0]?.readings.map((r) => [r.weights, r.rules])).toEqual([
      ["-", ["R-LEX-050"]],
      ["=", ["R-LEX-050"]],
    ]);
    expect(lists.versions.config).not.toBe(
      engine.scanLine("کہ", { flexLists: false }).versions.config,
    );
  });

  test("R-WGT-030 R-LEX-040 the new switches are on by default, and change the configuration hash", () => {
    const base = engine.scanLine("دوست");
    expect(base.words[0]?.readings.map((r) => r.weights)).toEqual(["=-"]);
    expect(engine.scanLine("نہیں").words[0]?.readings.map((r) => r.weights)).toEqual(["-x", "="]);
    for (const k of ["finalCluster", "spellingVariants"] as const) {
      const off = engine.scanLine("دوست نہیں", { [k]: false });
      expect(off.versions.config).not.toBe(base.versions.config);
      expect(off.words.map((w) => w.readings.length)).toEqual(
        k === "finalCluster" ? [2, 2] : [1, 1],
      );
    }
  });

  test("R-LEX-040 the writer is told the short spelling only where the best match reads it", () => {
    const notes = (line: string) =>
      engine.scanLine(line).diagnostics.filter((d) => d.code === "lex.spell_short");
    const line = "ایک کوے نے کی تقلید تدرو"; // Mir (mir:6564:184)
    expect(engine.scanLine(line).level).toBe("fits");
    expect(notes(line)).toMatchObject([
      { severity: "info", rule: "R-LEX-040", span: { start: 0, end: 3 } },
    ]);
    expect(notes(line)[0]?.message.en).toContain("اک");
    expect(notes(line.replace("ایک", "اک"))).toEqual([]);
    // ایک read in full, as it is spelt: no note.
    const full = "واعظ کو ایک جام مئے ناب لے گیا"; // mir:1084:6
    expect(engine.scanLine(full).level).toBe("fits");
    expect(notes(full)).toEqual([]);
    expect(notes("ایک")).toEqual([]);
  });

  test("R-LEX-040 at the line's end the extra short takes the ک of ایک, so there is no note", () => {
    // Mir (mir:6531:61) ends a couplet's line in ایک, spelt as it is read.
    const r = engine.scanLine("نہ ہووے گا سادات میں مرد ایک");
    expect(r.matches[0]?.metreId).toBe("mutaqarib-musamman-mahzuf");
    expect(r.diagnostics.filter((d) => d.code === "lex.spell_short")).toEqual([]);
  });

  test("R-LEX-040 نہیں as one long has no shorter spelling to advise", () => {
    const r = engine.scanLine("ان ابروؤں کے حلقہ میں وہ انکھڑیاں نہیں");
    expect(r.level).toBe("fits");
    expect(r.diagnostics.filter((d) => d.code === "lex.spell_short")).toEqual([]);
    expect(engine.scanLine(r.input, { spellingVariants: false }).level).toBe("noFit");
  });

  describe("R-MTR-002: an extra final short that is an open vowel costs more (handbook §6.1, A7)", () => {
    /** What raising licence.final_short_open by 3 adds to the line's cost. */
    const extra = (line: string): number => {
      const cost = (finalShortOpen: number): number => {
        const costs = { ...FLOOR_COSTS, metre: { ...FLOOR_COSTS.metre, finalShortOpen } };
        const m = engine
          .scanLine(line, { costs })
          .matches.find((x) => x.metreId === "ramal-musamman-mahzuf");
        if (!m) throw new Error(`${line}: not in the metre`);
        return m.cost;
      };
      return cost(4) - cost(1);
    };
    // رمل محذوف with one syllable more: the line's last word fills `-=-`.
    const ending = (last: string) => `دل دیا ہم دل دیا ہم دل دیا ہم دل ${last}`;

    test("R-MTR-002 a flexible vowel as the extra short pays licence.final_short_open", () => {
      expect(extra(ending("ہمارا"))).toBe(3);
      // یے has no written hamza (decided 20 Dec 2026).
      expect(extra(ending("کہ لائیے"))).toBe(3);
    });

    test("R-MTR-002 a one-letter syllable, or hamza and a vowel, does not", () => {
      for (const w of ["نگار", "اٹھائے", "بچاؤ", "لگائیں"]) expect(extra(ending(w))).toBe(0);
    });

    test("R-MTR-002 a vowel read short at a cost pays it too", () => {
      // یا is long, and short at wgt.long_listed_short (R-LEX-050).
      expect(extra("دل دیا ہم دل دیا ہم دل دیا ہم دل دیا یا")).toBe(3);
    });

    test("R-MTR-002 an open vowel that is not an extra short does not pay", () => {
      expect(extra("دل دیا ہم دل دیا ہم دل دیا ہم دل دیا")).toBe(0);
    });
  });
});
