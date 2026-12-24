// SPDX-License-Identifier: GPL-2.0-only
// The pages the build writes (ADR-043): each entry gets every file it needs,
// and every page passes the site's own check before a browser sees it.
import { describe, expect, test } from "bun:test";
import type { Rolldown } from "vite";
import { HASHED_FILE } from "../integrations/data-artefacts.ts";
import { assetsOf, documentOf } from "../integrations/static-pages.ts";
import { BEFORE } from "../src/prefs.ts";
import { toolAfter } from "../src/ui/Toolbar.tsx";
import { verseSize } from "../src/taqti/verse-size.ts";

const chunk = (fileName: string, o: object) => ({
  type: "chunk",
  fileName,
  name: "",
  isEntry: false,
  imports: [],
  dynamicImports: [],
  viteMetadata: { importedCss: new Set<string>() },
  ...o,
});
const OUTPUT = {
  output: [
    chunk("assets/home.js", {
      name: "home",
      isEntry: true,
      imports: ["assets/shared.js", "assets/icons.js"],
    }),
    chunk("assets/page.js", { name: "page", isEntry: true, imports: ["assets/shared.js"] }),
    chunk("assets/shared.js", {
      // Chunks may import each other in a ring.
      imports: ["assets/icons.js"],
      viteMetadata: { importedCss: new Set(["assets/index.css"]) },
    }),
    chunk("assets/icons.js", { imports: ["assets/shared.js"] }),
    { type: "asset", fileName: "assets/index.css" },
  ],
} as unknown as Rolldown.RolldownOutput;

describe("ADR-043: what a page loads", () => {
  test("its script, every script that needs, and their styles once each", () => {
    expect(assetsOf(OUTPUT, "home")).toEqual({
      script: "assets/home.js",
      imports: ["assets/shared.js", "assets/icons.js"],
      styles: ["assets/index.css"],
    });
    expect(assetsOf(OUTPUT, "page").script).toBe("assets/page.js");
  });
  test("an entry the build lacks is an error, not a page without a script", () => {
    expect(() => assetsOf({ output: [] } as unknown as Rolldown.RolldownOutput, "home")).toThrow(
      "no home entry",
    );
  });
  test("the stored language and theme are set before the page is drawn", () => {
    const html = documentOf(
      { file: "index.html", title: "T", entry: "home", before: BEFORE, body: "<p>b</p>" },
      { script: "assets/a.js", imports: ["assets/b.js"], styles: ["assets/c.css"] },
    );
    const at = (x: string) => html.indexOf(x);
    expect(html.startsWith('<!doctype html>\n<html lang="ur" dir="rtl">')).toBe(true);
    expect(at("zihaf.lang")).toBeGreaterThan(0);
    expect(at("zihaf.lang")).toBeLessThan(at('rel="stylesheet"'));
    expect(at('href="/assets/b.js"')).toBeLessThan(at('src="/assets/a.js"'));
  });
});

test("ADR-043: the files of the site before the move are still kept through a deploy", () => {
  for (const f of ["assets/home-Dkh8.js", "_astro/hoisted.B1x.js", "artefacts/lexicon.e5a1.bin"])
    expect(f).toMatch(HASHED_FILE);
  for (const f of ["index.html", "assets/..", "assets/a/b.js", "../assets/a.js", "metres/x.html"])
    expect(f).not.toMatch(HASHED_FILE);
});

test("ADR-042: the verse is as large as its longest misra allows, within limits", () => {
  // 20 em of text in 400 px: 91% of the 388 px left for it.
  expect(verseSize(20, 400, true) * 20).toBeCloseTo(388 * 0.91, 5);
  expect([verseSize(5, 640, false), verseSize(5, 380, true)]).toEqual([31, 23]);
  expect(verseSize(60, 280, true)).toBe(16);
});

test("#142: the arrow keys go round the tools in reading order, and other keys are left alone", () => {
  expect([toolAfter("ArrowLeft", 0, 3, true), toolAfter("ArrowLeft", 2, 3, true)]).toEqual([1, 0]);
  expect([toolAfter("ArrowLeft", 0, 3, false), toolAfter("ArrowRight", 0, 3, false)]).toEqual([
    2, 1,
  ]);
  expect([toolAfter("Home", 2, 3, true), toolAfter("End", 0, 3, true)]).toEqual([0, 2]);
  expect([toolAfter("Enter", 0, 3, true), toolAfter("ArrowLeft", 0, 0, true)]).toEqual([
    null,
    null,
  ]);
});
