// SPDX-License-Identifier: GPL-2.0-only
// ADR-049, R-LEX-001: a 2015 row that a published source contradicts is
// listed in data/lexicon/superseded.tsv. The parity profile reads it as the
// 2015 engine did; the improved profile leaves it out. The parity side is
// checked against the build without the table, which is the reference: the
// oracle comparison of every key (lexicon-build.test.ts) stays as it was.

import { describe, expect, test } from "bun:test";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import {
  improvedLexicon,
  lookupImproved,
  lookupParity,
  type LookupSwitches,
  openLexicon,
  PROVISIONAL_LOOKUP_COSTS,
} from "@zihaf/engine/internal";
import type { LexRow } from "../src/lexicon/model.ts";
import {
  type BuiltReading,
  encodeLexicon,
  keyReadings,
  type LexFile,
  lintLexicon,
  parseSuperseded,
} from "../src/lexicon/index.ts";
import { built, ROOT, rows } from "./dictionaries.ts";

const row = (id: string, key: string, more: Partial<LexRow> = {}): LexRow => ({
  id,
  key,
  sense: 0,
  muarrab: "",
  syllables: "",
  language: "persian",
  kind: id.startsWith("p:") ? "plural" : "base",
  parent: "",
  codes: "",
  note: "",
  ...more,
});

/** What the parity profile reads of a key: the readings legacy sees, in order. */
const parityView = (rs: readonly BuiltReading[] | undefined): string[] =>
  (rs ?? []).filter((r) => !r.shadowed).map((r) => `${r.id || r.source} ${r.weight}`);

describe("ADR-049: the table of superseded rows", () => {
  const HEADER = "id\tby\tsource";

  test("rows are read in order, with an empty `by` for a row that has no right form", () => {
    expect(
      parseSuperseded(`${HEADER}\nm:9\tn:2\tPlatts p. 1\nm:8\t\tPlatts p. 2\n`, "t.tsv"),
    ).toEqual([
      { id: "m:9", by: "n:2", source: "Platts p. 1", line: 2 },
      { id: "m:8", by: "", source: "Platts p. 2", line: 3 },
    ]);
  });

  test("a wrong header or a row with another number of cells is refused", () => {
    expect(() => parseSuperseded("id\tby\n", "t.tsv")).toThrow("header");
    expect(() => parseSuperseded(`${HEADER}\nm:9\tn:2\n`, "t.tsv")).toThrow("t.tsv:2");
    expect(() => parseSuperseded(`${HEADER}\nm:9\tn:2\tx\ty\n`, "t.tsv")).toThrow("t.tsv:2");
  });
});

