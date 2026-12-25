// SPDX-License-Identifier: GPL-2.0-only
// #261: the bahrs by bahr and family, and what the details say of their feet.
// Checked against the committed catalogue TSV, read here on its own.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { readFeet, readMetres } from "@zihaf/data/catalogue";
import { metreModule } from "../integrations/metre-feet.ts";
import { catalogueDir, currentMetres, mayMix } from "../src/metres/catalogue.ts";
import {
  changedFeet,
  coupletFeet,
  findMetres,
  otherForms,
  rowsOf,
  sectionsOf,
} from "../src/taqti/metre-search.ts";
import type { Catalogue } from "../src/taqti/view.ts";

const file = (name: string): string => readFileSync(join(catalogueDir(), name), "utf8");
const metres = readMetres(file("metres.tsv")).filter((m) => m.supersededBy === null);
const made = metreModule(currentMetres(metres, readFeet(file("feet.tsv"))));
const cat: Catalogue = {
  ...made,
  metres: new Map(metres.map((m) => [m.id, { ...m, examples: [], variants: [...m.variants] }])),
};
interface Line {
  readonly id: string;
  readonly name: string;
  readonly family: string;
  readonly zihafat: string;
  readonly feet: readonly string[];
}
const lines: Line[] = file("metres.tsv")
  .trim()
  .split("\n")
  .slice(1)
  .map((r) => r.split("\t"))
  .filter((c) => c[17] === "")
  .map(([id = "", , , , name = "", , , family = "", zihafat = "", , feet = ""]) => ({
    id,
    name,
    family,
    zihafat,
    feet: feet.split("|"),
  }));
const all = lines.map((l) => l.id);
const line = (id: string): Line => lines.find((l) => l.id === id) as Line;
const TWIN = "hazaj-murabba-salim-2";

describe("FR-MTR-01, #261: one row for the forms of a bahr", () => {
  const rows = rowsOf(cat, all, null);
  test("every metre but the repeated entry is in exactly one row, with its family", () => {
    const listed = rows.flatMap((r) => r.forms);
    // The one entry that repeats another's name and weights is not shown twice.
    expect(listed.toSorted()).toEqual(all.filter((id) => id !== TWIN).toSorted());
    for (const r of rows) {
      expect(r.forms).toContain(r.id);
      const family = lines.filter((l) => l.family === line(r.id).family && l.id !== TWIN);
      expect([...r.forms]).toEqual(family.map((l) => l.id));
    }
  });
  test("a row shows the poem's form, else a common one, else the one that was found", () => {
    const family = "khafif-musaddas-makhbun-mahzuf";
    const row = (found: string[], now: string | null) =>
      rowsOf(cat, found, now).find((r) => r.forms.includes(family));
    expect(row(all, `${family}-maqtu-2`)?.id).toBe(`${family}-maqtu-2`);
    expect(row(all, null)?.id).toBe(family);
    expect(row([`${family}-maqtu`], null)?.id).toBe(`${family}-maqtu`);
    const matvi = rows.find((r) => r.forms.includes("rajaz-musamman-matvi"));
    expect(matvi?.id).toBe("rajaz-musamman-matvi-makhbun");
    expect(rowsOf(cat, [], null)).toEqual([]);
    // The poem's form is not put in a row that a search did not find.
    expect(rowsOf(cat, findMetres(cat, "hazaj"), family).some((r) => r.id === family)).toBe(false);
  });
  test("the repeated entry still has its row when the poem is in it", () => {
    expect(rowsOf(cat, all, TWIN).filter((r) => r.id === TWIN)).toHaveLength(1);
  });
  test("sections are one bahr each, and its basic form leads", () => {
    const sections = sectionsOf(cat, rows);
    expect(sections.flatMap((s) => s.rows).length).toBe(rows.length);
    expect(new Set(sections.map((s) => s.ur)).size).toBe(sections.length);
    let led = 0;
    for (const s of sections) {
      const basic = s.rows.map((r) => line(r.id).zihafat === "");
      expect(basic).toEqual(basic.toSorted((a, b) => Number(b) - Number(a)));
      if (basic[0]) led++;
      const names = new Set(s.rows.map((r) => line(r.id).name.split(" ")[0]));
      expect(names.size).toBe(1);
      expect(s.en).toMatch(/^[A-Z][a-z]+$/);
    }
    expect(led).toBe(20);
    expect(
      sections
        .map((s) => s.ur)
        .slice(-3)
        .toSorted(),
    ).toEqual(["رباعی", "بحرِ ہندی", "بحرِ زمزمہ"].toSorted());
  });
});

