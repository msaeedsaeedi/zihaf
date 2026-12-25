// SPDX-License-Identifier: GPL-2.0-only
// The lexicon's row model (App. B "Lexicon rows"): the columns of
// data/lexicon/u*.tsv, the order rows are kept in, and which file a key
// lives in. The legacy migration writes rows in this model; the reader, the
// lint and the artefact build read them.

export type Kind = "base" | "plural" | "variation" | "exception";

export interface LexRow {
  readonly id: string;
  readonly key: string;
  readonly sense: number;
  readonly muarrab: string;
  readonly syllables: string;
  readonly language: string;
  readonly kind: Kind;
  readonly parent: string;
  readonly codes: string;
  readonly note: string;
  /**
   * Listed in superseded.tsv (ADR-049): a published source contradicts the
   * row, so only the parity profile reads it. Not a column of the row file.
   */
  readonly parityOnly?: boolean;
}

export const COLUMNS = [
  "id",
  "key",
  "sense",
  "muarrab",
  "syllables",
  "language",
  "kind",
  "parent",
  "codes",
  "freq",
  "prior",
  "rime",
  "note",
] as const;

/** Lexicon order: key, then sense, then legacy table and number. */
export function compareRows(a: LexRow, b: LexRow): number {
  if (a.key !== b.key) return a.key < b.key ? -1 : 1;
  if (a.sense !== b.sense) return a.sense - b.sense;
  const order = "mpven";
  const ta = order.indexOf(a.id[0] ?? "");
  const tb = order.indexOf(b.id[0] ?? "");
  if (ta !== tb) return ta - tb;
  return Number(a.id.slice(2)) - Number(b.id.slice(2));
}

/** One TSV line; fails on a tab or newline inside a value. */
export function tsvLine(r: LexRow): string {
  const values: Record<(typeof COLUMNS)[number], string> = {
    id: r.id,
    key: r.key,
    sense: String(r.sense),
    muarrab: r.muarrab,
    syllables: r.syllables,
    language: r.language,
    kind: r.kind,
    parent: r.parent,
    codes: r.codes,
    freq: "",
    prior: "0",
    rime: "",
    note: r.note,
  };
  const cells = COLUMNS.map((c) => values[c]);
  for (const c of cells)
    if (/[\t\n\r]/.test(c)) throw new Error(`migrate: tab or newline in ${r.id}`);
  return cells.join("\t");
}

/** ASCII file name for a key: the hex code point of its first letter. */
export function fileFor(key: string): string {
  const cp = key.codePointAt(0) ?? 0;
  return `u${cp.toString(16).toUpperCase().padStart(4, "0")}.tsv`;
}
