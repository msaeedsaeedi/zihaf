// SPDX-License-Identifier: GPL-2.0-only
// WP-ENG-02: the record encoding of the lexicon artefact. Expected values are
// the bit patterns format.ts documents, written out by hand. The builder,
// the reader and lookup are tested in packages/data/test/lexicon-build.test.ts,
// which has the builder.

import { describe, expect, test } from "bun:test";
import {
  MAX_WEIGHT,
  packId,
  packInfo,
  packWeight,
  unpackId,
  unpackInfo,
  unpackWeight,
} from "../src/internal.ts";

describe("lexicon records", () => {
  test("weights: 4-bit length, then 2 bits per syllable from bit 4", () => {
    // 3 | "=" (1) << 4 | "-" (0) << 6 | "x" (2) << 8
    expect(packWeight("=-x")).toBe(3 + 16 + 512);
    expect(packWeight("")).toBe(0);
    expect(unpackWeight(531)).toBe("=-x");
    const longest = "=x-".repeat(5).slice(0, MAX_WEIGHT);
    expect(MAX_WEIGHT).toBe(14);
    expect(unpackWeight(packWeight(longest))).toBe(longest);
    // The top bit is used, so the result must stay unsigned.
    expect(packWeight("x".repeat(14))).toBeGreaterThan(2 ** 31);
  });
  test("weights: too long or an unknown symbol is refused", () => {
    expect(() => packWeight("=".repeat(15))).toThrow("longer than 14");
    expect(() => packWeight("=-?")).toThrow('has "?"');
    expect(() => packWeight("---")).not.toThrow();
  });
  test("row IDs: 3-bit origin above a 29-bit number", () => {
    expect(packId("m:12")).toBe(12);
    expect(packId("e:86")).toBe(3 * 2 ** 29 + 86);
    expect(packId("n:1")).toBe(4 * 2 ** 29 + 1);
    expect(packId("")).toBe(7 * 2 ** 29);
    for (const id of ["m:12", "p:1", "v:96000", "e:86", "n:536870911", ""])
      expect(unpackId(packId(id))).toBe(id);
  });
  test("row IDs: malformed IDs are refused", () => {
    for (const id of [
      "m:0",
      "q:1",
      "m12",
      "m:",
      "m:1.5",
      "m:-1",
      "m:536870912",
      "m:1e3",
      "m:0x10",
      "m: 5",
      "n:05",
      "m:+7",
    ])
      expect(() => packId(id)).toThrow("row ID");
  });
  test("info: fields round-trip; sense and language set are range-checked", () => {
    const i = {
      languageSet: 0xffff,
      source: "alif-final" as const,
      viaParent: true,
      shadowed: true,
      sense: 15,
      split: true,
      parityOnly: true,
    };
    expect(unpackInfo(packInfo(i))).toEqual(i);
    const plain = {
      languageSet: 3,
      source: "base" as const,
      viaParent: false,
      shadowed: false,
      sense: 0,
      split: false,
      parityOnly: false,
    };
    expect(packInfo(plain)).toBe(3);
    // ADR-049: a row a source contradicts is marked in bit 26, read by the parity profile only.
    expect(packInfo({ ...plain, parityOnly: true })).toBe((1 << 26) | 3);
    expect(unpackInfo((1 << 26) | 3).parityOnly).toBe(true);
    expect(unpackInfo(packInfo(plain))).toEqual(plain);
    expect(() => packInfo({ ...plain, sense: 16 })).toThrow("4 bits");
    expect(() => packInfo({ ...plain, languageSet: 0x10000 })).toThrow("language set");
    // R-WGT-050: the noon-ghunna variant is source code 5; 6 and 7 are unassigned.
    expect(packInfo({ ...plain, source: "noon-ghunna" })).toBe((5 << 16) | 3);
    expect(() => unpackInfo(6 << 16)).toThrow("record source");
    expect(() => unpackInfo(7 << 16)).toThrow("record source");
  });
});
