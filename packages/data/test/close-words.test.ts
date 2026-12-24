// SPDX-License-Identifier: GPL-2.0-only
// R-ISL-040 on the real lexicon: a word the lexicon lacks, and the words
// spelt alike with which the line fits.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { type CloseWord, createEngine, type EngineConfig } from "@zihaf/engine";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { trainG2p, trainingWords } from "../src/g2p/index.ts";
import { closeWordsReport, DOTS, scoreCloseWords, SOUNDS } from "../src/generated/close-words.ts";
import { encodeLexicon, keyReadings } from "../src/lexicon/index.ts";
import { ROOT, rows } from "./dictionaries.ts";

const read = (...p: string[]): string => readFileSync(join(ROOT, "data", ...p), "utf8");
const readings = keyReadings(rows);
const metres = readMetres(read("catalogue", "metres.tsv"));
const artefacts = {
  lexicon: encodeLexicon(readings).bytes,
  catalogue: JSON.parse(
    JSON.stringify(catalogueArtefact(metres, readFeet(read("catalogue", "feet.tsv")))),
  ) as unknown,
};
// With the guesser, as on the site, and without it.
const engine = createEngine({ ...artefacts, g2p: trainG2p(trainingWords(readings)).bytes });
const plain = createEngine(artefacts);

// Ghalib, ghazal 162 of the development set.
const KHAFIF = "khafif-musaddas-makhbun-mahzuf-maqtu";
const GHAZAL = [
  "دلِ ناداں تجھے ہوا کیا ہے",
  "آخر اس درد کی دوا کیا ہے",
  "ہم ہیں مشتاق اور وہ بیزار",
  "یا الٰہی یہ ماجرا کیا ہے",
];
const alone = (line: string, o?: Partial<EngineConfig>): readonly CloseWord[] =>
  engine.islah([line], 0, o).closeWords;
const brief = (xs: readonly CloseWord[]): unknown[] => xs.map((x) => [x.words, x.spelling]);

