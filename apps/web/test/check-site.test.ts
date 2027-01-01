// SPDX-License-Identifier: GPL-2.0-only
// The built-site check (WP-WEB-01, FR-UI-01, QR-06): a good site passes and
// each kind of fault is reported.
import { describe, expect, test } from "bun:test";
import {
  checkSite,
  externalLoads,
  FILE_BUDGET,
  FILE_LIMIT,
  FONT_BUDGET,
  type SiteFile,
} from "../integrations/check-site.ts";
import { policyFor, withPolicy } from "../integrations/csp.ts";

const pair = (ur: string, en: string) =>
  `<span class="t" lang="ur" dir="rtl">${ur}</span><span class="t" lang="en" dir="ltr">${en}</span>`;
const page = (body: string, html = '<html lang="ur" dir="rtl">') =>
  `<!DOCTYPE html>${html}<head><link rel="stylesheet" href="/assets/a.css"></head><body>${body}</body></html>`;

function site(overrides: Partial<Record<string, Partial<SiteFile>>> = {}): SiteFile[] {
  const base: Record<string, SiteFile> = {
    "index.html": { path: "index.html", text: page(pair("زحاف", "Zihaf")), bytes: 100 },
    "404.html": { path: "404.html", text: page(pair("نہیں ملا", "Not found")), bytes: 100 },
    "help/index.html": {
      path: "help/index.html",
      text: page(pair("استعمال کا طریقہ", "How to use")),
      bytes: 100,
    },
    "about/index.html": {
      path: "about/index.html",
      text: page(pair("تعارف", "About")),
      bytes: 100,
    },
    "privacy/index.html": {
      path: "privacy/index.html",
      text: page(pair("رازداری", "Privacy")),
      bytes: 100,
    },
    "credits/index.html": {
      path: "credits/index.html",
      text: page(pair("اعتراف", "Credits")),
      bytes: 100,
    },
    "changelog/index.html": {
      path: "changelog/index.html",
      text: page(pair("نیا کیا ہے", "What's new")),
      bytes: 100,
    },
    "assets/a.css": { path: "assets/a.css", text: 'src: url("/assets/f.woff2")', bytes: 50 },
    "assets/f.woff2": { path: "assets/f.woff2", text: "", bytes: 1000 },
  };
  const out = { ...base };
  for (const [p, o] of Object.entries(overrides)) {
    if (o === undefined) delete out[p];
    else out[p] = { path: p, text: "", bytes: 0, ...base[p], ...o };
  }
  // The policy the build writes for these pages (WP-OPS-07; its own tests are csp.test.ts).
  if (!("_headers" in overrides)) {
    const pages = Object.values(out).filter((f) => f.path.endsWith(".html"));
    const text = withPolicy("", policyFor(pages.map((f) => f.text)));
    out["_headers"] = { path: "_headers", text, bytes: text.length };
  }
  return Object.values(out);
}

