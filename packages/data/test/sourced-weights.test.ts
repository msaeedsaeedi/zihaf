// SPDX-License-Identifier: GPL-2.0-only
// R-LEX-001, rows n:97 on: words the 2015 rows weigh otherwise than published
// sources do. The weights below are the sources', copied from them and not
// from the rows; each row's note names its source.

import { describe, expect, test } from "bun:test";
import {
  lookupImproved,
  lookupParity,
  type LookupSwitches,
  PROVISIONAL_LOOKUP_COSTS,
} from "@zihaf/engine";
import { built, rows } from "./dictionaries.ts";

const ON: LookupSwitches = {
  derived: true,
  compound: true,
  noonVariant: true,
  model: false,
  lists: true,
  loanShort: false,
  finalCluster: true,
  spelling: true,
  hehAspirate: true,
};
const look = (key: string) =>
  lookupImproved(built, { key, joins: [] }, ON, PROVISIONAL_LOOKUP_COSTS).readings;

/** x is either: `=x` and `==` agree, `=x` and `=-` too. */
const agree = (a: string, b: string): boolean =>
  a.length === b.length && Array.from(a).every((c, i) => c === b[i] || c === "x" || b[i] === "x");

/** Pritchett and Khaliq, handbook: the weight as it is printed. */
const HANDBOOK = [
  ["آئینے", "=xx"], // §2.2 aa))iinah
  ["آنسوؤں", "=xx"], // §2.2 aaNsuuoN
  ["نظارے", "-=x"], // glossary nazaarah
  ["دوپٹا", "-=x"], // glossary dupaTTah
  ["شبہ", "=-"], // glossary shubhah
  ["تأسف", "-=="], // glossary ta'assuf
  ["تأمل", "-=="], // glossary ta'ammul
  ["پرافشاں", "-=="], // §3.1, par and afshaaN grafted
  ["پہنچا", "=x"], // glossary pahuNchaa
  ["پہنچنا", "-=x"], // glossary pahuNchnaa
] as const;

/** Rekhta Dictionary: the vazn printed for the word itself. */
const REKHTA = [
  ["کجی", "-="],
  ["دوتا", "-="],
  ["ذہن", "=-"],
  ["دانت", "=-"],
  ["رائیگاں", "=-="],
  ["گلیاں", "--="],
  ["لونڈی", "=="],
  ["گھونگھٹ", "=="],
  ["ہندوستان", "===-"],
  ["بہہ", "="],
  ["بسمل", "=="],
  ["پرافشاں", "==="],
  ["جھڑکنا", "-=="],
  ["بندھنا", "=="],
  ["پہنچانا", "--=="],
  ["منگوانا", "=-=="],
] as const;

/** Every way to read a printed weight, `=x` being `==` and `=-`. */
const ways = (w: string): string[] =>
  Array.from(w).reduce<string[]>(
    (out, c) => out.flatMap((o) => (c === "x" ? [`${o}=`, `${o}-`] : [o + c])),
    [""],
  );

