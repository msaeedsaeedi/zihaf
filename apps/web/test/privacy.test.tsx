// SPDX-License-Identifier: GPL-2.0-only
// The privacy and credits pages (WP-OPS-03). The policy states the table in
// §10 "Privacy": each row of that table has a section, read from the
// document itself, and the policy's numbers are the code's. The credits
// page lists every package the build says its scripts carry.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToString } from "react-dom/server";
import type { Rolldown } from "vite";
import { fontLicences, licencesOf, licencesText } from "../integrations/static-pages.ts";
import { messages } from "../src/i18n/messages.ts";
import { Credits, groupPackages } from "../src/pages/Credits.tsx";
import { Footer } from "../src/pages/frame.tsx";
import { Privacy, PRIVACY, PRIVACY_ROWS, UPDATED } from "../src/pages/Privacy.tsx";

const ROOT = join(import.meta.dir, "..", "..", "..");
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");

/** The rows of the table under "## Privacy" in §10: first cell and rule. */
function tableRows(): { data: string; rule: string }[] {
  const doc = read("docs/chapters/10-crosscutting.md");
  const start = doc.indexOf("## Privacy");
  const end = doc.indexOf("\n## ", start + 1);
  if (start < 0 || end < 0) throw new Error("no Privacy section in §10");
  return doc
    .slice(start, end)
    .split("\n")
    .filter((l) => l.startsWith("| ") && !l.startsWith("| Data ") && !/^\|[-| ]+\|$/.test(l))
    .map((l) => {
      const cells = l.split("|").map((c) => c.trim());
      return { data: cells[1] ?? "", rule: cells[3] ?? "" };
    });
}

const policy = PRIVACY.flatMap((s) => s.paras.flat());
const en = policy.map((w) => w.en).join(" ");
const ur = policy.map((w) => w.ur).join(" ");
const urDigits = (n: number) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)] ?? d);

describe("WP-OPS-03 privacy policy states the §10 table", () => {
  test("the table is read: it has rows, and one marked not built", () => {
    const rows = tableRows();
    expect(rows.length).toBeGreaterThanOrEqual(8);
    expect(rows.some((r) => /Not built yet/.test(r.rule))).toBe(true);
  });

  test("every row that is built has a section, and every mapped row is in the table", () => {
    const rows = tableRows();
    const ids = new Set(PRIVACY.map((s) => s.id));
    for (const r of rows)
      if (!/Not built yet/.test(r.rule))
        expect({ row: r.data, mapped: r.data in PRIVACY_ROWS }).toEqual({
          row: r.data,
          mapped: true,
        });
    const names = new Set(rows.map((r) => r.data));
    for (const [row, id] of Object.entries(PRIVACY_ROWS)) {
      expect({ row, inTable: names.has(row) }).toEqual({ row, inTable: true });
      if (id !== null) expect({ row, id, exists: ids.has(id) }).toEqual({ row, id, exists: true });
    }
    // Only a row that holds nothing about a visitor is left out of the policy, and §10 says so.
    const out = Object.entries(PRIVACY_ROWS).filter(([, id]) => id === null);
    expect(out.map(([row]) => row)).toEqual(["Worker error and hourly job lines"]);
    expect(rows.find((r) => r.data === out[0]?.[0])?.rule).toContain("Nothing a caller sends");
  });

  test("its numbers are the code's, in both languages", () => {
    // Read from the source: the dependency rules keep the site's tests out of the Worker (§5).
    const months = /export const RETENTION_MONTHS = (\d+);/.exec(
      read("apps/worker/src/retention.ts"),
    );
    expect(months).not.toBeNull();
    const RETENTION_MONTHS = Number(months?.[1]);
    expect(en).toContain(`The rest of the report: ${RETENTION_MONTHS} months after it is closed.`);
    expect(en).toContain(`by its ID only: ${RETENTION_MONTHS} months.`);
    expect(ur.split(`${urDigits(RETENTION_MONTHS)} مہینے`).length - 1).toBe(2);
  });

  test("ADR-050: it and the report form give the days after which the text goes, as the code has them", () => {
    const days = /export const TEXT_DAYS = (\d+);/.exec(read("apps/worker/src/retention.ts"))?.[1];
    expect(days).toBeDefined();
    expect(en).toContain(`until the report is closed, or ${days} days at most`);
    expect(ur).toContain(`زیادہ سے زیادہ ${urDigits(Number(days))} دن`);
    expect(messages.en["report.consentHint"]).toContain(`${days} days after`);
    expect(messages.ur["report.consentHint"]).toContain(`${urDigits(Number(days))} دن بعد`);
    const row = tableRows().find((r) => r.data === "Text in a report");
    expect(row?.rule).toContain(`${days} days after`);
  });

  test("ADR-050: it says, as the report form does, that the text is always deleted and never published", () => {
    expect(en).toContain("we never publish your misra or note");
    expect(ur).toContain("کبھی شائع نہیں کرتے");
    expect(messages.en["report.consentHint"]).toContain(
      "The misra, the word and the note are always deleted when the report is closed,",
    );
    expect(messages.ur["report.consentHint"]).toContain("ہمیشہ مٹا دیے جاتے ہیں");
    for (const text of [en, messages.en["report.consentHint"]]) {
      expect(text).not.toContain("test line");
      expect(text).not.toContain("published in");
    }
    for (const text of [ur, messages.ur["report.consentHint"]])
      expect(text).not.toContain("شائع ہو");
  });

  test("it names who runs the site, how to write to them and when it was last changed", () => {
    const html = renderToString(<Privacy />);
    expect(en).toContain("Mohammad Saeed Saeedi");
    expect(html).toContain('href="mailto:zihaf@msaeedsaeedi.com"');
    const [y, m, d] = UPDATED.split("-").map(Number) as [number, number, number];
    const month = new Date(Date.UTC(y, m - 1, d)).toLocaleString("en-GB", {
      month: "long",
      timeZone: "UTC",
    });
    expect(en).toContain(`Last updated: ${d} ${month} ${y}`);
    expect(ur).toContain(`آخری تبدیلی: ${urDigits(d)} `);
    expect(ur).toContain(` ${urDigits(y)}`);
  });

  test("emails are kept as long as §10 says", () => {
    const row = tableRows().find((r) => r.data === "Email to us");
    expect(row?.rule).toContain("12 months after the last reply");
    expect(en).toContain("Emails: 12 months after the last reply");
    expect(ur).toContain("آخری جواب کے بعد ۱۲ مہینے");
  });

  test("it reads as a policy: no word of how the site is built", () => {
    for (const word of ["D1", "GitHub", "Turnstile", "metre ID", "script", "log line", "Worker"])
      expect({ word, said: `${en} ${ur}`.includes(word) }).toEqual({ word, said: false });
  });

  test("nobody has to keep a number: a report is found by its misra", () => {
    expect(en).toContain("write to us with the misra");
    expect(ur).toContain("مصرع اور اندازاً بھیجنے کا وقت");
    expect(en).not.toContain("number");
    expect(ur).not.toContain("نمبر");
  });

  test("no middle dot, and both languages in every run", () => {
    for (const w of policy) {
      expect(w.ur.trim()).not.toBe("");
      expect(w.en.trim()).not.toBe("");
      expect(`${w.ur}${w.en}`).not.toContain("·");
    }
  });
});

