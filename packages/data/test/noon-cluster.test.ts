// SPDX-License-Identifier: GPL-2.0-only
// R-WGT-050, improved profile (#305): legacy's nasal scan (Scansion.cs:519–667)
// takes و, ہ and ی before نْ for vowels even where they are consonants, and
// misses a five-letter unit with a long vowel (چھَلانْگ). The handbook (§1.2)
// has a nasal ن only after a long vowel, but for some Indic words, in their
// first syllable; a nasal adds no weight, a full ن does.

import { describe, expect, test } from "bun:test";
import {
  improvedLexicon,
  lookupImproved,
  lookupParity,
  type LookupSwitches,
  PROVISIONAL_LOOKUP_COSTS,
} from "@zihaf/engine/internal";
import { type BuiltReading, keyReadings, nasalCorrection } from "../src/lexicon/index.ts";
import type { LexRow } from "../src/lexicon/model.ts";
import { built, legacyDict, rows, view } from "./dictionaries.ts";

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
const weights = (key: string): string[] => [
  ...new Set(
    lookupImproved(built, { key, joins: [] }, ON, PROVISIONAL_LOOKUP_COSTS).readings.map(
      (r) => r.weight,
    ),
  ),
];
const parity = (key: string): string[] => lookupParity(built, key).readings.map((r) => r.code);

describe("R-WGT-050: a full ن before the last consonant, improved profile", () => {
  test.each([
    ["فرہنگ", "==-", "=="], // Rekhta farhang, vazn 221
    ["خاوند", "==-", "=="], // Rekhta khaavind, vazn 221
    ["جسونت", "==-", "=="], // Platts p. 382, jaswant
    ["بلونت", "==-", "=="], // Platts p. 166, balwant
    ["سرونٹ", "==-", "=="], // Urdu Lughat, sarwinṭ
    ["نہاوند", "-==-", "-=="],
    ["کانونٹ", "=-=-", "=-="],
    ["پیونددار", "==-=-", "===-"], // paiwand (Platts p. 302) + dār
  ])("R-WGT-050: %s reads %s; parity keeps %s", (key, sourced, legacy) => {
    expect(weights(key)).toEqual([sourced]);
    expect(parity(key)).toEqual([legacy]);
  });

  test("R-WGT-050: سرہنگ has two such rows, both corrected (Rekhta sarhang, vazn 221)", () => {
    expect(weights("سرہنگ")).toEqual(["==-"]);
    expect(parity("سرہنگ")).toEqual(["==", "=="]);
  });

  // The first syllable may hold a nasal ن after a short vowel, so it is left alone.
  test.each([
    ["ہنسلی", ["=x"]], // Rekhta hanslii, vazn 22
    ["ہندسہ", ["=x", "=-x"]], // two rows of its own
    ["رنگ", ["=-"]], // handbook §1.2, a full n
    ["مانند", ["==-"]],
  ])("R-WGT-050: %s keeps %j", (key, kept) => {
    expect(weights(key)).toEqual(kept);
  });
});

describe("R-WGT-050: a nasal ن after a long vowel in a five-letter unit, improved profile", () => {
  test.each([
    ["چھلانگ", "-=-", "-=="], // Rekhta chhalaang, vazn 121
    ["چھٹانک", "-=-", "-=="], // Rekhta chhataank, vazn 121
    ["پھلانگ", "-=-", "-=="], // Platts p. 288, phalāṅg
    ["پلانٹ", "-=-", "-=="], // Rekhta taksiifii-plant, the n marked nasal
    ["کمانڈ", "-=-", "-=="],
    ["پھلانگنا", "-=-x", "-==x"], // a unit that is not the last
  ])("R-WGT-050: %s reads %s; parity keeps %s", (key, sourced, legacy) => {
    expect(weights(key)).toEqual([sourced]);
    expect(parity(key)).toEqual([legacy]);
  });

  test("R-WGT-050: بساند read through its variation بساندھ is corrected too", () => {
    expect(weights("بساند")).toEqual(["-=-"]); // Platts p. 154, bisānd
    expect(parity("بساند")).toEqual(["-==", "-=="]);
    const via = built.readings("بساند").filter((r) => r.viaParent && !r.parityOnly);
    expect(via.map((r) => [r.weight, r.syllables])).toEqual([["-=-", null]]);
  });

  test("R-LEX-026: a verb's forms follow its corrected infinitive", () => {
    expect(weights("پھلانگتا")).toEqual(["-=-x"]);
  });
});

