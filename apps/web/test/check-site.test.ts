// SPDX-License-Identifier: GPL-2.0-only
// The built-site check (WP-WEB-01, FR-UI-01, QR-06): a good site passes and
// each kind of fault is reported.
import { describe, expect, test } from "bun:test";
import { checkSite, FONT_BUDGET, type SiteFile } from "../scripts/check-site.ts";

const pair = (ur: string, en: string) =>
  `<span class="t" lang="ur" dir="rtl">${ur}</span><span class="t" lang="en" dir="ltr">${en}</span>`;
const page = (body: string, html = '<html lang="ur" dir="rtl">') =>
  `<!DOCTYPE html>${html}<head><link rel="stylesheet" href="/_astro/a.css"></head><body>${body}</body></html>`;

function site(overrides: Partial<Record<string, Partial<SiteFile>>> = {}): SiteFile[] {
  const base: Record<string, SiteFile> = {
    "index.html": { path: "index.html", text: page(pair("زحاف", "Zihaf")), bytes: 100 },
    "404.html": { path: "404.html", text: page(pair("نہیں ملا", "Not found")), bytes: 100 },
    "_astro/a.css": { path: "_astro/a.css", text: 'src: url("/_astro/f.woff2")', bytes: 50 },
    "_astro/f.woff2": { path: "_astro/f.woff2", text: "", bytes: 1000 },
  };
  const out = { ...base };
  for (const [p, o] of Object.entries(overrides)) {
    if (o === undefined) delete out[p];
    else out[p] = { path: p, text: "", bytes: 0, ...base[p], ...o };
  }
  return Object.values(out);
}

describe("WP-WEB-01 site check", () => {
  test("a good site passes", () => {
    expect(checkSite(site())).toEqual([]);
  });

  test("a missing required page is reported", () => {
    expect(checkSite(site({ "404.html": undefined }))).toEqual(["404.html: missing"]);
  });

  test("FR-UI-01: a page not opening in Urdu, right to left, is reported", () => {
    const p = checkSite(
      site({ "index.html": { text: page(pair("a", "b"), '<html lang="en" dir="ltr">') } }),
    );
    expect(p).toEqual(['index.html: <html> is not lang="ur" dir="rtl"']);
  });

  test("FR-UI-01: a string in one language only is reported", () => {
    const text = page(`<span class="t" lang="ur" dir="rtl">زحاف</span>`);
    expect(checkSite(site({ "index.html": { text } }))).toEqual([
      "index.html: UI strings are not in pairs",
    ]);
  });

  test("FR-UI-01: a pair in the wrong order, wrong direction or empty is reported", () => {
    const swapped = page(
      `<span class="t" lang="en" dir="ltr">Zihaf</span><span class="t" lang="ur" dir="rtl">زحاف</span>`,
    );
    expect(checkSite(site({ "index.html": { text: swapped } }))).toEqual([
      "index.html: string 0 is en, expected ur",
      "index.html: string 1 is ur, expected en",
    ]);
    const badDir = page(
      `<span class="t" lang="ur" dir="ltr">زحاف</span><span class="t" lang="en" dir="ltr">Zihaf</span>`,
    );
    expect(checkSite(site({ "index.html": { text: badDir } }))).toEqual([
      'index.html: string 0 (ur) has dir="ltr"',
    ]);
    expect(checkSite(site({ "index.html": { text: page(pair("زحاف", " ")) } }))).toEqual([
      "index.html: string 1 (en) is empty",
    ]);
  });

  test("a page with no UI strings is reported", () => {
    expect(checkSite(site({ "index.html": { text: page("<p>x</p>") } }))).toEqual([
      "index.html: no UI strings",
    ]);
  });

  test("§10: fonts, styles or scripts from another origin are reported", () => {
    const cases: [string, string][] = [
      ["_astro/a.css", 'src: url("https://fonts.gstatic.com/x.woff2")'],
      ["_astro/a.css", "@import 'https://example.org/a.css';"],
      ["index.html", page(pair("a", "b") + '<script src="https://cdn.example/x.js"></script>')],
      ["index.html", page(pair("a", "b") + '<link rel="stylesheet" href="//cdn.example/x.css">')],
    ];
    for (const [path, text] of cases) {
      const p = checkSite(site({ [path]: { text } }));
      expect(p).toHaveLength(1);
      expect(p[0]).toStartWith(`${path}: loads from another origin`);
    }
  });

  test("a link to another site is not a load", () => {
    const text = page(pair("a", "b") + '<a href="https://github.com/msaeedsaeedi/zihaf">x</a>');
    expect(checkSite(site({ "index.html": { text } }))).toEqual([]);
  });

  test("QR-06: fonts over 350 KB, or no fonts, are reported", () => {
    expect(checkSite(site({ "_astro/f.woff2": { bytes: FONT_BUDGET } }))).toEqual([]);
    expect(checkSite(site({ "_astro/f.woff2": { bytes: FONT_BUDGET + 1 } }))).toEqual([
      `fonts are ${FONT_BUDGET + 1} bytes, over QR-06's ${FONT_BUDGET}`,
    ]);
    expect(checkSite(site({ "_astro/f.woff2": undefined }))).toEqual([
      "no .woff2 fonts in the build",
    ]);
  });
});
