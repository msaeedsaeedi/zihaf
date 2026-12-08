// SPDX-License-Identifier: GPL-2.0-only
// Reads the lexicon files (data/lexicon/u*.tsv) into rows for the build.
// The lint (lint.ts) is what validates them; this reader only refuses what
// it cannot parse.

import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { COLUMNS, type Kind, type LexRow } from "../legacy/migrate.ts";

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

/** Every row of the lexicon in `dir`, file by file. */
export async function readLexicon(dir: string): Promise<LexRow[]> {
  const names = (await readdir(dir)).filter((f) => /^u[0-9A-F]{4,6}\.tsv$/.test(f)).sort();
  const out: LexRow[] = [];
  for (const name of names)
    out.push(...parseLexiconFile(name, await Bun.file(join(dir, name)).text()));
  return out;
}
