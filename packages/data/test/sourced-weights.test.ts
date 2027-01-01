// SPDX-License-Identifier: GPL-2.0-only
// R-LEX-001, rows n:97 on: words the 2015 rows weigh otherwise than published
// sources do. The weights below are the sources', copied from them and not
// from the rows; each row's note names its source.

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEngine } from "@zihaf/engine";
import {
  lookupImproved,
  lookupParity,
  type LookupSwitches,
  PROVISIONAL_LOOKUP_COSTS,
} from "@zihaf/engine/internal";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { trainG2p, trainingWords } from "../src/g2p/index.ts";
import { encodeLexicon, keyReadings } from "../src/lexicon/index.ts";
import { built, ROOT, rows } from "./dictionaries.ts";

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
  typedMarks: true,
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
  ["رمضان", "--=-"],
  ["طبعی", "=="],
  ["دھندلا", "=="],
  ["استادہ", "==="],
  ["بحر", "=-"],
  ["انہوں", "-="], // unho.n and inho.n
  ["مینہ", "=-"],
  ["روپے", "=="],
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
      ["رمضان", "==-"], // Platts p. 599, vulg. ramẓān
      ["یعنی", "=="], // yaʻnī
      ["یعنی", "=-"], // Platts p. 1250, vulg. yaʻne; Pritchett, Ghalib 139,10 and 200,2, metre G1
      ["بود", "=-"], // būd
      ["بود", "-="], // Steingass p. 206, buwad
      ["دھندلے", "=="], // of dhundlā
      ["مینہ", "="], // miṅh, meṅh
      ["مہندی", "=="], // meṅhdī
      ["روپے", "-="], // Platts p. 586, rupai, the plural of rupayā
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
      ["دھندلا", "=-="], // vazn 22, the ن not a letter of its own
      ["دھندلے", "=-="],
      ["استادہ", "=-=="], // istāda, not īstāda
      ["انہوں", "=="], // not in-hoñ
      ["مہندی", "=-="], // meṅhdī, the ن not a letter of its own
      ["مہندیوں", "=--="],
    ] as const)
      expect([key, look(key).filter((r) => agree(r.weight, wrong))]).toEqual([key, []]);
  });

  test("R-LEX-050: a one-syllable word in ہہ is long, short only at a cost (handbook §2.1)", () => {
    expect(look("بہہ").map((r) => [r.weight, r.cost])).toEqual([
      ["=", 0],
      ["-", PROVISIONAL_LOOKUP_COSTS.flexUnlisted],
    ]);
  });

  test("R-WGT-020: a final ہ that is part of an aspirate is no vowel, so مینہ is not short (#239)", () => {
    const own = look("مینہ").map((r) => [r.weight, r.cost]);
    expect(own).toEqual([
      ["=-", 0], // Rekhta, vazn 21
      ["=", 0], // Platts, miṅh
    ]);
    // A silent ہ stays flexible, in a sourced row too.
    expect(look("استادہ").map((r) => r.weight)).toContain("==x");
  });

  test("R-WGT-090: the added rows give the letters of each weight, as sounded (#239)", () => {
    for (const [key, weight, letters] of [
      ["انہوں", "-x", ["ا", "نھوں"]], // اُنھوں and اِنھوں: without the marks they differ in
      ["مہندی", "=x", ["مِہں", "دی"]],
      ["روپے", "-x", ["رُ", "پے"]], // the و only shows the vowel, Platts p. 586
    ] as const)
      expect([key, look(key).find((r) => r.weight === weight)?.syllables]).toEqual([key, letters]);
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

  test("R-WGT-050: a word in ں reads its ن word's sourced rows, a final long staying long", () => {
    expect(look("رمضاں").map((r) => r.weight)).toEqual(["==", "--="]); // Platts p. 599
    expect(look("ممنوں").map((r) => r.weight)).toEqual(["=="]); // from n:74 alone
  });

  test("R-LEX-001: ولیکن is a word of its own, not a split or a guess (#280)", () => {
    // Platts p. 1201, wa-lekin; Rekhta, valekin, vazn 122.
    expect(look("ولیکن").map((r) => [r.weight, r.cost, r.ids])).toEqual([["-==", 0, ["n:209"]]]);
  });

  test("the parity profile does not see the rows", () => {
    for (const [key, legacy] of [
      ["ذہن", "="],
      ["دانت", "=="],
      ["بلائیں", "==x"],
      ["سنور", "=="],
      ["انہوں", "=x"],
      ["مہندی", "=-x"],
      ["روپے", "=x"],
    ] as const)
      expect([key, lookupParity(built, key).readings.map((r) => r.code)]).toEqual([key, [legacy]]);
  });

  test("every row added cites a source with a place in it", () => {
    const added = rows.filter((r) => r.id.startsWith("n:") && Number(r.id.slice(2)) >= 97);
    // 43 rows from #240, five plurals from #242, nine rows from #246, six from #245, two from #285,
    // eight from #268, one from #290, 39 from #280, nine from #305, 23 from #239,
    // one from #333.
    expect(added.length).toBe(146);
    for (const r of added)
      expect([
        r.key,
        /(?:handbook (?:§|glossary)|(?:Platts|Steingass) p\. \d|Rekhta Dictionary, |Urdu Lughat \(Urdu Dictionary Board\), )/.test(
          r.note,
        ),
      ]).toEqual([r.key, true]);
  });
});