describe("R-ISL-040: words spelt like one the lexicon lacks", () => {
  test("a wrong dot, with the line the word would make and its metres", () => {
    const [found, ...more] = alone("ہم ہیں مستاق اور وہ بیزار", { metre: KHAFIF });
    expect(more).toEqual([]);
    expect(found).toEqual({
      words: [2],
      spelling: "مشتاق",
      text: "ہم ہیں مشتاق اور وہ بیزار",
      metreIds: [KHAFIF],
    });
  });

  test("it is told though the line fits by a guess of the word", () => {
    const r = engine.islah(["یا الٰہی یہ ماخرا کیا ہے"], 0, { metre: KHAFIF });
    expect(r.line.level).toBe("fits");
    expect(brief(r.closeWords)).toContainEqual([[3], "ماجرا"]);
  });

  test("R-LEX-070: not for a word the user gave a weight, though it is the guesser's", () => {
    const line = "یا الٰہی یہ ماخرا کیا ہے";
    const free = engine.islah([line], 0, { metre: KHAFIF });
    const at = free.line.matches[0]?.path?.[3] ?? -1;
    const weights = free.line.words[3]?.readings[at]?.weights ?? "";
    const close = (own: object, fixed: { line: number; word: number; weights: string }[]) =>
      engine.islah([line], 0, { metre: KHAFIF, ...own }, fixed).closeWords;
    expect(free.closeWords.length).toBeGreaterThan(0);
    expect(close({}, [{ line: 0, word: 3, weights }])).toEqual([]);
    expect(close({ ownWords: [{ word: "ماخرا", weights }] }, [])).toEqual([]);
    expect(close({}, [{ line: 0, word: 3, weights: "12" }])).toEqual(free.closeWords as never);
  });

  test("in a poem the line is held to the poem's metre", () => {
    const r = engine.islah([...GHAZAL, "ہم ہیں مستاق اور وہ بیزار"], 4);
    expect(r.basis).toBe("poem");
    expect(brief(r.closeWords)).toEqual([[[2], "مشتاق"]]);
    const familyOf = (id: string): string | undefined => metres.find((m) => m.id === id)?.family;
    for (const id of r.closeWords[0]?.metreIds ?? []) expect(familyOf(id)).toBe(familyOf(KHAFIF));
    // Alone, the same word puts the line in metres of other families too.
    const free = alone("ہم ہیں مستاق اور وہ بیزار")[0]?.metreIds.length ?? 0;
    expect(free).toBeGreaterThan(r.closeWords[0]?.metreIds.length ?? 0);
  });

  test("two words that are one", () => {
    expect(brief(alone("ہم ہیں مش تاق اور وہ بیزار", { metre: KHAFIF }))).toContainEqual([
      [2, 3],
      "مشتاق",
    ]);
  });

  // Ghalib 20, with a slip put in for بنے; the corpus itself types ناصح in two.
  test("every word that fits is given, and none that does not", () => {
    const line = "یہ کہاں کی دوستی ہے کہ ببی ہیں دوست نا صح";
    const metre = "ramal-musamman-mashkul";
    expect(new Set(brief(alone(line, { metre })).map(String))).toEqual(
      new Set(["6,نبی", "6,بٹی", "6,بنی", "9,10,ناصح"]),
    );
    // بتی is in the lexicon and spelt alike, but not of the metre's weights.
    expect(rows.some((r) => r.key === "بتی")).toBe(true);
    const other = engine.scanLine(line.replace("ببی", "بتی"), { metre });
    expect(other.level).not.toBe("fits");
    // بنے, a form of بنا, is not unknown (R-LEX-025).
    expect(brief(alone(line.replace("ببی", "بنے"), { metre }))).toEqual([[[9, 10], "ناصح"]]);
  });

  // مشتاک can be cut as مشت + اک, of other weights than مشتاق.
  test("a letter of the same sound, in a word read only as two put together", () => {
    const line = "ہم ہیں مشتاک اور وہ بیزار";
    const sources = plain.scanLine(line).words[2]?.readings.map((r) => r.source);
    expect(new Set(sources)).toEqual(new Set(["compound"]));
    expect(brief(alone(line, { metre: KHAFIF }))).toEqual([[[2], "مشتاق"]]);
    // Two letters wrong: one is changed at a time.
    expect(alone("ہم ہیں مستاک اور وہ بیزار", { metre: KHAFIF })).toEqual([]);
  });

  // Naseem and Hussain 2007, p. 3: the sets of one sound.
  test("each set of letters of one sound", () => {
    for (const [typed, meant] of [
      ["بیذار", "بیزار"],
      ["بیضار", "بیزار"],
      ["مشطاق", "مشتاق"],
    ] as const) {
      const line = "ہم ہیں مشتاق اور وہ بیزار".replace(meant, typed);
      expect(alone(line, { metre: KHAFIF }).map((x) => x.spelling)).toContain(meant);
    }
  });

  test("two words joined with a ZWNJ are two by the typist's own mark, and not questioned", () => {
    expect(alone("ہم ہیں مشت\u200cاک اور وہ بیزار", { metre: KHAFIF })).toEqual([]);
  });

  test("the marks of the word are kept, and the rest of the line", () => {
    const [x] = alone("  ہم ہیں مِستاق  اور وہ بیزار ", { metre: KHAFIF });
    expect(x?.spelling).toBe("مِشتاق");
    expect(x?.text).toBe("  ہم ہیں مِشتاق  اور وہ بیزار ");
  });

  test("without a guesser the line is not checked, and the word is still given", () => {
    const r = plain.islah(["ہم ہیں مستاق اور وہ بیزار"], 0, { metre: KHAFIF });
    expect([r.line.level, r.candidates]).toEqual(["notChecked", []]);
    expect(brief(r.closeWords)).toEqual([[[2], "مشتاق"]]);
  });

  test("a reading the user fixed stays with its word when two before it become one", () => {
    const line = "ہم ہیں مش تاق اور وہ بیزار";
    const free = engine.islah([line], 0, { metre: KHAFIF });
    const aur = free.line.words.findIndex((w) => w.surface === "اور");
    const long = free.line.words[aur]?.readings.findIndex((r) => r.weights === "=") ?? -1;
    const short = free.line.words[aur]?.readings.findIndex((r) => r.weights === "=-") ?? -1;
    const fix = (reading: number) =>
      brief(
        engine.islah([line], 0, { metre: KHAFIF }, [{ line: 0, word: aur, reading }]).closeWords,
      );
    // One of the two ways to read اور keeps the line in the metre, the other does not.
    expect([fix(long).length > 0, fix(short).length > 0].filter(Boolean)).toHaveLength(1);
  });

  test("nothing for a known word, an unknown one with none alike, or a line no word mends", () => {
    for (const l of GHAZAL) expect(alone(l)).toEqual([]);
    // تجھے dropped: the metre fault is not a spelling.
    expect(alone("دل ناداں ہوا کیا ہے", { metre: KHAFIF })).toEqual([]);
    expect(alone("ہم ہیں ککککک اور وہ بیزار")).toEqual([]);
    expect(alone("ہم ہیں مستاق اور", { metre: KHAFIF })).toEqual([]);
    expect(alone("")).toEqual([]);
  });

  // The line would still rest on an unlikely guess of بیخودوں (R-RNK-040).
  test("nothing where the line is not sure to fit with the close word either", () => {
    const line = "وہ اک گلڈستہ ہے ہم بیخودوں کے طاقِ نسیاں کا";
    const metre = "hazaj-musamman-salim";
    expect(engine.scanLine(line.replace("گلڈستہ", "گلدستہ"), { metre }).level).toBe("notSure");
    expect(alone(line, { metre })).toEqual([]);
  });

  // تحھے is guessed: the line fits some metres by a likely guess of it, others not.
  test("only the metres the line is sure to fit are named", () => {
    const [x] = alone("دلِ ناڈاں تحھے ہوا کیا ہے");
    const unsure = engine
      .scanLine(x?.text ?? "")
      .matches.map((m) => m.metreId)
      .filter((metre) => engine.scanLine(x?.text ?? "", { metre }).level === "notSure");
    expect(unsure.length).toBeGreaterThan(0);
    expect(x?.metreIds.length).toBeGreaterThan(0);
    for (const metre of x?.metreIds ?? [])
      expect(engine.scanLine(x?.text ?? "", { metre }).level).toBe("fits");
  });

  test("nothing in the parity profile, which has no islah", () => {
    expect(alone("ہم ہیں مستاق اور وہ بیزار", { profile: "parity" })).toEqual([]);
  });
});

