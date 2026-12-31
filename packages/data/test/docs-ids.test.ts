// SPDX-License-Identifier: GPL-2.0-only
// No number in docs/ is taken twice, and the title page has the version of the
// revision history (docs/README.md, "Writing rules").
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  adrFindings,
  historyRows,
  referenceFindings,
  ruleIdFindings,
  versionFindings,
} from "../src/docs/ids.ts";

const DOCS = join(import.meta.dir, "..", "..", "..", "docs");
const read = (path: string): string => readFileSync(join(DOCS, path), "utf8");
const adr = (name: string, id: string): { name: string; text: string } => ({
  name,
  text: `---\nid: ${id}\ntitle: "T"\nstatus: accepted\n---\n\n**Context.** See\nid: ADR-999\n`,
});

describe("numbers taken twice are found", () => {
  test("two ADR files with one number", () => {
    expect(
      adrFindings([
        adr("adr-051-a.md", "ADR-051"),
        adr("adr-052-b.md", "ADR-052"),
        adr("adr-052-c.md", "ADR-052"),
      ]),
    ).toEqual(["ADR-052 is used by two files"]);
  });
  test("an ADR renumbered in its name only, or with no ID, or named wrongly", () => {
    expect(
      adrFindings([
        adr("adr-053-c.md", "ADR-052"),
        { name: "adr-054-d.md", text: '---\ntitle: "T"\n---\n\nid: ADR-054\n' },
        adr("adr-55-e.md", "ADR-055"),
      ]),
    ).toEqual([
      "adr-053-c.md: front matter has id ADR-052",
      "adr-054-d.md: front matter has id missing",
      "adr-55-e.md: not named adr-NNN-short-title.md",
    ]);
  });
  test("two entries or two index rows for one rule, but not one of each", () => {
    const row = (id: string): string => `| ${id} | Title | proposed | – | – |\n`;
    const entry = (id: string): string => `\n#### ${id} Title\n\n| Field | Text |\n`;
    const one = row("R-AAA-010") + row("R-AAA-020") + entry("R-AAA-010") + entry("R-AAA-020");
    expect(ruleIdFindings(one)).toEqual([]);
    expect(ruleIdFindings(one + entry("R-AAA-020"))).toEqual(["R-AAA-020 has two entries"]);
    expect(ruleIdFindings(row("R-AAA-010") + one)).toEqual(["R-AAA-010 has two index rows"]);
  });
  test("two references with one number", () => {
    const refs = "R6\n: One.\n\nR63\n: Two.\n\n";
    expect(referenceFindings(refs)).toEqual([]);
    expect(referenceFindings(`${refs}R63\n: Three, see R6.\n`)).toEqual([
      "R63 is used by two references",
    ]);
  });
});

describe("the title page's version", () => {
  const index = "| Version | Date | Change |\n|--|--|--|\n| 1.0.9 | 7 Dec 2026 | A |\n";
  const meta = (version: string, date: string): string =>
    `title: T\nversion: ${version}\nstatus: Baseline\ndate: ${date}\n`;
  test("is the last row's, with its date", () => {
    const two = `${index}| 1.0.10 | 1 May 2027 | B |\n`;
    expect(versionFindings(index, meta("1.0.9", "7 December 2026"))).toEqual([]);
    expect(versionFindings(two, meta("1.0.10", "1 May 2027"))).toEqual([]);
    expect(versionFindings(two, meta("1.0.9", "7 December 2026"))).toEqual([
      "document.yml has version 1.0.9, the last row 1.0.10",
      "document.yml has date 7 December 2026, the last row 1 May 2027",
    ]);
  });
  test("a version with two rows, a missing version and an empty history are found", () => {
    expect(
      versionFindings(`${index}| 1.0.9 | 7 Dec 2026 | B |\n`, meta("1.0.9", "7 December 2026")),
    ).toEqual(["version 1.0.9 has two rows"]);
    expect(versionFindings(index, "date: 7 December 2026\n")).toEqual([
      "document.yml has version missing, the last row 1.0.9",
    ]);
    expect(versionFindings("", meta("1.0.9", "7 December 2026"))).toEqual([
      "the revision history has no rows",
    ]);
  });
});

describe("the repository", () => {
  test("no two ADRs have one number", () => {
    const files = readdirSync(join(DOCS, "adr")).filter((f) => f !== "README.md");
    expect(files.length).toBeGreaterThan(50);
    expect(adrFindings(files.map((name) => ({ name, text: read(`adr/${name}`) })))).toEqual([]);
  });
  test("no two rules or references have one number", () => {
    const rules = read("prosody/rules.md");
    const refs = read("appendices/e-references.md");
    // The patterns still match the files.
    expect(rules.match(/^#### R-/gm)?.length).toBeGreaterThan(50);
    expect(refs.match(/^R\d+\n: /gm)?.length).toBeGreaterThan(50);
    expect(ruleIdFindings(rules)).toEqual([]);
    expect(referenceFindings(refs)).toEqual([]);
  });
  test("the title page has the version and date of the last history row", () => {
    const index = read("index.md");
    expect(historyRows(index).length).toBeGreaterThan(160);
    expect(versionFindings(index, read("meta/document.yml"))).toEqual([]);
  });
});
