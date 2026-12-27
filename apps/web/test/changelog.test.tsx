// SPDX-License-Identifier: GPL-2.0-only
// The what's new page (WP-OPS-03): dated entries a poet can read, newest
// first, and the version of the site it was built with.
import { describe, expect, test } from "bun:test";
import { renderToString } from "react-dom/server";
import { Changelog, ENTRIES } from "../src/pages/Changelog.tsx";
import { Footer } from "../src/pages/frame.tsx";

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
    const html = renderToString(<Changelog commit={null} />);
    expect(html).toContain("13 December 2026");
    expect(html).toContain("۱۳ دسمبر، ۲۰۲۶");
    expect(html.match(/<h2>/g)?.length).toBe(ENTRIES.length + 1);
    for (const { changes } of ENTRIES)
      for (const c of changes) expect(html).toContain(renderToString(<>{c.en}</>));
  });

  test("names the commit it was built from and links to version.json", () => {
    const html = renderToString(<Changelog commit={COMMIT} />);
    expect(html).toContain(`href="https://github.com/msaeedsaeedi/zihaf/commit/${COMMIT}"`);
    expect(html).toContain(">869fc58<");
    expect(html).toContain('href="/version.json"');
  });

  test("a build with no commit, or a malformed one, names none", () => {
    for (const commit of [null, "", "main", '"><script>']) {
      const html = renderToString(<Changelog commit={commit} />);
      expect(html).not.toContain("/commit/");
      expect(html).toContain('href="/version.json"');
    }
  });

  test("the footer links to it in place of the data version", () => {
    const footer = renderToString(<Footer />);
    expect(footer).toContain('href="/changelog/"');
    expect(footer).not.toContain("version.json");
  });
});