describe("BM-ACC-11: slips planted in sound lines", () => {
  const lines = GHAZAL.map((text, i) => ({ id: `t:${i}`, text, metre: KHAFIF }));
  test("the word that was there is among those given, and sound lines are counted apart", () => {
    const s = scoreCloseWords(engine, lines, DOTS, "close-words-test");
    expect(s.planted).toBe(4);
    expect(s.known + s.unknown).toBe(4);
    expect(s.right).toBe(s.unknown);
    expect(s.only).toBeLessThanOrEqual(s.right);
    expect([s.sound, s.soundTold]).toEqual([4, 0]);
    expect(closeWordsReport(s, s).join("\n")).toContain(`${s.right} of ${s.unknown}`);
  });
  test("a letter of the same sound", () => {
    const s = scoreCloseWords(engine, lines, SOUNDS, "close-words-test");
    expect([s.planted, s.right]).toEqual([4, s.unknown]);
    expect(s.unknown).toBeGreaterThan(0);
  });
  test("a word the lexicon lacks in a sound line is counted as told wrongly", () => {
    const s = scoreCloseWords(
      engine,
      [{ id: "x", text: "یا الٰہی یہ ماخرا کیا ہے", metre: KHAFIF }],
      DOTS,
      "close-words-test",
    );
    expect([s.sound, s.soundUnknown, s.soundTold]).toEqual([1, 1, 1]);
    // Parted by the typist, so it is two words the lexicon has.
    const parted = scoreCloseWords(
      engine,
      [{ id: "z", text: "ہم ہیں مس\u200cتاک اور وہ بیزار", metre: KHAFIF }],
      DOTS,
      "close-words-test",
    );
    expect([parted.sound, parted.soundUnknown]).toEqual([1, 0]);
  });
});