describe("R-LEX-001, ADR-049: a superseded row in the build", () => {
  // دانت's 2015 split has no jazm on its ن, so R-WGT-050 leaves it to the table.
  const plain = [
    row("m:9", "دانت", { syllables: "دانت" }),
    row("n:2", "دانت", { sense: 1, syllables: "دانْت" }),
  ];
  const marked = plain.map((r) => (r.id === "m:9" ? { ...r, parityOnly: true } : r));

  test("the parity profile reads the key exactly as without the table", () => {
    const a = keyReadings(plain);
    const b = keyReadings(marked);
    expect([...b.keys()]).toEqual([...a.keys()]);
    for (const k of a.keys()) expect(parityView(b.get(k))).toEqual(parityView(a.get(k)));
    expect(parityView(b.get("دانت"))).toEqual(["m:9 =="]);
  });

  test("only the listed row is marked parity-only", () => {
    const rs = keyReadings(marked).get("دانت") ?? [];
    expect(rs.map((r) => `${r.id} ${r.parityOnly}`)).toEqual(["m:9 true", "n:2 false"]);
    expect(
      keyReadings(plain)
        .get("دانت")
        ?.some((r) => r.parityOnly),
    ).toBe(false);
  });

  test("a ں variant made from a superseded reading is parity-only too", () => {
    const k = keyReadings([{ ...row("m:1", "زمین", { syllables: "زَ+مِین" }), parityOnly: true }]);
    expect(k.get("زمیں")?.map((r) => r.parityOnly)).toEqual([true]);
  });

  test("the R-LEX-060 reading made from a superseded first reading is parity-only too", () => {
    // ملا weighs == by its row, and R-LEX-060 adds -= (Scansion.cs:1846–1870).
    const read = (marked: boolean) =>
      keyReadings([{ ...row("m:1", "ملا", { syllables: "مُلّا" }), parityOnly: marked }])
        .get("ملا")
        ?.map((r) => `${r.source} ${r.weight} ${r.parityOnly}`);
    expect(read(false)).toEqual(["base == false", "alif-final -= false"]);
    expect(read(true)).toEqual(["base == true", "alif-final -= true"]);
  });

  test("R-WGT-050: the ں variant of a superseded ن row comes from the row that replaces it", () => {
    const k = keyReadings([
      { ...row("m:1", "زمین", { syllables: "زَ+مِین" }), parityOnly: true },
      row("n:1", "زمین", { sense: 1, syllables: "زَ+مِین" }),
    ]);
    expect(k.get("زمیں")?.map((r) => `${r.id} ${r.weight} ${r.parityOnly}`)).toEqual([
      "m:1 -= true",
      "n:1 -= false",
    ]);
    // Without the table the two stand side by side (#268).
    const plain = keyReadings([
      row("m:1", "زمین", { syllables: "زَ+مِین" }),
      row("n:1", "زمین", { sense: 1, syllables: "زَ+مِین" }),
    ]);
    expect(plain.get("زمیں")?.map((r) => r.id)).toEqual(["m:1", "n:1"]);
  });

  test("R-LEX-060: the extra reading is made again from the first reading the improved profile keeps", () => {
    const k = keyReadings([
      { ...row("m:1", "ملا", { syllables: "مُلّا" }), parityOnly: true },
      row("m:2", "ملا", { sense: 1, syllables: "مُلّا" }),
    ]);
    const rs = k.get("ملا") ?? [];
    expect(parityView(rs)).toEqual(["m:1 ==", "m:2 ==", "alif-final -="]);
    const improved = openLexicon(encodeLexicon(k).bytes);
    expect(
      improvedLexicon(improved)
        .readings("ملا")
        .map((r) => `${r.id || r.source} ${r.weight}`),
    ).toEqual(["m:2 ==", "alif-final -="]);
  });

  test("the artefact keeps the mark on its record, and the improved view drops it", () => {
    const lex = openLexicon(encodeLexicon(keyReadings(marked)).bytes);
    expect(lex.readings("دانت").map((r) => `${r.id} ${r.parityOnly}`)).toEqual([
      "m:9 true",
      "n:2 false",
    ]);
    const view = improvedLexicon(lex);
    expect(view.readings("دانت").map((r) => r.id)).toEqual(["n:2"]);
    expect(improvedLexicon(view)).toBe(view);
    expect(improvedLexicon(lex)).toBe(view);
  });

  test("a word whose only rows are superseded is not found by the improved profile", () => {
    const lex = openLexicon(
      encodeLexicon(
        keyReadings([{ ...row("m:3", "پہچا", { syllables: "پَہُچا" }), parityOnly: true }]),
      ).bytes,
    );
    expect(lex.find("پہچا")).toBeGreaterThanOrEqual(0);
    expect(improvedLexicon(lex).readings("پہچا")).toEqual([]);
    expect(lookupParity(lex, "پہچا").readings.length).toBe(1);
  });
});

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
const weights = (key: string): string[] =>
  lookupImproved(built, { key, joins: [] }, ON, PROVISIONAL_LOOKUP_COSTS).readings.map(
    (r) => r.weight,
  );

