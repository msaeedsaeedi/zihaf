// SPDX-License-Identifier: GPL-2.0-only
// Corrections to the Wikisource text of Ghalib (#119, ADR-030): a typing
// error that Pritchett's text (R2) shows is corrected here, in a reviewed
// table that cites her page, not by hand in the generated corpus. Each row
// names the text it replaces, so a correction stops applying, loudly, when
// the upstream text changes.

import { lineId, readTable, type Row } from "./model.ts";

/** What a correction fixes: a wrong letter, a missing or wrong word, spaces, or word order. */
export const CORRECTION_KINDS = ["letter", "word", "spacing", "order"] as const;

/** Reads a corrections table; `checked` (who checked the row, and when) may be empty. */
export const readCorrections = (text: string, name: string): Row<"corrections">[] =>
  readTable("corrections", text, name, ["checked"]);

/**
 * The rows with each correction applied. Fails on a correction for a line
 * that is not there, one whose `wikisource` text is not the line's text (the
 * page changed, or the row is wrong), one that changes nothing, an unknown
 * kind, or two for one line.
 */
export function applyCorrections(
  rows: readonly Row<"ghalib">[],
  corrections: readonly Row<"corrections">[],
): Row<"ghalib">[] {
  const byLine = new Map<string, Row<"corrections">>();
  for (const c of corrections) {
    if (byLine.has(c.line)) throw new Error(`corrections: ${c.line} twice`);
    if (!(CORRECTION_KINDS as readonly string[]).includes(c.kind))
      throw new Error(`corrections: ${c.line}: kind ${c.kind}`);
    if (c.corrected === c.wikisource) throw new Error(`corrections: ${c.line} changes nothing`);
    byLine.set(c.line, c);
  }
  const used = new Set<string>();
  const out = rows.map((r) => {
    const c = byLine.get(lineId(r));
    if (c === undefined) return r;
    if (r.text !== c.wikisource)
      throw new Error(`corrections: ${c.line} is no longer the text the correction replaces`);
    used.add(c.line);
    return { ...r, text: c.corrected };
  });
  const unused = [...byLine.keys()].filter((l) => !used.has(l));
  if (unused.length > 0) throw new Error(`corrections: no line ${unused.join(", ")}`);
  return out;
}
