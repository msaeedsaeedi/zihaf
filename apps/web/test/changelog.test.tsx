// SPDX-License-Identifier: GPL-2.0-only
// The what's new page (WP-OPS-03): dated entries a poet can read, newest
// first, and the version of the site it was built with.
import { describe, expect, test } from "bun:test";
import { renderToString } from "react-dom/server";
import { showBuilt } from "../src/client/built.ts";
import { Changelog, ENTRIES } from "../src/pages/Changelog.tsx";
import { Footer } from "../src/pages/frame.tsx";

/** The page's sentence, as far as the script touches it. */
function sentence() {
  const a = { textContent: "", href: "" };
  return { a, p: { hidden: true, querySelector: () => a } };
}

const COMMIT = "869fc583f8356558b708323601167f6c0a6c6716";

describe("WP-OPS-03 what's new page", () => {
  test("each date is a real day, once, newest first, with something under it", () => {
    const dates = ENTRIES.map((e) => e.date);
    expect(dates.length).toBeGreaterThan(0);
    for (const d of dates) expect(new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10)).toBe(d);
    expect(dates).toEqual([...new Set(dates)].sort().reverse());
    for (const e of ENTRIES) expect(e.changes.length).toBeGreaterThan(0);
  });

  test("is written for poets: no issue numbers, rule IDs, commit types or code", () => {
    for (const { changes } of ENTRIES)
      for (const { ur, en } of changes) {
        expect(ur).toMatch(/[؀-ۿ].*۔$/);
        expect(en).toMatch(/^[A-Z].*\.$/);
        for (const text of [ur, en])
          expect(text).not.toMatch(
            /#\d|\b(?:R|FR|QR|WP|ADR)-[A-Z\d]|\b(?:feat|fix|perf|refactor|docs)\b[(:]|`|·/,
          );
      }
  });

  test("shows each date in words, in both languages, over its changes", () => {
    const html = renderToString(<Changelog />);
    expect(html).toContain("13 December 2026");
    expect(html).toContain("۱۳ دسمبر، ۲۰۲۶");
    expect(html.match(/<h2>/g)?.length).toBe(ENTRIES.length + 1);
    for (const { changes } of ENTRIES)
      for (const c of changes) expect(html).toContain(renderToString(<>{c.en}</>));
  });

  test("the built page links to version.json and keeps the commit's sentence hidden until it is known", () => {
    const html = renderToString(<Changelog />);
    expect(html).toContain('href="/version.json"');
    expect(html).toMatch(/<p id="built" hidden="">/);
    expect(html).not.toMatch(/[0-9a-f]{40}/);
  });

  test("in the browser it names the commit version.json gives", async () => {
    const { p, a } = sentence();
    await showBuilt(p, async () => ({ lexicon: {}, commit: COMMIT }));
    expect(p.hidden).toBe(false);
    expect(a.textContent).toBe("869fc58");
    expect(a.href).toBe(`https://github.com/msaeedsaeedi/zihaf/commit/${COMMIT}`);
  });

  test("with no commit, a malformed one, or no network the sentence stays hidden", async () => {
    const bad: (() => Promise<unknown>)[] = [
      async () => ({}),
      async () => null,
      async () => ({ commit: "main" }),
      async () => ({ commit: '"><script>' }),
      async () => ({ commit: 7 }),
      () => Promise.reject(new Error("offline")),
    ];
    for (const manifest of bad) {
      const { p, a } = sentence();
      await showBuilt(p, manifest);
      expect([p.hidden, a.textContent, a.href]).toEqual([true, "", ""]);
    }
  });

  test("the footer links to it in place of the data version", () => {
    const footer = renderToString(<Footer />);
    expect(footer).toContain('href="/changelog/"');
    expect(footer).not.toContain("version.json");
  });
});
