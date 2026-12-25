// SPDX-License-Identifier: GPL-2.0-only
// FR-MTR-01 (WP-WEB-05, #254): every catalogue entry's details are in the page,
// and a missing field fails the build. Checked against the committed catalogue
// TSVs, read independently of the module the page is given.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { type Metre, readFeet, readMetres } from "@zihaf/data/catalogue";
import { metreModule } from "../integrations/metre-feet.ts";
import { catalogueDir, catalogueProblems, currentMetres } from "../src/metres/catalogue.ts";
import { familyOf, findMetres, footWeights } from "../src/taqti/metre-search.ts";
import type { Catalogue } from "../src/taqti/view.ts";

const file = (name: string): string => readFileSync(join(catalogueDir(), name), "utf8");
const metres = readMetres(file("metres.tsv"));
const feet = readFeet(file("feet.tsv"));
// Columns: id 1, name_ur 5, name_en 6, aliases 7, family 8, feet 11, pattern 13.
// A superseded entry (18th column) is known by the name of the one that stands.
const rows = file("metres.tsv")
  .trim()
  .split("\n")
  .slice(1)
  .map((r) => r.split("\t"))
  .filter((c) => c[17] === "");
const made = metreModule(currentMetres(metres, feet));
const cat: Catalogue = {
  ...made,
  metres: new Map(
    metres
      .filter((m) => m.supersededBy === null)
      .map((m) => [m.id, { ...m, examples: [], variants: [...m.variants] }]),
  ),
};

describe("FR-MTR-01: the details of a bahr", () => {
  test("every current row has its feet, named in both languages, and its other names", () => {
    expect(Object.keys(made.feet)).toEqual(rows.map((c) => c[0] as string));
    let others = 0;
    for (const c of rows) {
      const id = c[0] as string;
      expect(made.feet[id]?.join("|")).toBe(c[10] as string);
      for (const f of made.feet[id] ?? []) {
        expect(made.names[f]?.every((n) => n.trim() !== "")).toBe(true);
      }
      expect((made.aliases[id] ?? []).join("|")).toBe(c[6] as string);
      if (made.aliases[id]) others++;
    }
    expect(others).toBeGreaterThan(0);
  });
  test("each foot stands with its own weights, as feet.tsv has them", () => {
    const patterns = new Map(feet.map((f) => [f.id, f.pattern]));
    for (const c of rows) {
      const shown = footWeights(cat, c[0] as string);
      expect(shown.map((f) => f.id)).toEqual((c[10] as string).split("|"));
      for (const f of shown) expect(f.pattern).toBe(patterns.get(f.id) as string);
    }
  });
  test("a bahr's family is the other rows of the TSV with its family, from every member", () => {
    let families = 0;
    for (const c of rows) {
      const want = rows.filter((o) => o[7] === c[7] && o[0] !== c[0]).map((o) => o[0] as string);
      expect(familyOf(cat, c[0] as string)).toEqual(want);
      if (want.length > 0) families++;
    }
    expect(families).toBeGreaterThan(0);
    expect(familyOf(cat, "own")).toEqual([]);
  });
  test("a bahr is found by its other name", () => {
    const [row] = rows.filter((c) => c[6] !== "");
    const [id = "", name = ""] = [row?.[0], row?.[6]?.split("|")[0]];
    expect(name).not.toBe("");
    expect(findMetres(cat, name)).toContain(id);
    expect(findMetres({ ...cat, aliases: {} }, name)).not.toContain(id);
  });
  test("a missing field fails the build, naming the entry and the field", () => {
    const first = metres[0] as Metre;
    const broken = (over: Partial<Metre>) => [{ ...first, ...over }, ...metres.slice(1)];
    for (const [over, says] of [
      [{ nameUr: "" }, "no name_ur"],
      [{ nameEn: " " }, "no name_en"],
      [{ pattern: "" }, "no pattern"],
      [{ feet: [] }, "no feet"],
      [{ feet: ["nonesuch"] }, "no foot nonesuch"],
      [{ family: "nonesuch" }, "no family metre nonesuch"],
      [{ id: "Bad Id" }, "not an id"],
      [{ id: "hazaj-musamman-mahzuf", zihafat: [] }, "no zihafat"],
    ] as const) {
      expect(catalogueProblems(broken(over), feet).join("\n")).toContain(says);
      expect(() => currentMetres(broken(over), feet)).toThrow(says);
    }
    expect(catalogueProblems([...metres, first], feet)).toContain(`${first.id}: two entries`);
    expect(catalogueProblems(metres, feet)).toEqual([]);
  });
});