describe("R-LEX-001, ADR-049: the committed table", () => {
  // The weights are the sources' (Platts pp. 302, 316, 770; Rekhta), not the rows'.
  test("پیوند reads ==- only: Platts paiwand, Rekhta vazn 221", () => {
    expect(weights("پیوند")).toEqual(["==-"]);
    expect(lookupParity(built, "پیوند").readings.map((r) => r.code)).toEqual(["=="]);
  });

  test("تربیت reads =-= only: Platts tarbiyat, with a long i only vulgarly", () => {
    expect(weights("تربیت")).toEqual(["=-="]);
    expect(lookupParity(built, "تربیت").readings.map((r) => r.code)).toEqual(["==="]);
  });

  test("غریبوں reads -=x only: Platts garib, Rekhta vazn 121 (#242)", () => {
    expect(weights("غریبوں")).toEqual(["-=x"]);
    expect(lookupParity(built, "غریبوں").readings.map((r) => r.code)).toEqual(["--=x"]);
  });

  // #242: plurals in -on (Platts, Grammar §41, p. 40: ghar, gharon), the
  // singular's last consonant opening the last syllable. Platts prints a nasal
  // long ā (ṅ), and a nasal long vowel is long, not overlong (Thiesen §296,
  // p. 195: mā̃ long, mān overlong). The weights are those sources', not the rows'.
  test.each([
    ["ڈانٹوں", "=x", "=-x"], // Platts p. 562, ḍāṅṭ
    ["گانٹھوں", "=x", "=-x"], // Platts p. 893, gāṅṭh
    ["کانجیوں", "=-x", "=--x"], // Platts p. 807, kāṅjī; motī, motiyon
    ["کانچوں", "=x", "=-x"], // Platts p. 807, kāṅć
    ["جہدوں", "=x", "-=x"], // Platts p. 378, jahd
  ])(
    "R-LEX-001 R-WGT-050: the plural %s reads %s only; parity keeps %s",
    (key, sourced, legacy) => {
      expect(weights(key)).toEqual([sourced]);
      expect(lookupParity(built, key).readings.map((r) => r.code)).toEqual([legacy]);
    },
  );

  // #280: the plurals #242 left open. Each weight is the singular's, as its
  // source gives it (Rekhta's vazn, or the vowels Platts, the Urdu Lughat or
  // Caturvedi print), with the plural -on after its last consonant (Platts,
  // Grammar §41, p. 40). A short a in a second syllable drops before -on after
  // an open first syllable with a short vowel (§34 Rem. c, p. 36). The page
  // for each word is in docs/evidence/plural-rows.md.
  test.each([
    ["ڈھینگوں", ["=x"], ["=-x"]], // Dhii.ng 21
    ["درماندگیوں", ["==--x"], ["==--=-"]], // dar-maa.ndagii
    ["ہنسلیوں", ["=-x"], ["=--x"]], // hanslii 22
    ["رفتاریوں", ["==-x"], ["==-=-"]], // raftaarii 222
    ["لنگوروں", ["==x"], ["==-x"]], // languur 221
    ["بڑھئیوں", ["---x"], ["--=-", "--=-"]], // badhaii 112
    ["ڈانسوں", ["=x"], ["=-x"]], // Daans, nasal
    ["جپسموں", ["=-x"], ["=-=x"]], // jipsam
    ["آستینوں", ["=-=x"], ["=--x"]], // aastiin 2121
    ["آشوبیتوں", ["==--x"], ["==-=-"]], // aashobayat 2212
    ["آفروں", ["=-x"], ["-x"]], // āfar
    ["آقائیتوں", ["==--x"], ["==-=-"]], // aaqaaiyat 2212
    ["اقلیتوں", ["-=--x"], ["==-x"]], // aqalliyat 1212
    ["انجینیروں", ["==--x"], ["==-=-"]], // injīniyar
    ["اچلوں", ["=x"], ["-=x"]], // achal 12, Rem. c
    ["بیاجوں", ["=x"], ["-=x"]], // byaaj 21
    ["بہتوں", ["--x"], ["-=x"]], // bahut 12, u does not drop
    ["جمہوریتوں", ["==--x"], ["==-=-"]], // jamhuuriyat 2212
    ["رئیسوں", ["-=x"], ["=-x"]], // raiis 121
    ["روشوں", ["--x"], ["-=-"]], // ravish 12, i does not drop
    ["سوروں", ["=x"], ["-=-"]], // suvar 12, Rem. c
    ["سپروائزروں", ["-==--x"], ["-===x"]], // suparvāʼizar
    ["عظمتوں", ["---x", "=-x"], ["--=-"]], // ʻaz̤amat, and azmat 22
    ["عوضوں", ["=x"], ["-=-"]], // ivaz 12, Rem. c
    ["لٹروں", ["=x"], ["-=-"]], // liṭar, Rem. c
    ["مرضوں", ["=x"], ["--x"]], // maraz 12, Rem. c
    ["مسمطوں", ["-=-x"], ["=-x"]], // musammat 122
    ["مشککوں", ["-=-x"], ["=--x"]], // mushakkik 122
    ["پرورشوں", ["=--x"], ["==x"]], // parwarish
    ["پگوں", ["-x"], ["=x"]], // pag 2
    ["کرکٹوں", ["=-x"], ["==-"]], // kirkiṭ
    ["کمشنوں", ["---x"], ["--=-"]], // kamishan(ar)
    ["آئڈیلوں", ["=---x"], ["=--=-"]], // āʼiḍiyal
  ])("R-LEX-001: the plural %s reads %j (#280); parity keeps %j", (key, sourced, legacy) => {
    expect(weights(key)).toEqual(sourced);
    expect(lookupParity(built, key).readings.map((r) => r.code)).toEqual(legacy);
  });

  // #280: the 2015 row is right for one form of the word and a source has another.
  test.each([
    ["فوقیتوں", "==-x", "=--x"], // Platts fauqīyat; Rekhta fauqiyat 212
    ["ڈھکنوں", "=x", "=-x"], // ḍhaknā; ḍhakkan 22
    ["ککڑوں", "=x", "=-x"], // Platts p. 840, kukaṛ and kukkaṛ
    ["چمچوں", "=x", "=-x"], // ćamća and ćammać
  ])("R-LEX-001: the plural %s reads %s and %s (#280)", (key, legacy, sourced) => {
    expect(weights(key)).toEqual([legacy, sourced]);
  });

  // #280: a second 2015 row of the word is right, so the wrong one needs no new row.
  test.each([
    ["دیکھوں", "=x", ["=x"]], // parity reads the exception e:403 alone
    ["روموں", "=x", ["=x", "==x"]],
    ["صرافوں", "==x", ["=x", "==x"]],
  ])("R-LEX-001: %s reads %s only (#280); parity keeps %j", (key, right, legacy) => {
    expect([...new Set(weights(key))]).toEqual([right]);
    expect(lookupParity(built, key).readings.map((r) => r.code)).toEqual(legacy);
  });

  // #280: rows that differ from their singular and are right; they stay.
  test.each([
    ["خبروں", "=x"], // khabar: Platts, Grammar §34 Rem. c
    ["خاوندوں", "==x"], // khaavind 221
    ["چاپلوسیوں", "=-=-x"], // chaapluusii 2122
    ["لواحقوں", "-=-x"], // lavaahiq 122
  ])("R-LEX-001: the 2015 plural %s keeps %s (#280)", (key, sourced) => {
    expect([...new Set(weights(key))]).toEqual([sourced]);
  });

  // #305: singulars whose 2015 row is wrong, as their source weighs them.
  test.each([
    ["بیاج", ["=-"], ["==", "=="]], // byaaj 21
    ["بیاز", ["=-"], ["=="]], // Platts p. 205, byāz
    ["ملمع", ["-=="], ["=-="]], // mulamma 122
    ["اقلیت", ["-=-=", "-==="], ["--==", "==="]], // aqalliyat 1212; aqalliyyat
    ["آئڈیل", ["==-=", "=--="], ["=-=-", "==-="]], // āʼīḍiyal, āʼiḍiyal
    ["ٹھونگ", ["=-"], ["=="]], // Tho.ng 21
    ["ڈانٹھ", ["=-"], ["=="]], // Daa.nTh 21
    ["جھونٹھ", ["=-"], ["=="]], // jhuu.nTh 21
  ])("R-LEX-001: %s reads %j (#305); parity keeps %j", (key, sourced, legacy) => {
    expect([...new Set(weights(key))].sort()).toEqual([...sourced].sort());
    expect(lookupParity(built, key).readings.map((r) => r.code)).toEqual(legacy);
  });

  // #305: another row of the word is right, so the wrong one needs no new row.
  test.each([
    ["دانت", "=-", ["=="]], // daa.nt 21
    ["چونچ", "=-", ["=-"]], // cho.nch 21; parity reads e:814 alone
    ["مانگ", "=-", ["==", "=-", "=-"]], // Platts p. 986, māṅg
    ["باڑ", "=-", ["=-=-", "=-", "=-"]], // baa.D 21
    ["آہنگ", "==-", ["==", "==-"]], // Platts p. 111, āhang
    ["جھونٹ", "=-", ["=-"]], // jhuu.nT 21
    ["جھونک", "=-", ["=-"]], // jho.nk 21
    ["لونگ", "=-", ["=-", "=-", "=="]], // lau.ng 21
  ])("R-LEX-001: %s reads %s only (#305); parity keeps %j", (key, right, legacy) => {
    expect([...new Set(weights(key))]).toEqual([right]);
    expect(lookupParity(built, key).readings.map((r) => r.code)).toEqual(legacy);
  });

  // #305: both readings stay.
  test.each([
    ["جمال", ["-=-", "==-"]], // jamaal 121; jammaal, a camel driver
    ["عظمت", ["--=", "=="]], // Platts p. 762, ʻaz̤amat, vulgarly ʻaz̤mat
    ["پاژند", ["==", "==-"]], // not settled: Rekhta marks the ن nasal
  ])("R-LEX-001: %s keeps %j (#305)", (key, both) => {
    expect([...new Set(weights(key))]).toEqual(both);
  });

  // #246: infinitives whose 2015 split counts a nasal ن. Platts prints ṅ after
  // a long vowel, and a nasal long vowel is long (Thiesen §296, p. 195); the
  // weights are those sources', not the rows'.
  test.each([
    ["مانجنا", ["=-x"], ["==x", "=-x"]], // Platts p. 985, māṅjnā
    ["پھانکنا", ["=-x"], ["==x"]], // Platts p. 283, phāṅknā
    ["چونکنا", ["=-x"], ["=-x", "==x"]], // Platts p. 454, ćauṅknā
    ["موندنا", ["=-x"], ["==x"]], // Platts p. 1094, mūṅdnā
    ["کھینچنا", ["=-x"], ["==x"]], // Platts p. 887, khaiṅćnā, kheṅćnā or khīṅćnā
    // Platts p. 1075: muṅḍwānā, or muṇḍwānā with a full ṇ (overlong muṇḍ).
    ["منڈوانا", ["==x", "=-=x"], ["==x"]],
  ])("R-LEX-001 R-WGT-050: the infinitive %s reads %j; parity keeps %j", (key, sourced, legacy) => {
    expect(weights(key)).toEqual(sourced);
    expect(lookupParity(built, key).readings.map((r) => r.code)).toEqual(legacy);
  });

  // #246: the forms are made from the rows that are left (R-LEX-025, R-LEX-026).
  test.each([
    ["کھینچتا", ["=-x"]],
    ["کھینچا", ["=x"]],
    ["مانجنے", ["=-x"]],
    ["چونکتے", ["=-x"]],
    ["موندیں", ["=x"]],
  ])("R-LEX-025 R-LEX-026: %s still reads %j without the 2015 infinitive", (key, sourced) => {
    expect(weights(key)).toEqual(sourced);
  });

  test("R-LEX-001: ہزبر, which had no row, reads hizbar and hizabr (Platts p. 1229)", () => {
    expect(weights("ہزبر")).toEqual(["==", "-=-"]);
  });

  test("every listed row is read by the parity profile and by no improved lookup", () => {
    const listed = rows.filter((r) => r.parityOnly === true);
    expect(listed.length).toBeGreaterThanOrEqual(3);
    for (const r of listed) {
      if (r.key.includes(" ")) continue;
      expect(built.readings(r.key).some((x) => x.id === r.id && x.parityOnly)).toBe(true);
      expect(
        improvedLexicon(built)
          .readings(r.key)
          .some((x) => x.id === r.id),
      ).toBe(false);
    }
  });

  test("the committed table passes L-13", async () => {
    const dir = join(ROOT, "data", "lexicon");
    const text = await Bun.file(join(dir, "superseded.tsv")).text();
    expect(parseSuperseded(text, "superseded.tsv").length).toBeGreaterThanOrEqual(3);
    const names = (await readdir(dir)).filter((f) => /^u[0-9A-F]+\.tsv$/.test(f)).sort();
    const files: LexFile[] = [];
    for (const name of names)
      files.push({ name, bytes: new Uint8Array(await Bun.file(join(dir, name)).arrayBuffer()) });
    expect(lintLexicon(files, [], undefined, text).filter((i) => i.rule === "L-13")).toEqual([]);
  });
});

