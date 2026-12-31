// SPDX-License-Identifier: GPL-2.0-only
// The corpus files in data/corpus/ (§7 "Corpora"). Each is
// a TSV table with a fixed header; a line is identified by its poem and its
// 1-based number in the poem ("poem:n").

import { tsvTable } from "../write.ts";

export const HEADERS = {
  sources: ["source", "title", "revision", "licence"],
  ghalib: ["poem", "n", "text", "source"],
  differential: ["poem", "n", "poet", "text", "source"],
  spotCheck: ["id", "group", "text", "metre", "source"],
  broken: ["id", "text", "from", "op", "checked"],
  regression: [
    "id",
    "poet",
    "text",
    /** The corpus line the text is (`poem:n`), or a book and page. */
    "source",
    /** The metre that must come first (catalogue ID), and who says so. */
    "metre",
    "metre_source",
    /** Words whose weights must be these in that metre, `word:weights` joined by `;`, and who says so. */
    "words",
    "words_source",
    /** What went wrong before the fix. */
    "fault",
    "rules",
    /** The pull request that put it right. */
    "fix",
  ],
  corrections: ["line", "kind", "wikisource", "corrected", "source", "checked"],
} as const;

export type Table = keyof typeof HEADERS;
export type Row<T extends Table> = { readonly [K in (typeof HEADERS)[T][number]]: string };

/** Parses a corpus table; fails on a wrong header, a wrong column count or an empty required cell. */
export function readTable<T extends Table>(
  table: T,
  text: string,
  name: string,
  optional: readonly (typeof HEADERS)[T][number][] = [],
): Row<T>[] {
  const header: readonly string[] = HEADERS[table];
  const lines = text.replace(/\n$/u, "").split("\n");
  if (lines[0] !== header.join("\t"))
    throw new Error(`${name}: header is not ${header.join(", ")}`);
  return lines.slice(1).map((l, i) => {
    const cells = l.split("\t");
    if (cells.length !== header.length)
      throw new Error(`${name}:${i + 2}: ${cells.length} columns, expected ${header.length}`);
    const row: Record<string, string> = {};
    header.forEach((h, k) => {
      const c = cells[k] ?? "";
      if (c === "" && !(optional as readonly string[]).includes(h))
        throw new Error(`${name}:${i + 2}: empty ${h}`);
      row[h] = c;
    });
    return row as Row<T>;
  });
}

/** Writes a corpus table with its header. */
export function tableFile<T extends Table>(table: T, rows: readonly Row<T>[]): string {
  const header: readonly string[] = HEADERS[table];
  return tsvTable(
    header,
    rows.map((r) => header.map((h) => (r as Record<string, string>)[h] ?? "")),
  );
}

/** The ID of a line of a poem. */
export const lineId = (r: { readonly poem: string; readonly n: string }): string =>
  `${r.poem}:${r.n}`;

/** Wikisource text is CC BY-SA 4.0 as a transcription; the poems themselves are in the public domain. */
export const WIKISOURCE_LICENCE = "CC BY-SA 4.0";