describe("#261: what the details say of the feet", () => {
  test("a couplet has twice the feet of a misra, and every metre of the catalogue has a count", () => {
    expect(coupletFeet(cat, "hazaj-musamman-salim")).toBe(8);
    expect(coupletFeet(cat, "khafif-musaddas-salim")).toBe(6);
    expect(coupletFeet(cat, "ramal-murabba-salim")).toBe(4);
    expect(coupletFeet(cat, "hazaj-musamman-salim-muzaaf")).toBe(16);
    expect(coupletFeet(cat, "nonesuch")).toBeNull();
    // Settled in #262.
    expect(coupletFeet(cat, "tavil-musamman-salim")).toBe(8);
    expect(coupletFeet(cat, "hindi-mutaqarib-musaddas-mahzuf")).toBe(6);
    expect(coupletFeet(cat, "hindi-mutaqarib-musaddas-mahzuf-muzaaf")).toBe(12);
    expect(all.filter((id) => coupletFeet(cat, id) === null)).toEqual([]);
  });
  test("a changed foot names the foot of the basic form in its place", () => {
    expect(changedFeet(cat, "hazaj-musamman-mahzuf")).toEqual([null, null, null, "mafaaiilun"]);
    expect(changedFeet(cat, "hazaj-musamman-salim")).toBeNull();
    // No basic form of that length in the catalogue.
    expect(changedFeet(cat, "mujtass-musaddas-makhbun")).toBeNull();
    let told = 0;
    for (const l of lines) {
      const changed = changedFeet(cat, l.id);
      if (!changed) continue;
      told++;
      const basic = changed.map((f, i) => f ?? l.feet[i]).join("|");
      const bahr = l.name.split(" ")[0];
      const from = lines.find((o) => o.zihafat === "" && o.feet.join("|") === basic);
      expect(from?.name.split(" ")[0]).toBe(bahr as string);
      expect(changed.some((f) => f !== null)).toBe(true);
    }
    expect(told).toBe(96);
  });
  test("each other form marks the feet that are not this one's", () => {
    const forms = otherForms(cat, "khafif-musaddas-makhbun-mahzuf");
    expect(forms.map((f) => f.differs)).toEqual([
      [true, false, false],
      [false, false, true],
      [true, false, true],
    ]);
    expect(otherForms(cat, "hazaj-musamman-salim")).toEqual([]);
  });
});

describe("C-08: forms are called mixable only by a published rule", () => {
  const of = (id: string) => metres.filter((m) => m.family === id);
  test("the rule finds a source for every family but رجز مطوی", () => {
    const families = new Set(lines.map((l) => l.family));
    const many = [...families].filter((f) => of(f).length > 1);
    expect(many.length).toBe(14);
    expect(many.filter((f) => !mayMix(of(f)))).toEqual(["rajaz-musamman-matvi"]);
    expect(cat.mixing).not.toContain("rajaz-musamman-matvi");
    expect(cat.mixing).toContain("khafif-musaddas-makhbun-mahzuf-maqtu");
    // A bahr with one form has nothing to mix.
    expect(cat.mixing).not.toContain("hazaj-musamman-salim");
  });
  test("two shorts may be one long where a syllable follows them, not at the end", () => {
    const [one] = of("hazaj-musamman-salim");
    const two = (...patterns: string[]) =>
      patterns.flatMap((pattern) => (one ? [{ ...one, pattern }] : []));
    expect(mayMix(two("=--=", "==="))).toBe(true);
    expect(mayMix(two("--==", "==="))).toBe(true);
    expect(mayMix(two("==--", "==="))).toBe(false);
    expect(mayMix(two("=-=-", "==="))).toBe(false);
  });
  test("a first syllable may be long or short in رمل and خفیف only", () => {
    const two = of("ramal-musaddas-makhbun");
    expect(mayMix(two)).toBe(true);
    expect(mayMix(two.map((m) => ({ ...m, nameUr: m.nameUr.replace("رمل", "ہزج") })))).toBe(false);
  });
});
