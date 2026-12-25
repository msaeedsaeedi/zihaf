// SPDX-License-Identifier: GPL-2.0-only
// The review sheet for golden lines (#116, ADR-040): an agent's copy of each
// line, settled against a second blind copy, for the maintainer to check
// against the page photo. A row becomes a golden line only with the
// maintainer's verdict `ok`; the sheet is read here and never by the engine.

import { GOLDEN_HEADER, type GoldenLine, readGolden } from "./golden.ts";

/** The golden columns but `checked`, then the page photo, the two copies' differences and the verdict. */
export const REVIEW_HEADER = [
  ...GOLDEN_HEADER.filter((h) => h !== "checked"),
  /** The archive.org page photo the copy was made from. */
  "image",
  /** Where the blind copy differed, and how the page settled it; empty if it did not. */
  "copies",
  /** `ok` (the row is right as it now stands) or `drop` (not taken); filled in by the maintainer. */
  "verdict",
] as const;
export type ReviewRow = { readonly [K in (typeof REVIEW_HEADER)[number]]: string };

const VERDICTS: readonly string[] = ["ok", "drop"];

export function readReview(text: string, name: string): ReviewRow[] {
  const lines = text.replace(/\n$/u, "").split("\n");
  if (lines[0] !== REVIEW_HEADER.join("\t"))
    throw new Error(`${name}: header is not ${REVIEW_HEADER.join(", ")}`);
  return lines.slice(1).map((l, i) => {
    const cells = l.split("\t");
    if (cells.length !== REVIEW_HEADER.length)
      throw new Error(`${name}:${i + 2}: ${cells.length} columns, not ${REVIEW_HEADER.length}`);
    return Object.fromEntries(REVIEW_HEADER.map((h, k) => [h, cells[k] ?? ""])) as ReviewRow;
  });
}

/**
 * The golden lines a checked sheet gives: every row marked `ok`, with `checked`
 * set to who checked it and when. Refuses the whole sheet while any row is
 * unmarked or marked otherwise, so a half-checked sheet is never imported; also
 * a sheet with no row marked ok, and one whose ok rows a golden table would
 * not read back (an empty required cell), so nothing the lint refuses is written.
 */
export function importReview(rows: readonly ReviewRow[], checked: string): GoldenLine[] {
  if (checked.trim() === "") throw new Error("say who checked the sheet, and when");
  const bad = rows.filter((r) => !VERDICTS.includes(r.verdict));
  if (bad.length > 0)
    throw new Error(
      `${bad.length} rows have no verdict ok or drop: ${bad.map((r) => r.id).join(", ")}`,
    );
  const lines = rows
    .filter((r) => r.verdict === "ok")
    .map(
      (r) =>
        Object.fromEntries(
          GOLDEN_HEADER.map((h) => [h, h === "checked" ? checked : r[h]]),
        ) as GoldenLine,
    );
  if (lines.length === 0) throw new Error("no row is marked ok: nothing to import");
  return readGolden(writeGolden(lines), "the imported rows");
}

/** The rows as a golden table, header first. */
export function writeGolden(rows: readonly GoldenLine[]): string {
  return `${[GOLDEN_HEADER.join("\t"), ...rows.map((r) => GOLDEN_HEADER.map((h) => r[h]).join("\t"))].join("\n")}\n`;
}
