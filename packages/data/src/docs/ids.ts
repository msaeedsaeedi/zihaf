// SPDX-License-Identifier: GPL-2.0-only
// ADR, rule and reference numbers, which parallel branches can take twice. Two branches that
// each add ADR-052 write files of different names, and two new rules or
// references may sit in different places of one file, so git merges both
// without a conflict. These checks fail the second branch instead: `main`
// takes only branches that are up to date with it.

/** An ADR file: its name and its text. */
export interface AdrFile {
  readonly name: string;
  readonly text: string;
}

/** Each value that occurs more than once, named once, in order of appearance. */
function repeated(ids: readonly string[]): string[] {
  return [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
}

/** ADR numbers used by two files, and files whose name and front matter disagree. */
export function adrFindings(files: readonly AdrFile[]): string[] {
  const out: string[] = [];
  const ids: string[] = [];
  for (const f of files) {
    const number = /^adr-(\d{3})-.+\.md$/.exec(f.name)?.[1];
    if (number === undefined) {
      out.push(`${f.name}: not named adr-NNN-short-title.md`);
      continue;
    }
    ids.push(`ADR-${number}`);
    const id = /^---\n(?:(?!---).*\n)*?id: (.*)\n/.exec(f.text)?.[1]?.trim();
    if (id !== `ADR-${number}`) out.push(`${f.name}: front matter has id ${id ?? "missing"}`);
  }
  for (const id of repeated(ids)) out.push(`${id} is used by two files`);
  return out;
}

/** Rule IDs with two entries, or two rows in the index tables, of `docs/prosody/rules.md`. */
export function ruleIdFindings(text: string): string[] {
  const all = (re: RegExp): string[] => [...text.matchAll(re)].map((m) => m[1] ?? "");
  return [
    ...repeated(all(/^#### (R-[A-Z0-9]+-\d+)\b/gm)).map((id) => `${id} has two entries`),
    ...repeated(all(/^\| (R-[A-Z0-9]+-\d+) \|/gm)).map((id) => `${id} has two index rows`),
  ];
}

/** Numbers given to two references in `docs/appendices/e-references.md` (`R12`, then `: text`). */
export function referenceFindings(text: string): string[] {
  const ids = [...text.matchAll(/^(R\d+)\n: /gm)].map((m) => m[1] ?? "");
  return repeated(ids).map((id) => `${id} is used by two references`);
}

/** Rows of the revision history in `docs/index.md`: version and date (`6 Dec 2026`). */
export function historyRows(index: string): { version: string; date: string }[] {
  return [...index.matchAll(/^\| (\d+\.\d+\.\d+) \| ([^|]+) \|/gm)].map((m) => ({
    version: m[1] ?? "",
    date: (m[2] ?? "").trim(),
  }));
}

/**
 * The version and date in `docs/meta/document.yml` (the title page) must be
 * those of the last row of the revision history, and no version may have two
 * rows. The title page once stayed 64 versions behind the history.
 */
export function versionFindings(index: string, meta: string): string[] {
  const rows = historyRows(index);
  const out = repeated(rows.map((r) => r.version)).map((v) => `version ${v} has two rows`);
  const last = rows.at(-1);
  if (last === undefined) return [...out, "the revision history has no rows"];
  const field = (key: string): string =>
    new RegExp(`^${key}: (.*)$`, "m").exec(meta)?.[1]?.trim() ?? "missing";
  if (field("version") !== last.version)
    out.push(`document.yml has version ${field("version")}, the last row ${last.version}`);
  // The history shortens the month: "6 Dec 2026" for "6 December 2026".
  const date = field("date").replace(/^(\d+ [A-Z][a-z]{2})[a-z]*/, "$1");
  if (date !== last.date)
    out.push(`document.yml has date ${field("date")}, the last row ${last.date}`);
  return out;
}