const asset = (fileName: string, source: string) =>
  ({ output: [{ type: "asset", fileName, source }] }) as unknown as Rolldown.RolldownOutput;

describe("WP-OPS-03 credits page", () => {
  const list = [
    { name: "react", version: "19.3.1", identifier: "MIT", text: "MIT License\n\nCopyright" },
    { name: "odd", version: "1.0.0" },
  ];

  test("it names every package the build carries, once, under its licence", () => {
    const credits = renderToString(<Credits bundled={list} />);
    expect(credits).toMatch(/<h3><span dir="ltr" translate="no">MIT<\/span>/);
    expect(credits).toContain(">Licence not stated<");
    // Name, then version, set left to right, with no licence on the row.
    expect(credits).toContain(
      '<li><span class="pkg-name">react</span> <span class="pkg-version">19.3.1</span></li>',
    );
    expect(credits).toContain('<span class="pkg-name">odd</span>');
    expect(credits).not.toContain("react 19.3.1, MIT");
    expect(credits).toContain('href="/licences.txt"');
    expect(credits).not.toContain("·");
  });

  test("says who built it first, then Aruuz in the same place and size", () => {
    const html = renderToString(<Credits bundled={list} />);
    const first = html.slice(html.indexOf("<section"), html.indexOf("</section>"));
    expect(first.match(/<p>/g)?.length).toBe(2);
    // The builder's name, in each language, is a link to msaeedsaeedi.com.
    for (const name of ["Mohammad Saeed Saeedi", "محمد سعید سعیدی"])
      expect(first).toMatch(
        new RegExp(
          `<a[^>]*href="https://msaeedsaeedi\\.com/?"[^>]*>(<span[^>]*>[^<]*</span>)*(<span[^>]*>)?${name}<`,
        ),
      );
    expect(first.indexOf("Sayed Zeeshan Asghar")).toBeGreaterThan(first.indexOf("Built by"));
    expect(first).toContain('href="https://github.com/sayedzeeshan/Aruuz"');
  });

  test("names the main dictionaries, each in the references, and the corrected Ghalib text", () => {
    const html = renderToString(<Credits bundled={list} />);
    const references = readFileSync(
      join(import.meta.dir, "../../../docs/appendices/e-references.md"),
      "utf8",
    );
    for (const name of ["Platts", "Rekhta Dictionary", "Urdu Lughat"]) {
      expect(html).toContain(name);
      expect(references).toMatch(new RegExp(`^: .*${name}.*[Dd]ictionary`, "m"));
    }
    expect(html).toContain("corrected from her edition");
    expect(html).toContain("/data/corpus/corrections.tsv");
  });

  test("the dictionaries it names are the ones the lexicon cites most", () => {
    const dir = join(import.meta.dir, "../../../data/lexicon");
    const rows = readdirSync(dir)
      .filter((f) => /^u.*\.tsv$/.test(f))
      .flatMap((f) => readFileSync(join(dir, f), "utf8").split("\n"));
    const cited = (name: string) => rows.filter((r) => r.includes(name)).length;
    const least = Math.min(...["Platts", "Rekhta Dictionary", "Urdu Lughat"].map(cited));
    for (const other of ["Caturvedi", "Steingass"]) {
      expect(cited(other)).toBeGreaterThan(0);
      expect(least).toBeGreaterThan(cited(other));
    }
  });

  test("the package list is closed at first, and its label counts every package", () => {
    const html = renderToString(<Credits bundled={list} />);
    expect(html).toMatch(/<details class="pkgs"><summary>/);
    const summary = html.slice(html.indexOf("<summary>"), html.indexOf("</summary>"));
    expect(summary).toContain("The 2 packages");
    expect(summary).toContain("۲ پیکج");
    const inside = html.slice(html.indexOf("</summary>"), html.indexOf("</details>"));
    for (const b of list) expect(inside).toContain(b.name);
  });

  test("groups by licence, largest first, unstated last, a scope of two or more as a family", () => {
    const groups = groupPackages([
      { name: "tslib", version: "2.9.1", identifier: "0BSD" },
      { name: "odd", version: "1.0.0" },
      { name: "@radix-ui/react-slot", version: "1.5.4", identifier: "MIT" },
      { name: "react", version: "19.3.1", identifier: "MIT" },
      { name: "@radix-ui/react-dialog", version: "1.3.6", identifier: "MIT" },
      { name: "@phosphor-icons/react", version: "2.1.10", identifier: "MIT" },
      { name: "@radix-ui/utils", version: "0.0.6", identifier: "0BSD" },
    ]);
    expect(groups.map((g) => [g.identifier, g.count])).toEqual([
      ["MIT", 4],
      ["0BSD", 2],
      [undefined, 1],
    ]);
    const mit = groups[0];
    // A scope with one package keeps its full name among the rest.
    expect(mit?.single.map((b) => b.name)).toEqual(["@phosphor-icons/react", "react"]);
    expect(mit?.families).toEqual([
      {
        scope: "@radix-ui",
        members: [
          { name: "@radix-ui/react-dialog", version: "1.3.6", identifier: "MIT" },
          { name: "@radix-ui/react-slot", version: "1.5.4", identifier: "MIT" },
        ],
      },
    ]);
    // One package of a scope under another licence is not a family there.
    expect(groups[1]?.families).toEqual([]);
    expect(groups[1]?.single.map((b) => b.name)).toEqual(["@radix-ui/utils", "tslib"]);
  });

  test("a family names its scope once, and the count is in the page's digits", () => {
    const html = renderToString(
      <Credits
        bundled={Array.from({ length: 12 }, (_, i) => ({
          name: `@radix-ui/react-p${i}`,
          version: "1.0.0",
          identifier: "MIT",
        }))}
      />,
    );
    expect(html.match(/@radix-ui/g)).toHaveLength(1);
    expect(html).toContain('<span class="pkg-name">react-p0</span>');
    expect(html).toContain("۱۲ پیکج");
    expect(html).toContain("12 packages");
  });

  test("the licence file carries each text, and says where one is missing", () => {
    const text = licencesText(list, [{ font: "NotoNastaliqUrdu", text: "SIL OPEN FONT LICENSE" }]);
    expect(text).toContain("react 19.3.1 (MIT)\n\nMIT License\n\nCopyright");
    expect(text).toContain("odd 1.0.0 (licence not stated)\n\nNo licence file in the package.");
    expect(text).toContain("Font: NotoNastaliqUrdu (OFL-1.1)\n\nSIL OPEN FONT LICENSE");
  });

  test("the fonts' licences are read from beside the fonts, one for each shipped font", async () => {
    const fonts = await fontLicences(join(ROOT, "apps/web/src/fonts"));
    expect(fonts.map((f) => f.font)).toEqual([
      "HankenGrotesk",
      "NotoNaskhArabic",
      "NotoNastaliqUrdu",
    ]);
    for (const f of fonts) expect(f.text).toContain("SIL OPEN FONT LICENSE");
    const missing = await fontLicences(join(ROOT, "apps/web/test")).then(
      () => "no error",
      (e: unknown) => String(e),
    );
    expect(missing).toContain("no OFL");
  });

  test("a build with no licence list, or an empty one, fails", () => {
    expect(() => licencesOf({ output: [] } as unknown as Rolldown.RolldownOutput)).toThrow(
      "wrote no",
    );
    expect(() => licencesOf(asset(".vite/licences.json", "[]"))).toThrow("lists no packages");
    expect(licencesOf(asset(".vite/licences.json", JSON.stringify(list)))).toEqual(list);
  });

  test("the footer, on every page, links to both", () => {
    const footer = renderToString(<Footer />);
    expect(footer).toContain('href="/privacy/"');
    expect(footer).toContain('href="/credits/"');
  });
});
