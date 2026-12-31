// SPDX-License-Identifier: GPL-2.0-only
// R-LEX-025 for a plural in ے with a row of its own (#239): the 2015
// exceptions give a singular in ا or silent ہ a second weight (نشہ `-x`, `=x`)
// that its plural's row does not have. The handbook has both of nashah and
// nash'ah (glossary), and of piyaalah (§4.2).

import { describe, expect, test } from "bun:test";
import {
  lookupImproved,
  lookupParity,
  type LookupSwitches,
  PROVISIONAL_LOOKUP_COSTS,
} from "@zihaf/engine/internal";
import { keyReadings } from "../src/lexicon/index.ts";
import type { LexRow } from "../src/lexicon/model.ts";
import { built } from "./dictionaries.ts";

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
  [
    ...new Set(
      lookupImproved(built, { key, joins: [] }, ON, PROVISIONAL_LOOKUP_COSTS).readings.map(
        (r) => r.weight,
      ),
    ),
  ].sort();

describe("R-LEX-025: a plural in ے has its singular's weights too", () => {
  test.each([
    ["نشے", ["-x", "=x"], ["-x"]], // handbook glossary: na-shah - x, nash-'ah = x
    ["پیالے", ["-=x", "=x"], ["-=x"]], // handbook §4.2: pi-yaa-lah - = x, rarely pyaa-lah = x
    ["پکے", ["-x", "=x"], ["=x"]], // handbook §2.4: pakaa, sometimes with tashdid
  ])("R-LEX-025: %s reads %j; parity keeps %j", (key, sourced, legacy) => {
    expect(weights(key)).toEqual([...sourced].sort());
    expect(lookupParity(built, key).readings.map((r) => r.code)).toEqual(legacy);
  });

  test("R-LEX-025: نشے and پیالے read as نشہ and پیالہ do", () => {
    expect(weights("نشے")).toEqual(weights("نشہ"));
    expect(weights("پیالے")).toEqual(weights("پیالہ"));
  });

  test.each([
    ["کلے", ["=x"]], // kulah has a sounded ہ (Rekhta, vazn 12)
    ["آئینے", ["=-x", "==x"]], // two rows that are `=xx` of آئینہ together
    ["بندھے", ["-x", "=x"]], // `-=` of بندھا is `-x` already
    ["شکوے", ["=x"]], // `-=-` of شکوہ is shikoh, another word
  ])("R-LEX-025: %s keeps %j", (key, kept) => {
    expect(weights(key)).toEqual(kept);
  });

  test("R-LEX-001, ADR-049: تیشہ is =x only (Rekhta tesha, vazn 22), and so is تیشے", () => {
    expect(weights("تیشہ")).toEqual(["=x"]);
    expect(weights("تیشے")).toEqual(["=x"]);
    expect(lookupParity(built, "تیشہ").readings.map((r) => r.code)).toEqual(["=-x", "=x"]);
  });
});

describe("R-LEX-025: the rule in the build", () => {
  const row = (id: string, key: string, more: Partial<LexRow>): LexRow => ({
    id,
    key,
    sense: 0,
    muarrab: "",
    syllables: "",
    language: "",
    kind: "base",
    parent: "",
    codes: "",
    note: "",
    ...more,
  });
  const base = row("m:1", "نشہ", { syllables: "نَ+شَہ", language: "persian" });
  const plural = row("p:1", "نشے", { syllables: "نَ+شے", kind: "plural", parent: "m:1" });
  const read = (codes: string, more: Partial<LexRow> = {}, of: Partial<LexRow> = {}): string[] =>
    (
      keyReadings([
        base,
        { ...plural, ...of },
        row("e:1", "نشہ", { kind: "exception", codes, ...more }),
      ]).get(of.key ?? "نشے") ?? []
    ).map((r) => `${r.id} ${r.weight} ${r.shadowed}`);

  test("the added weight is hidden from parity", () => {
    expect(read("-x|=x")).toEqual(["p:1 -x false", "p:1 =x true"]);
  });

  test.each([
    ["a weight the row has", "-x"],
    ["a weight inside a flexible one", "-="],
    ["one that does not end flexible after ہ", "=="],
    ["one that ends short", "=-"],
  ])("nothing for %s", (_, codes) => {
    expect(read(codes)).toEqual(["p:1 -x false"]);
  });

  test("ADR-049: nothing from an exception the table lists", () => {
    expect(read("=x", { parityOnly: true })).toEqual(["p:1 -x false"]);
  });

  // Each singular has the weight `=x` from an exception; only the last changes to ے.
  test.each([
    ["شاہ", "شاے", "persian", false], // a ہ after ا is sounded
    ["دعا", "دعے", "arabic", false], // Platts §39: does not change
    ["پکا", "پکے", "sanskrit", true],
  ])("%s, %s (%s): %p", (singular, form, language, added) => {
    const rs = keyReadings([
      row("m:1", singular, { syllables: singular, language }),
      row("p:1", form, { syllables: `${form[0]}+${form.slice(1)}`, kind: "plural", parent: "m:1" }),
      row("e:1", singular, { kind: "exception", codes: "=x" }),
    ]).get(form);
    expect(rs?.some((r) => r.weight === "=x")).toBe(added);
  });

  test("nothing for a plural that is not the singular in ے", () => {
    expect(read("=x", {}, { key: "نشوں", syllables: "نَ+شوں" })).toEqual(["p:1 -x false"]);
  });
});
