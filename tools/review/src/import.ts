// SPDX-License-Identifier: GPL-2.0-only
// Imports the answers of the words batch into the lexicon (WP-QA-06,
// WP-DAT-07, #116). A confirmed row's note changes from "not yet reviewed"
// to who checked it and when. A correction names a weight, and a weight
// alone does not say how the word's letters split, so the row is edited by
// hand and the import only checks that this was done. An unsure or missing
// answer leaves its row unreviewed (C-08).
import { CHOICES, type Choice } from "./batch.ts";

export interface WordAnswer {
  readonly code: string;
  /** The lexicon rows the question was about. */
  readonly refs: readonly string[];
  readonly candidate: string;
  readonly choice: Choice | null;
  readonly corrected: string;
}

export interface WordAnswers {
  readonly reviewer: string;
  readonly date: string;
  readonly answers: readonly WordAnswer[];
}

const COLUMNS = "number\tcode\tref\tcandidate\tchoice\tcorrected\tnote";
const UNREVIEWED = "not yet reviewed (WP-DAT-07)";

/**
 * Reads the TSV `fields` prints (or one typed by hand from paper or a
 * message), checked against the batch's list: an answer must be about the
 * same row and candidate that were sent.
 */
export function readAnswers(tsv: string, listTsv: string): WordAnswers {
  const [meta, head, ...rows] = tsv.split("\n").filter(Boolean);
  const m = /^# reviewer\t([^\t]+)\tdate\t(\d{4}-\d{2}-\d{2})(?:\t|$)/.exec(meta ?? "");
  if (!m) throw new Error("the first line must name the reviewer and the date (YYYY-MM-DD)");
  const date = m[2] ?? "";
  // Date rolls an impossible day over (31 February → 3 March), so compare.
  const day = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== date)
    throw new Error(`no such date: ${date}`);
  if (head !== COLUMNS) throw new Error("not an answers file");
  const sent = new Map(
    listTsv
      .split("\n")
      .slice(1)
      .filter(Boolean)
      .map((l) => [l.split("\t")[0] ?? "", l]),
  );
  const seen = new Set<string>();
  const answers = rows.map((l): WordAnswer => {
    const [number, code = "", ref = "", candidate = "", choice = "", corrected = ""] =
      l.split("\t");
    if (sent.get(code) !== [code, number, ref, candidate].join("\t"))
      throw new Error(`${code}: not as sent in the batch's list`);
    if (seen.has(code)) throw new Error(`${code}: answered twice`);
    seen.add(code);
    if (choice !== "" && !(CHOICES as readonly string[]).includes(choice))
      throw new Error(`${code}: unknown choice "${choice}"`);
    if (choice === "correct" ? !/^[12]+$/.test(corrected) : corrected !== "")
      throw new Error(`${code}: a correction, and only a correction, gives a weight in 1 and 2`);
    return {
      code,
      refs: ref.split(" "),
      candidate,
      choice: choice === "" ? null : (choice as Choice),
      corrected,
    };
  });
  return { reviewer: m[1] ?? "", date, answers };
}

export interface Imported {
  /** The lexicon files' new text, by name; only the changed ones. */
  readonly changed: ReadonlyMap<string, string>;
  /** Corrected rows still to be edited by hand: `code ref: weight`. */
  readonly byHand: readonly string[];
}

/** Marks the confirmed rows. Running it again changes nothing. */
export function importWords(sheet: WordAnswers, files: ReadonlyMap<string, string>): Imported {
  const at = new Map<string, { file: string; line: number }>();
  const lines = new Map([...files].map(([name, t]) => [name, t.split("\n")]));
  for (const [file, ls] of lines)
    ls.forEach((l, line) => {
      const id = l.split("\t")[0] ?? "";
      if (id.startsWith("n:")) at.set(id, { file, line });
    });
  const byHand: string[] = [];
  const touched = new Set<string>();
  for (const a of sheet.answers) {
    for (const ref of a.refs) {
      const where = at.get(ref);
      // A corrected row may be gone: the correction can show it was the wrong word.
      if (!where && a.choice === "correct") continue;
      if (!where) throw new Error(`${a.code}: no lexicon row ${ref}`);
      const ls = lines.get(where.file) ?? [];
      const row = ls[where.line] ?? "";
      if (!row.includes(UNREVIEWED)) continue;
      if (a.choice === "correct") byHand.push(`${a.code} ${ref}: ${a.corrected}`);
      if (a.choice !== "confirm") continue;
      ls[where.line] = row.replace(UNREVIEWED, `checked: add (${sheet.reviewer}, ${sheet.date})`);
      touched.add(where.file);
    }
  }
  return {
    changed: new Map([...touched].map((f) => [f, (lines.get(f) ?? []).join("\n")])),
    byHand,
  };
}