describe("WP-WEB-01 site check", () => {
  test("a good site passes", () => {
    expect(checkSite(site())).toEqual([]);
  });

  test("FR-UI-01: other attributes on <html> do not matter", () => {
    const text = page(pair("a", "b"), '<html class="x" dir="rtl" lang="ur" data-theme="y">');
    expect(checkSite(site({ "index.html": { text } }))).toEqual([]);
  });

  test("a missing required page is reported", () => {
    expect(checkSite(site({ "404.html": undefined }))).toEqual(["404.html: missing"]);
    expect(checkSite(site({ "privacy/index.html": undefined }))).toEqual([
      "privacy/index.html: missing",
    ]);
    expect(checkSite(site({ "credits/index.html": undefined }))).toEqual([
      "credits/index.html: missing",
    ]);
    expect(checkSite(site({ "changelog/index.html": undefined }))).toEqual([
      "changelog/index.html: missing",
    ]);
  });

  test("WP-WEB-07: no page names a commit, or every deploy would be announced as an update", () => {
    const link = `<a href="https://github.com/msaeedsaeedi/zihaf/commit/${"a1".repeat(20)}">${pair("a", "b")}</a>`;
    for (const path of ["index.html", "changelog/index.html"])
      expect(checkSite(site({ [path]: { text: page(link) } }))).toEqual([
        `${path}: names a commit, so every deploy would be announced as an update`,
      ]);
  });

  test("#254: a link to a page the site does not have is reported; a query is no part of it", () => {
    const at = (href: string) =>
      checkSite(site({ "index.html": { text: page(`<a href="${href}">${pair("a", "b")}</a>`) } }));
    for (const good of ["/", "/?mode=live", "/404.html#x", "https://example.org/metres/"])
      expect(at(good)).toEqual([]);
    expect(at("/metres/")).toEqual(["index.html: links to /metres/, which is not in the site"]);
  });

  test("WP-OPS-03: a missing icon or share picture is reported", () => {
    const head =
      '<link rel="icon" type="image/png" sizes="96x96" href="/i.png" /><meta property="og:image" content="https://zihaf.msaeedsaeedi.com/s.png" />';
    const files = { "index.html": { text: page(head + pair("a", "b")) } };
    expect(checkSite(site(files))).toEqual([
      "index.html: names /i.png, which is not in the site",
      "index.html: names /s.png, which is not in the site",
    ]);
    expect(checkSite(site({ ...files, "i.png": { bytes: 1 }, "s.png": { bytes: 1 } }))).toEqual([]);
    const away = page(
      '<meta property="og:image" content="https://a.example/s.png" />' + pair("a", "b"),
    );
    expect(checkSite(site({ "index.html": { text: away }, "s.png": { bytes: 1 } }))).toEqual([
      "index.html: names https://a.example/s.png, on another origin",
    ]);
  });

  test("WP-OPS-03: the canonical link loads nothing; any other link to elsewhere does", () => {
    expect(externalLoads('<link rel="canonical" href="https://a.example/" />')).toEqual([]);
    for (const bad of [
      '<link rel="canonical stylesheet" href="https://a.example/" />',
      '<link rel="canonical" rel="stylesheet" href="https://a.example/" />',
      '<link rel="icon" href="https://a.example/i.png" />',
    ])
      expect(externalLoads(bad)).toHaveLength(1);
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

  test("§10: anything loaded from another origin is reported", () => {
    const cases: [string, string][] = [
      ["assets/a.css", 'src: url("https://fonts.gstatic.com/x.woff2")'],
      ["assets/a.css", "src: url(//fonts.example/x.woff2)"],
      ["assets/a.css", "@import 'https://example.org/a.css';"],
      ["assets/a.css", '@import url("https://example.org/a.css");'],
      ["assets/c.js", 'const m = await import("https://cdn.example/x.js");'],
      ["assets/c.js", 'import { x } from "https://cdn.example/x.js";'],
      ["assets/c.js", "fetch(`https://api.example/x`)"],
      // A script added from code.
      ["assets/c.js", 's.src = "https://cdn.example/x.js";'],
      ["assets/c.js", "s.src='https://challenges.cloudflare.com/other.js'"],
      ["index.html", page(pair("a", "b") + '<script src="https://cdn.example/x.js"></script>')],
      ["index.html", page(pair("a", "b") + "<script src='https://cdn.example/x.js'></script>")],
      ["index.html", page(pair("a", "b") + "<script src=https://cdn.example/x.js></script>")],
      ["index.html", page(pair("a", "b") + '<link rel="stylesheet" href="//cdn.example/x.css">')],
      ["index.html", page(pair("a", "b") + '<iframe src="https://example.org/"></iframe>')],
      ["index.html", page(pair("a", "b") + '<img srcset="https://example.org/a.png 2x">')],
      ["index.html", page(pair("a", "b") + '<object data="https://example.org/a.swf"></object>')],
      ["index.html", page(pair("a", "b") + '<video poster="https://example.org/a.png"></video>')],
    ];
    for (const [path, text] of cases) {
      const p = checkSite(site({ [path]: { text } }));
      // `@import url(…)` is both an import and a url(), so it may be reported twice.
      expect({ text, found: p.length > 0 }).toEqual({ text, found: true });
      for (const line of p) expect(line).toStartWith(`${path}: loads from another origin`);
    }
  });

  test("FR-REP-01: the one allowed load is Turnstile's script, for the report form", () => {
    const turnstile = "https://challenges.cloudflare.com/turnstile/v0/api.js";
    // Only from code: a tag in a page is still reported.
    expect(externalLoads(`<script src="${turnstile}"></script>`)).not.toEqual([]);
    // Allowing it does not hide another load after it.
    expect(
      externalLoads(`a.src = "${turnstile}"; b.src = "https://cdn.example/x.js";`),
    ).not.toEqual([]);
    expect(
      externalLoads(
        's.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";',
      ),
    ).toEqual([]);
    expect(
      externalLoads('s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js.evil.test/x";'),
    ).not.toEqual([]);
  });

  test("same-origin loads and XML namespaces are not other-origin loads", () => {
    const text = page(
      pair("a", "b") +
        '<script type="module" src="/assets/c.js"></script><svg xmlns="http://www.w3.org/2000/svg"></svg>',
    );
    expect(checkSite(site({ "index.html": { text } }))).toEqual([]);
    expect(
      externalLoads('import("/assets/x.js"); url(./f.woff2) "https://example.org" in a string'),
    ).toEqual([]);
  });

  test("a link to another site is not a load", () => {
    const text = page(pair("a", "b") + '<a href="https://github.com/msaeedsaeedi/zihaf">x</a>');
    expect(checkSite(site({ "index.html": { text } }))).toEqual([]);
  });

  test("QR-06: fonts over 350 KB, or no fonts, are reported", () => {
    expect(checkSite(site({ "assets/f.woff2": { bytes: FONT_BUDGET } }))).toEqual([]);
    expect(checkSite(site({ "assets/f.woff2": { bytes: FONT_BUDGET + 1 } }))).toEqual([
      `fonts are ${FONT_BUDGET + 1} bytes, over QR-06's ${FONT_BUDGET}`,
    ]);
    expect(checkSite(site({ "assets/f.woff2": undefined }))).toEqual([
      "no .woff2 fonts in the build",
    ]);
  });

  test("QR-15: more than 400 files, or a file over 25 MiB, is reported", () => {
    const filler = (n: number): SiteFile[] =>
      Array.from({ length: n }, (_, i) => ({ path: `artefacts/f${i}.bin`, text: "", bytes: 1 }));
    const base = site();
    expect(checkSite([...base, ...filler(FILE_BUDGET - base.length)])).toEqual([]);
    expect(checkSite([...base, ...filler(FILE_BUDGET - base.length + 1)])).toEqual([
      `${FILE_BUDGET + 1} files, over the budget of ${FILE_BUDGET} (QR-15)`,
    ]);
    const big: SiteFile = { path: "artefacts/big.bin", text: "", bytes: FILE_LIMIT + 1 };
    expect(checkSite([...base, { ...big, bytes: FILE_LIMIT }])).toEqual([]);
    expect(checkSite([...base, big])).toEqual([
      `artefacts/big.bin: ${FILE_LIMIT + 1} bytes, over Workers' 25 MiB limit`,
    ]);
  });
});