describe("R-LEX-001: lines that need the sourced weights (#268)", () => {
  const read = (f: string): string => readFileSync(join(ROOT, "data", "catalogue", f), "utf8");
  const readings = keyReadings(rows);
  const engine = createEngine({
    lexicon: encodeLexicon(readings).bytes,
    g2p: trainG2p(trainingWords(readings)).bytes,
    catalogue: JSON.parse(
      JSON.stringify(catalogueArtefact(readMetres(read("metres.tsv")), readFeet(read("feet.tsv")))),
    ) as unknown,
  });
  // Iqbal, Jawab-e-Shikwa. No cited label: the metre is the one the engine finds
  // for the poem's other misras. The words' weights are the sources', above.
  test.each([
    ["طبع آزاد پہ قید رمضاں بھاری ہے", "ramal-musamman-makhbun-mahzuf-maqtu"],
    ["برق طبعی نہ رہی شعلہ مقالی نہ رہی", "ramal-musamman-salim-makhbun-mahzuf"],
    ["یعنی وہ صاحب اوصاف حجازی نہ رہے", "ramal-musamman-salim-makhbun-mahzuf"],
    ["مردم چشم زمیں یعنی وہ کالی دنیا", "ramal-musamman-makhbun-mahzuf-maqtu"],
    ["عصر نو رات ہے دھندلا سا ستارا تو ہے", "ramal-musamman-makhbun-mahzuf-maqtu"],
    ["خیمہ افلاک کا استادہ اسی نام سے ہے", "ramal-musamman-salim-makhbun-mahzuf"],
    ["عاقبت سوز بود سایۂ اندیشۂ تو", "ramal-musamman-salim-makhbun-mahzuf"],
    // Pritchett: ghazals 139 and 200 are in G1.
    ["یعنی تجھ سے تھی اسے نا سازگاری ہائے ہائے", "ramal-musamman-mahzuf"],
    ["یعنی اس بیمار کو نظارے سے پرہیز ہے", "ramal-musamman-mahzuf"],
    // Bahr-ul-Fasahat p. 278, the printed split (bf:35a).
    ["عید رمضاں ہے واہ کیا روز سعید", "rubai-hazaj-musamman-akhrab-maqbuz-makfuf-majbub"],
  ])("%s fits %s", (line, metre) => {
    expect(engine.scanLine(line).matches.map((m) => m.metreId)).toContain(metre);
  });
});
