// SPDX-License-Identifier: GPL-2.0-only
// Reads the lexicon files (data/lexicon/u*.tsv) into rows for the build.
// The lint (lint.ts) is what validates them; this reader only refuses what
// it cannot parse.

import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { COLUMNS, type Kind, type LexRow } from "./model.ts";

const KINDS: ReadonlySet<string> = new Set<Kind>(["base", "plural", "variation", "exception"]);

export function parseLexiconFile(name: string, text: string): LexRow[] {
  const lines = text.replace(/\n$/, "").split("\n");
  if (lines[0] !== COLUMNS.join("\t")) throw new Error(`${name}: header differs`);
  return lines.slice(1).map((l, i) => {
    const cells = l.split("\t");
    if (cells.length !== COLUMNS.length)
      throw new Error(`${name}:${i + 2}: ${cells.length} columns, expected ${COLUMNS.length}`);
    const c = (k: (typeof COLUMNS)[number]): string => cells[COLUMNS.indexOf(k)] ?? "";
    const kind = c("kind");
    if (!KINDS.has(kind)) throw new Error(`${name}:${i + 2}: kind "${kind}"`);
    return {
      id: c("id"),
      key: c("key"),
      sense: Number(c("sense")),
      muarrab: c("muarrab"),
      syllables: c("syllables"),
      language: c("language"),
      kind: kind as Kind,
      parent: c("parent"),
      codes: c("codes"),
      note: c("note"),
    };
  });
}

/** A 2015 row that a published source contradicts (ADR-049, R-LEX-001). */
export interface Superseded {
  /** The 2015 row the improved profile leaves out. */
  readonly id: string;
  /** The n: row that gives the source's reading, or "" where the row has no right form. */
  readonly by: string;
  /** The page that contradicts the row. */
  readonly source: string;
  /** 1-based line in the file. */
  readonly line: number;
}

export const SUPERSEDED_FILE = "superseded.tsv";
const SUPERSEDED_COLUMNS = ["id", "by", "source"] as const;

/** Rows of superseded.tsv; L-13 (lint.ts) checks them against the lexicon. */
export function parseSuperseded(text: string, name: string): Superseded[] {
  const lines = text.replace(/\n$/, "").split("\n");
  if (lines[0] !== SUPERSEDED_COLUMNS.join("\t")) throw new Error(`${name}: header differs`);
  return lines.slice(1).map((l, i) => {
    const cells = l.split("\t");
    if (cells.length !== SUPERSEDED_COLUMNS.length)
      throw new Error(`${name}:${i + 2}: expected ${SUPERSEDED_COLUMNS.length} cells`);
    const [id = "", by = "", source = ""] = cells;
    return { id, by, source, line: i + 2 };
  });
}

/**
 * Every row of the lexicon in `dir`, file by file, the rows listed in
 * superseded.tsv marked parity-only (ADR-049).
 */
export async function readLexicon(dir: string): Promise<LexRow[]> {
  const names = (await readdir(dir)).filter((f) => /^u[0-9A-F]{4,6}\.tsv$/.test(f)).sort();
  const out: LexRow[] = [];
  for (const name of names)
    out.push(...parseLexiconFile(name, await Bun.file(join(dir, name)).text()));
  const table = Bun.file(join(dir, SUPERSEDED_FILE));
  if (!(await table.exists())) return out;
  const listed = new Set(parseSuperseded(await table.text(), SUPERSEDED_FILE).map((s) => s.id));
  return out.map((r) => (listed.has(r.id) ? { ...r, parityOnly: true } : r));
}