// Legacy weighs a row by the origins of its key's rows (R-WGT-020), which a
// sourced row must not add to: Arabic بلا beside بِلّا (#285).
describe("ADR-049: a sourced row does not change how the 2015 rows weigh", () => {
  const spelt = (r: LexRow): LexRow => ({ ...r, syllables: "بِل+لا" });

  test("nor a variation of the word, and the sourced row has its own origin", () => {
    const old = [
      spelt(row("m:9", "بلا", { language: "sanskrit" })),
      spelt(row("v:4", "بلہ", { language: "", kind: "variation", parent: "m:9" })),
    ];
    const sourced = row("n:2", "بلا", { language: "arabic", syllables: "بَ+لا", sense: 1 });
    const weights = (rs: readonly LexRow[], key: string): string[] =>
      (keyReadings(rs).get(key) ?? []).map((r) => `${r.id} ${r.weight}`);
    expect(weights(old, "بلا")).toContain("m:9 =x");
    expect(weights([...old, sourced], "بلا")).toContain("m:9 =x");
    expect(weights([...old, sourced], "بلا")).toContain("n:2 -=");
    expect(weights([...old, sourced], "بلہ")).toEqual(weights(old, "بلہ"));
  });

  test("for every key, the parity profile reads the same with and without the sourced rows", () => {
    const all = keyReadings(rows);
    const legacy = keyReadings(rows.filter((r) => !r.id.startsWith("n:")));
    const differ = [...legacy].flatMap(([key, rs]) =>
      parityView(rs).join() === parityView(all.get(key)).join() ? [] : [key],
    );
    expect(legacy.size).toBeGreaterThan(40_000);
    expect(differ).toEqual([]);
  }, 60_000);
});

