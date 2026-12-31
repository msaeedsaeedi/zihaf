// SPDX-License-Identifier: GPL-2.0-only
// The what's new page (WP-OPS-03): dated entries a poet can read, newest
// first, and the version of the site it was built with.
import { describe, expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { renderToString } from "react-dom/server";
import { CHANGELOG_DIR, readChangelog } from "../integrations/changelog.ts";
import { showBuilt } from "../src/client/built.ts";
import { Changelog } from "../src/pages/Changelog.tsx";
import { Footer } from "../src/pages/frame.tsx";

const DAYS = await readChangelog(CHANGELOG_DIR);

/** What reading a folder with these files gives. */
async function reading(files: Readonly<Record<string, string>>) {
  const dir = await mkdtemp(join(tmpdir(), "zihaf-changelog-"));
  try {
    for (const [name, text] of Object.entries(files)) await writeFile(join(dir, name), text);
    return await readChangelog(dir);
  } finally {
    await rm(dir, { recursive: true });
  }
}
const LINE = { ur: "ایک۔", en: "One." };
const ONE = JSON.stringify([LINE]);

/** The page's sentence, as far as the script touches it. */
function sentence() {
  const a = { textContent: "", href: "" };
  return { a, p: { hidden: true } };
}

const COMMIT = "869fc583f8356558b708323601167f6c0a6c6716";

describe("WP-OPS-03 what's new page", () => {
  test("reads one file per day, newest first", async () => {
    expect(await reading({ "2026-12-31.json": ONE, "2027-01-02.json": ONE })).toEqual([
      { date: "2027-01-02", changes: [LINE] },
      { date: "2026-12-31", changes: [LINE] },
    ]);
    expect(DAYS.length).toBeGreaterThan(0);
  });

  test("a file that is not a day's list of changes stops the build, and is named", async () => {
    const bad: Readonly<Record<string, string>> = {
      "2026-02-30.json": ONE,
      "2026-1-2.json": ONE,
      "notes.md": "x",
      "2026-12-01.json": "[",
      "2026-12-02.json": "[]",
      "2026-12-03.json": JSON.stringify([{ ur: "ایک۔" }]),
      "2026-12-04.json": JSON.stringify([{ ...LINE, en: " " }]),
      "2026-12-05.json": JSON.stringify([{ ...LINE, note: "x" }]),
      "2026-12-06.json": JSON.stringify(LINE),
    };
    for (const [name, text] of Object.entries(bad))
      expect(await reading({ [name]: text }).catch(String)).toContain(`changelog: ${name}`);
    expect(await reading({}).catch(String)).toContain("no changelog files");
  });

  test("is written for poets: no issue numbers, rule IDs, commit types or code", () => {
    for (const { changes } of DAYS)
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
    const html = renderToString(<Changelog days={DAYS} />);
    expect(html).toContain("13 December 2026");
    expect(html).toContain("۱۳ دسمبر، ۲۰۲۶");
    expect(html.match(/<h2>/g)?.length).toBe(DAYS.length + 1);
    for (const { changes } of DAYS)
      for (const c of changes) expect(html).toContain(renderToString(<>{c.en}</>));
  });

  test("the built page links to version.json and keeps the commit's sentence hidden until it is known", () => {
    const html = renderToString(<Changelog days={DAYS} />);
    expect(html).toContain('href="/version.json"');
    expect(html).toMatch(/<p id="built" hidden="">/);
    expect(html).not.toMatch(/[0-9a-f]{40}/);
  });

  test("in the browser it names the commit version.json gives", async () => {
    const { p, a } = sentence();
    await showBuilt(p, a, async () => ({ lexicon: {}, commit: COMMIT }));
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
      await showBuilt(p, a, manifest);
      expect([p.hidden, a.textContent, a.href]).toEqual([true, "", ""]);
    }
  });

  test("the footer links to it in place of the data version", () => {
    const footer = renderToString(<Footer />);
    expect(footer).toContain('href="/changelog/"');
    expect(footer).not.toContain("version.json");
  });
});
