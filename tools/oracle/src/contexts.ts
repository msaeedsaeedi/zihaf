// SPDX-License-Identifier: GPL-2.0-only
// The inputs legacy `assignCode` sees for each lexicon reading (WP-ENG-03,
// R-WGT-010, R-WGT-020). `findWord` (Scansion.cs:1663–1838) weighs every row
// it returns with the word as the reader typed it, the languages of the
// mastertable rows read so far, and the row's own syllables. So one row can
// weigh differently depending on how it was reached:
//
// - own: the row found by its own word. A base row sees the languages of
//   the base rows of its word up to and including itself, in table-ID order
//   (`:1742`). A plural or variation is only reached by its own word when no
//   base row has that word, so it sees no language at all.
//
// Every row's own context is recorded, even where legacy never reaches it
// because a row earlier in its lookup order has the same word (an exception
// before a base row, a base row before a plural, a plural before a
// variation): the engine reads every row by its own word.
// - parent: a variation of the *first* base row of a word, read with that
//   row's word and the languages of all its base rows (`:1752–1781`).
//
// The lookup itself (LIKE under utf8_general_ci, homograph suffixes) is the
// lexicon reader's concern (WP-ENG-02). Here words are matched exactly.

import { csTrim } from "@zihaf/engine/internal";
import type { Row, Value } from "./dump.ts";

import type { Via } from "@zihaf/data/lexicon";

export type { Via };

export interface Context {
  /** Lexicon ID of the reading (`m:`, `p:` or `v:`). */
  readonly id: string;
  readonly via: Via;
  /** `Words.word`: what the reader typed. */
  readonly word: string;
  /** The row's `Taqti`, trimmed as `findWord` trims it (.NET Trim). */
  readonly taqti: string;
  /** Legacy `Language` values read so far, NULLs skipped (`:1744–1751`). */
  readonly languages: readonly string[];
}

const str = (v: Value | undefined): string => (v === null || v === undefined ? "" : String(v));
// Legacy queries the word and "word 1" … "word 12" exactly (Scansion.cs:1715–1728).
const HOMOGRAPH = /^(.*) ([1-9]|1[0-2])$/su;

/** What a reader types to reach a mastertable word: "word 3" is found as "word". */
function typed(word: string): string {
  const m = HOMOGRAPH.exec(word);
  return m ? (m[1] ?? "") : word;
}

/**
 * Every weighing context of the rows in `tables`, in table order: base rows,
 * then each variation through its parent, then plurals and variations by
 * their own word. Only rows with an ID in `keep` are returned; rows not in
 * `keep` still contribute their languages, as they did in legacy.
 */
export function legacyContexts(
  tables: ReadonlyMap<string, readonly Row[]>,
  keep: ReadonlySet<string>,
): Context[] {
  const out: Context[] = [];
  const master = tables.get("mastertable") ?? [];
  // Rows reached by a typed word, in dump (table-ID) order.
  const byWord = new Map<string, Row[]>();
  for (const r of master) {
    const w = typed(str(r[1]));
    (byWord.get(w) ?? byWord.set(w, []).get(w))?.push(r);
  }
  for (const [word, rows] of byWord) {
    const languages: string[] = [];
    for (const r of rows) {
      if (r[4] !== null && r[4] !== undefined) languages.push(str(r[4]));
      const id = `m:${str(r[0])}`;
      if (keep.has(id))
        out.push({ id, via: "own", word, taqti: csTrim(str(r[3])), languages: [...languages] });
    }
  }

  // Variations by parent: only for the first row of a word, if it is varied.
  const variations = tables.get("variations") ?? [];
  const byParent = new Map<string, number[]>();
  variations.forEach((r, i) => {
    const p = str(r[0]);
    (byParent.get(p) ?? byParent.set(p, []).get(p))?.push(i);
  });
  for (const [word, rows] of byWord) {
    const first = rows[0];
    if (first === undefined || first[5] !== "\u0001") continue;
    const languages = rows.filter((r) => r[4] !== null).map((r) => str(r[4]));
    for (const i of byParent.get(str(first[0])) ?? []) {
      const id = `v:${i + 1}`;
      if (keep.has(id))
        out.push({ id, via: "parent", word, taqti: csTrim(str(variations[i]?.[3])), languages });
    }
  }

  for (const [table, prefix] of [
    ["plurals", "p"],
    ["variations", "v"],
  ] as const) {
    (tables.get(table) ?? []).forEach((r, i) => {
      const id = `${prefix}:${i + 1}`;
      if (keep.has(id))
        out.push({
          id,
          via: "own",
          word: csTrim(str(r[1])),
          taqti: csTrim(str(r[3])),
          languages: [],
        });
    });
  }
  return out;
}
