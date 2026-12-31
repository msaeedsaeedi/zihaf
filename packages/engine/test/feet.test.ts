// SPDX-License-Identifier: GPL-2.0-only
// R-MTR-060: feet over the syllables of a match, by the pattern's foot
// lengths; the extra shorts of R-MTR-002 and R-MTR-003 join the foot they
// follow. Hindi and zamzama are not aligned (#133).
import { describe, expect, test } from "bun:test";
import { alignFeet, type CatalogueFoot, type CatalogueMetre } from "../src/internal.ts";

const FEET = new Map<string, CatalogueFoot>(
  [
    ["mafaaiilun", "-==="],
    ["fauulun", "-=="],
    ["failun", "=-="],
    ["faalun", "=="],
  ].map(([id, pattern]) => [
    id ?? "",
    { id: id ?? "", nameUr: `ur-${id}`, nameEn: `en-${id}`, pattern: pattern ?? "" },
  ]),
);
const metre = (
  pattern: string,
  feet: string[],
  group: CatalogueMetre["group"] = "regular",
): CatalogueMetre => ({
  id: "m",
  legacyIndex: 0,
  legacyPattern: null,
  supersededBy: null,
  group,
  nameUr: "بحر",
  nameEn: "Bahr",
  family: "m",
  frequency: "common",
  usage: 1,
  pattern,
  variants: ["final_short", "caesura_short"],
  feet,
});
const spans = (feet: ReturnType<typeof alignFeet>) =>
  feet?.map((f) => [f.id, f.first, f.last]) ?? null;

describe("R-MTR-060: alignFeet", () => {
  const hazaj = metre("-===/-===/-==", ["mafaaiilun", "mafaaiilun", "fauulun"]);

  test("each foot covers its pattern's length, with its names", () => {
    const feet = alignFeet(hazaj, FEET, "base", "-===-x==-==");
    expect(spans(feet)).toEqual([
      ["mafaaiilun", 0, 3],
      ["mafaaiilun", 4, 7],
      ["fauulun", 8, 10],
    ]);
    expect(feet?.[2]).toMatchObject({ nameUr: "ur-fauulun", nameEn: "en-fauulun" });
  });

  test("the extra final short (R-MTR-002) ends the last foot", () => {
    expect(spans(alignFeet(hazaj, FEET, "finalShort", "-===-===-==-"))?.at(-1)).toEqual([
      "fauulun",
      8,
      11,
    ]);
  });

  test("the extra short at the caesura (R-MTR-003) ends the foot before it", () => {
    const m = metre("=-=/==+=-=/==", ["failun", "faalun", "failun", "faalun"]);
    expect(spans(alignFeet(m, FEET, "caesuraShort", "=-===-=-==="))).toEqual([
      ["failun", 0, 2],
      ["faalun", 3, 5],
      ["failun", 6, 8],
      ["faalun", 9, 10],
    ]);
    expect(spans(alignFeet(m, FEET, "both", "=-===-=-===-"))?.map((f) => f.slice(1))).toEqual([
      [0, 2],
      [3, 5],
      [6, 8],
      [9, 11],
    ]);
  });

  test("weights that do not fill the pattern give no feet rather than wrong ones", () => {
    expect(alignFeet(hazaj, FEET, "base", "-===-===-=")).toBeNull();
    expect(alignFeet(hazaj, FEET, "finalShort", "-===-===-==")).toBeNull();
    expect(alignFeet(hazaj, FEET, "base", null)).toBeNull();
  });

  test("Hindi and zamzama are left null (#133)", () => {
    expect(
      alignFeet(metre("=(=)/=", ["faalun", "faalun"], "hindi"), FEET, "base", "==="),
    ).toBeNull();
    expect(
      alignFeet(metre("(=)=/=", ["faalun", "faalun"], "zamzama"), FEET, "base", "==="),
    ).toBeNull();
  });

  test("rubai metres are aligned like regular ones", () => {
    expect(
      spans(alignFeet(metre("=-=/==", ["failun", "faalun"], "rubai"), FEET, "base", "=-===")),
    ).toEqual([
      ["failun", 0, 2],
      ["faalun", 3, 4],
    ]);
  });
});