// Independent of the rule: the 2015 plurals have rows of their own, split
// after the ن, and always had this weight.
describe("R-WGT-050: a corrected singular gives the weight of its plural's own row", () => {
  const without = (key: string): typeof built => ({
    ...built,
    find: (k) => (k === key ? -1 : built.find(k)),
    readings: (k) => (k === key ? [] : built.readings(k)),
  });
  test.each([
    "خاوندوں",
    "فرہنگوں",
    "سرہنگوں",
    "سرونٹوں",
    "چھلانگوں",
    "چھٹانکوں",
    "پلانٹوں",
    "گرانٹوں",
  ])("R-WGT-050: %s", (key) => {
    const own = built.readings(key).map((r) => r.weight);
    const made = lookupImproved(without(key), { key, joins: [] }, ON, PROVISIONAL_LOOKUP_COSTS);
    expect(own.length).toBeGreaterThan(0);
    expect(made.readings.some((r) => own.includes(r.weight))).toBe(true);
    expect(made.readings.every((r) => r.rules.includes("R-LEX-020"))).toBe(true);
  });
});

describe("R-WGT-050: the correction itself", () => {
  test.each([
    ["فرہنگ", "فَر+ہَنْگ", "==", "==-", ["فَر", "ہَنْ", "گ"]],
    ["چھلانگ", "چھَلانْگ", "-==", "-=-", ["چھَ", "لانْ", "گ"]],
    ["پیونددار", "پَے+وَنْد+دار", "===-", "==-=-", ["پَے", "وَنْ", "د", "دا", "ر"]],
  ])("%s: %s %s gives %s and its letters", (key, split, weight, right, syllables) => {
    expect(nasalCorrection(key, split, weight)).toEqual({ weight: right, syllables });
  });

  test.each([
    ["the first syllable", "ہنسلی", "ہَنْس+لی", "=x"],
    ["a word of one unit", "ہند", "ہِنْد", "="],
    ["another consonant before the vowel", "مانند", "ما+نَنْد", "==-"],
    ["no jazm on the ن", "پیوند", "پَے+وَند", "==-"],
    ["no ن", "بخت", "بَخْت", "=-"],
    ["a long vowel in a shorter unit", "بانگ", "بانْگ", "=-"],
    ["a weight that is not the split's", "فرہنگ", "فَر+ہَنْگ", "-=-"],
    ["a split that does not spell the word", "خاوند", "فَر+ہَنْگ", "=="],
    ["an empty split", "فرہنگ", "", "=="],
  ])("nothing for %s", (_, key, split, weight) => {
    expect(nasalCorrection(key, split, weight)).toBeUndefined();
  });
});

describe("R-WGT-050: the corrected readings in the build", () => {
  const row = (more: Partial<LexRow>): LexRow => ({
    id: "m:1",
    key: "فرہنگ",
    sense: 0,
    muarrab: "",
    syllables: "فَر+ہَنْگ",
    language: "persian",
    kind: "base",
    parent: "",
    codes: "",
    note: "",
    ...more,
  });
  const show = (rs: readonly BuiltReading[] | undefined): string[] =>
    (rs ?? []).map((r) => `${r.id} ${r.weight} ${r.shadowed} ${r.parityOnly}`);

  test("the 2015 reading is parity's alone, and the corrected one is hidden from parity", () => {
    expect(show(keyReadings([row({})]).get("فرہنگ"))).toEqual([
      "m:1 == false true",
      "m:1 ==- true false",
    ]);
  });

  test("ADR-049: a row the table lists is not brought back by the correction", () => {
    expect(show(keyReadings([row({ parityOnly: true })]).get("فرہنگ"))).toEqual([
      "m:1 == false true",
    ]);
  });

  test("a sourced row is read as it is written", () => {
    expect(show(keyReadings([row({ id: "n:1" })]).get("فرہنگ"))).toEqual(["n:1 == true false"]);
  });

  test("on the whole lexicon it touches these units only, and parity reads as legacy did", () => {
    const readings = keyReadings(rows);
    const corrected = [...readings].filter(([, rs]) =>
      rs.some((r) => r.parityOnly && rs.some((s) => s.id === r.id && !s.parityOnly)),
    );
    const byId = new Map(rows.map((r) => [r.id, r]));
    for (const [key, rs] of corrected)
      expect([key, rs.some((r) => /[ویہا]َ?ِ?نْ/u.test(byId.get(r.id)?.syllables ?? ""))]).toEqual([
        key,
        true,
      ]);
    // The figure rules.md gives: 61 readings, two each for سرہنگ and بساند.
    const count = corrected.flatMap(([, rs]) =>
      rs.filter((r) => r.parityOnly && rs.some((s) => s.id === r.id && !s.parityOnly)),
    );
    expect([count.length, corrected.length]).toEqual([61, 59]);
    const improved = improvedLexicon(built);
    for (const [key] of corrected) {
      expect([key, view(built, key)]).toEqual([key, view(legacyDict, key)]);
      expect([key, improved.readings(key).every((r) => !r.parityOnly)]).toEqual([key, true]);
    }
  });
});