describe("R-LEX-001: words weighed from published sources", () => {
  for (const [source, table] of [
    ["the handbook", HANDBOOK],
    ["Rekhta Dictionary", REKHTA],
  ] as const)
    test(`the weights ${source} prints are read, at no cost`, () => {
      for (const [key, weight] of table) {
        const free = look(key).filter((r) => r.cost === 0);
        const missing = ways(weight).filter((w) => !free.some((r) => agree(r.weight, w)));
        expect([key, missing]).toEqual([key, []]);
      }
    });

  test("a form has the weight its dictionary word leaves it", () => {
    for (const [key, weight] of [
      ["بلائیں", "-=="], // bulānā
      ["بلاتے", "-=="],
      ["کٹی", "-="], // kaṭnā, kaṭā
      ["گنے", "-="], // ginnā, ginā
      ["پچھتاؤ", "==="], // pachhtānā
      ["غریبوں", "-=="], // g̱arīb
      ["اکڑ", "-="], // akaṛnā
      ["اکھڑ", "-="], // ukhaṛnā
      ["بچھڑ", "-="], // bichhaṛnā
      ["دکانیں", "-=="], // dukān
      ["کھٹکے", "=="], // khaṭkā
      ["سنور", "-="], // saṅvarnā
      ["اندھیرے", "-=="], // aṅdherā
      ["بندھی", "-="], // baṅdhnā
      ["رنگا", "-="], // raṅgnā
      ["جھنجھلا", "=="], // jhuṅjhlānā
      ["لنگڑے", "=="], // laṅgṛā
      ["خونخوار", "==-"], // ḵẖwār =-
      ["پیوند", "==-"], // paiwand
      ["تربیت", "=-="], // tarbiyat
      ["دیوالی", "-=="], // diwālī
      ["بتنگ", "-=-"], // ba-tang
      ["پہنچی", "=="], // handbook glossary pahuNchaa =x
      ["پہنچانا", "==="], // the same; Pritchett, Ghalib 46,4, metre G14
      ["منگوانا", "==="], // maṅgwānā
      ["نیستان", "-==-"], // handbook nayastaaN -==, and the short of a final ن for ں (R-WGT-050)
    ] as const)
      expect([key, look(key).some((r) => agree(r.weight, weight))]).toEqual([key, true]);
  });

  test("a word that only derived from a look-alike no longer does", () => {
    // بِلّا gave بلائیں ==x, دو gave دوتا =x, پچھَتّا gave پچھتاؤ -=x.
    for (const [key, wrong] of [
      ["بلائیں", "==="],
      ["بلاتے", "==="],
      ["دوتا", "=="],
      ["پچھتاؤ", "-=="],
      ["بندھی", "=="],
      ["بچھڑ", "=="],
      ["جھڑکنا", "=-="], // jhiṛaknā, not jhiṛk-nā
      ["بندھنا", "=-="],
      ["بندھنا", "-=="],
    ] as const)
      expect([key, look(key).filter((r) => agree(r.weight, wrong))]).toEqual([key, []]);
  });

  test("R-LEX-050: a one-syllable word in ہہ is long, short only at a cost (handbook §2.1)", () => {
    expect(look("بہہ").map((r) => [r.weight, r.cost])).toEqual([
      ["=", 0],
      ["-", PROVISIONAL_LOOKUP_COSTS.flexUnlisted],
    ]);
  });

  test("another word with the same letters keeps its own reading", () => {
    for (const [key, weight] of [
      ["کٹی", "=="], // کُٹّی
      ["گنے", "=="], // گَنّے
      ["اکھڑ", "=="], // اَکھَّڑ
      ["نظارے", "==="], // naz̤z̤āra, the handbook's second form
      ["دکانیں", "==="], // dukkān
      ["پہنچی", "-=="], // pahuṅćī, a bracelet (Platts p. 290)
    ] as const)
      expect([key, look(key).some((r) => agree(r.weight, weight))]).toEqual([key, true]);
  });

  test("the parity profile does not see the rows", () => {
    for (const [key, legacy] of [
      ["ذہن", "="],
      ["دانت", "=="],
      ["بلائیں", "==x"],
      ["سنور", "=="],
    ] as const)
      expect([key, lookupParity(built, key).readings.map((r) => r.code)]).toEqual([key, [legacy]]);
  });

  test("every row added cites a source with a place in it", () => {
    const added = rows.filter((r) => r.id.startsWith("n:") && Number(r.id.slice(2)) >= 97);
    // 43 rows from #240, five plurals from #242, nine rows from #246, six from #245, two from #285.
    expect(added.length).toBe(65);
    for (const r of added)
      expect([
        r.key,
        /(?:handbook (?:§|glossary)|Platts p\. \d|Rekhta Dictionary, )/.test(r.note),
      ]).toEqual([r.key, true]);
  });
});