describe("ADR-049: L-13 checks the table against the lexicon", () => {
  const enc = new TextEncoder();
  const HEAD =
    "id\tkey\tsense\tmuarrab\tsyllables\tlanguage\tkind\tparent\tcodes\tfreq\tprior\trime\tnote";
  const line = (id: string, key: string, sense: number, syllables: string): string =>
    `${id}\t${key}\t${sense}\t\t${syllables}\tpersian\tbase\t\t\t\t0\t\t`;
  const files: LexFile[] = [
    {
      name: "u067E.tsv",
      bytes: enc.encode(
        `${HEAD}\n${line("m:9", "پیوند", 0, "پَے+وَنْد")}\n${line("n:2", "پیوند", 1, "پَے+وَند")}\n${line("m:7", "پیڑ", 0, "پیڑ")}\n`,
      ),
    },
  ];
  const l13 = (body: string): string[] =>
    lintLexicon(files, [], undefined, `id\tby\tsource\n${body}`)
      .filter((i) => i.level === "error")
      .map((i) => `${i.rule} ${i.id} ${i.message}`);

  test("a row with its source passes", () => {
    expect(l13("m:9\tn:2\tPlatts p. 302\n")).toEqual([]);
    expect(l13("m:7\t\tPlatts p. 1\n")).toEqual([]);
  });

  test("an id that is no row, or an n: row, is an error", () => {
    expect(l13("m:5\t\tPlatts p. 1\n")).toEqual(["L-13 m:5 no such row"]);
    expect(l13("n:2\t\tPlatts p. 1\n")).toEqual(["L-13 n:2 an n: row is not a 2015 row"]);
  });

  test("`by` must be an n: row of the same word", () => {
    expect(l13("m:9\tm:7\tPlatts p. 1\n")).toEqual(["L-13 m:9 by m:7 is not an n: row"]);
    expect(l13("m:7\tn:2\tPlatts p. 1\n")).toEqual(["L-13 m:7 by n:2 is another word"]);
    expect(l13("m:9\tn:5\tPlatts p. 1\n")).toEqual(["L-13 m:9 by n:5 is not a row"]);
  });

  test("a source is required, and a row is listed once", () => {
    expect(l13("m:9\tn:2\t\n")).toEqual(["L-13 m:9 no source"]);
    expect(l13("m:9\tn:2\tPlatts p. 1\nm:9\t\tPlatts p. 2\n")).toEqual(["L-13 m:9 listed twice"]);
  });

  test("a malformed table is an error, not a crash", () => {
    expect(
      lintLexicon(files, [], undefined, "id\tsource\n").map((i) => `${i.rule} ${i.message}`),
    ).toEqual(["L-13 superseded.tsv: header differs"]);
  });
});
