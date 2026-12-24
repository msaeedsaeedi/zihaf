// SPDX-License-Identifier: GPL-2.0-only
// FR-MTR-01 (WP-WEB-05): one page per catalogue entry, every required field
// present, and a missing one fails the build. Checked against the committed
// catalogue TSVs, read independently of the page model.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { siteProblems } from "../integrations/data-artefacts.ts";
import { pinAfterLink } from "../src/taqti/model.ts";
import { type Metre, readFeet, readMetres } from "@zihaf/data/catalogue";
import {
  builtPageProblems,
  catalogueDir,
  loadMetrePages,
  metrePages,
  pageProblems,
} from "../src/metres/catalogue.ts";

const metres = readMetres(readFileSync(join(catalogueDir(), "metres.tsv"), "utf8"));
const feet = readFeet(readFileSync(join(catalogueDir(), "feet.tsv"), "utf8"));
// A superseded entry (17th column) has no page: the entry that stands has its name as an alias.
const rows = readFileSync(join(catalogueDir(), "metres.tsv"), "utf8")
  .trim()
  .split("\n")
  .slice(1)
  .filter((r) => r.split("\t")[16] === "");

describe("FR-MTR-01: the metre pages", () => {
  test("one page per current catalogue row, in order, with the row's names and pattern", () => {
    const pages = loadMetrePages();
    expect(pages.length).toBe(rows.length);
    expect(new Set(pages.map((p) => p.id)).size).toBe(rows.length);
    rows.forEach((row, i) => {
      const c = row.split("\t");
      const p = pages[i];
      // Columns: id, legacy_index, legacy_id, group, name_ur, name_en, ..., pattern (13th).
      expect([p?.id, p?.group, p?.nameUr, p?.nameEn, p?.pattern]).toEqual([
        c[0],
        c[3],
        c[4],
        c[5],
        c[12],
      ]);
    });
  });

  test("each foot's pattern, in order, spells the metre's pattern", () => {
    for (const p of loadMetrePages())
      expect(p.feet.map((f) => f.pattern).join("")).toBe(p.pattern.replace(/[/+]/g, ""));
  });

  test("a family's members link each other, and the family is its first metre", () => {
    const pages = loadMetrePages();
    const byId = new Map(pages.map((p) => [p.id, p]));
    let linked = 0;
    for (const p of pages) {
      // The first row of the family in the TSV, read independently.
      const first = rows.map((r) => r.split("\t")).find((c) => c[7] === p.family.id)?.[0];
      expect(p.family.id).toBe(first as string);
      expect(byId.get(p.family.id)?.family.id).toBe(p.family.id);
      for (const r of p.related) {
        expect(byId.get(r.id)?.related.map((x) => x.id)).toContain(p.id);
        linked++;
      }
    }
    expect(linked).toBeGreaterThan(0);
  });

  test("data sanity: only entries named salim list no zihafat; no page has examples yet (#148)", () => {
    const pages = loadMetrePages();
    expect(pages.filter((p) => p.zihafat.length === 0).every((p) => p.id.includes("salim"))).toBe(
      true,
    );
    expect(pages.some((p) => p.zihafat.length > 0)).toBe(true);
    expect(pages.every((p) => p.examples.length === 0)).toBe(true);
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
      [{ id: "Bad Id" }, "id is not a page path"],
      [{ id: "hazaj-musamman-mahzuf", zihafat: [] }, "no zihafat"],
    ] as const) {
      expect(pageProblems(broken(over), feet).join("\n")).toContain(says);
      expect(() => metrePages(broken(over), feet)).toThrow(says);
    }
    expect(pageProblems([...metres, first], feet)).toContain(`${first.id}: two entries`);
    expect(pageProblems(metres, feet)).toEqual([]);
  });

  test("the built site has exactly one page per entry and the index", () => {
    const ids = metres.map((m) => m.id);
    const paths = [
      "index.html",
      "metres/index.html",
      ...ids.map((id) => `metres/${id}/index.html`),
    ];
    expect(builtPageProblems(paths, ids)).toEqual([]);
    expect(
      builtPageProblems(
        paths.filter((p) => p !== `metres/${ids[0]}/index.html`),
        ids,
      ),
    ).toEqual([`metres/${ids[0]}/: no page`]);
    expect(builtPageProblems([...paths, "metres/extra/index.html"], ids)).toEqual([
      "metres/extra/: no catalogue entry",
    ]);
    expect(
      builtPageProblems(
        paths.filter((p) => p !== "metres/index.html"),
        ids,
      ),
    ).toEqual(["metres/index.html: missing"]);
  });

  test("the build's own check fails a site that is missing a metre page", async () => {
    const out = await mkdtemp(join(tmpdir(), "zihaf-site-"));
    try {
      const ids = metres.map((m) => m.id);
      await mkdir(join(out, "metres"), { recursive: true });
      await writeFile(join(out, "metres", "index.html"), "");
      for (const id of ids.slice(1)) {
        await mkdir(join(out, "metres", id), { recursive: true });
        await writeFile(join(out, "metres", id, "index.html"), "");
      }
      const { problems } = await siteProblems(out, ids);
      expect(problems).toContain(`metres/${ids[0]}/: no page`);
      expect(problems.filter((p) => p.endsWith(": no page"))).toEqual([
        `metres/${ids[0]}/: no page`,
      ]);
    } finally {
      await rm(out, { recursive: true });
    }
  });
});

describe("WP-WEB-05: the scan-in-this-metre link", () => {
  test("pins a metre the catalogue has; leaves the user's pin for one it does not", () => {
    const known = new Set(["a", "b"]);
    expect(pinAfterLink("b", "a", known)).toBe("b");
    expect(pinAfterLink("b", null, known)).toBe("b");
    expect(pinAfterLink("bogus", "a", known)).toBe("a");
    expect(pinAfterLink("bogus", null, known)).toBeNull();
    // The bahr of the user's own is no page's: a link cannot name it (R-RNK-061).
    expect(pinAfterLink("own", "own:fail", new Set(["own"]))).toBe("own:fail");
  });
});
