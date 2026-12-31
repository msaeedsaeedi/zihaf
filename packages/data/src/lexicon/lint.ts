// SPDX-License-Identifier: GPL-2.0-only
// Lexicon lint L-01–L-13 (architecture document App. B, "Lint rules";
// WP-DAT-02). L-12, computed weights against legacy, is in weights.ts
// (WP-ENG-03) and only warns. L-13 checks superseded.tsv (ADR-049).

import { lexiconKey } from "@zihaf/engine/internal";
import { LANGUAGES } from "./languages.ts";
import { COLUMNS, compareRows, fileFor, type Kind, type LexRow } from "./model.ts";
import { spells } from "./pronunciation.ts";
import { parseSuperseded, SUPERSEDED_FILE } from "./read.ts";
import { type LegacyWeight, lintWeights } from "./weights.ts";

export interface LexIssue {
  readonly rule: string;
  /**
   * `baselined`: a known legacy finding listed in the baseline file.
   * `warning`: reported, never fails the lint (L-12).
   */
  readonly level: "error" | "baselined" | "warning";
  readonly id: string;
  readonly file: string;
  /** 1-based line in the file; 0 for a file-level finding. */
  readonly line: number;
  readonly message: string;
}

/** Rules whose legacy findings may be baselined until a reviewed fix. */
export const BASELINABLE: ReadonlySet<string> = new Set(["L-04", "L-08", "L-09"]);

/** A baseline entry: this row is known to break this rule. */
export interface BaselineEntry {
  readonly id: string;
  readonly rule: string;
}

export interface LexFile {
  readonly name: string;
  readonly bytes: Uint8Array;
}

interface Row extends LexRow {
  readonly file: string;
  readonly line: number;
  readonly cells: readonly string[];
}

const KINDS: readonly Kind[] = ["base", "plural", "variation", "exception"];
const ID = /^[mpven]:[1-9][0-9]*$/;
const CODES = /^[-=x]+(?:\|[-=x]+){0,2}$/;
const INT = /^(?:0|[1-9][0-9]*)$/;
const PLACEHOLDER = /^(?:NF|TODO|null|NULL)$|\?/;
const FILE = /^u[0-9A-F]{4,6}\.tsv$/;

/** Letters of a syllable as legacy weighs them: no marks, ھ or ں (R-WGT-010). */
const weighed = (syllable: string): number =>
  Array.from(syllable).filter((c) => /\p{L}/u.test(c) && c !== "ھ" && c !== "ں").length;

export function lintLexicon(
  files: readonly LexFile[],
  baseline: readonly BaselineEntry[] = [],
  legacyWeights?: readonly LegacyWeight[],
  /** The text of superseded.tsv, if there is one (L-13). */
  superseded?: string,
): LexIssue[] {
  const out: LexIssue[] = [];
  const known = new Set(baseline.map((b) => `${b.rule} ${b.id}`));
  const used = new Set<string>();
  const add = (
    rule: string,
    r: { id: string; file: string; line: number },
    message: string,
  ): void => {
    const k = `${rule} ${r.id}`;
    const listed = BASELINABLE.has(rule) && known.has(k);
    if (listed) used.add(k);
    out.push({
      rule,
      level: listed ? "baselined" : "error",
      id: r.id,
      file: r.file,
      line: r.line,
      message,
    });
  };

  // L-01: file format; rows parsed for the other rules.
  const rows: Row[] = [];
  // ignoreBOM keeps a byte-order mark in the text, so L-01 can see it.
  const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  for (const f of files) {
    const at = { id: "", file: f.name, line: 0 };
    if (!FILE.test(f.name)) add("L-11", at, "file name is not uXXXX.tsv");
    let text: string;
    try {
      text = decoder.decode(f.bytes);
    } catch {
      add("L-01", at, "not UTF-8");
      continue;
    }
    if (text.startsWith("\uFEFF")) add("L-01", at, "byte-order mark");
    if (text.includes("\r")) add("L-01", at, "CR line ending");
    if (!text.endsWith("\n")) add("L-01", at, "no final newline");
    const lines = text
      .replace(/^\uFEFF/, "")
      .replace(/\n$/, "")
      .split("\n");
    if (lines[0] !== COLUMNS.join("\t")) add("L-01", at, "header differs");
    lines.slice(1).forEach((l, i) => {
      const cells = l.split("\t");
      const line = i + 2;
      if (cells.length !== COLUMNS.length) {
        add(
          "L-01",
          { id: cells[0] ?? "", file: f.name, line },
          `${cells.length} columns, expected ${COLUMNS.length}`,
        );
        return;
      }
      const c = (k: (typeof COLUMNS)[number]): string => cells[COLUMNS.indexOf(k)] ?? "";
      rows.push({
        id: c("id"),
        key: c("key"),
        sense: INT.test(c("sense")) ? Number(c("sense")) : -1,
        muarrab: c("muarrab"),
        syllables: c("syllables"),
        language: c("language"),
        kind: c("kind") as Kind,
        parent: c("parent"),
        codes: c("codes"),
        note: c("note"),
        file: f.name,
        line,
        cells,
      });
    });
  }

  const byId = new Map<string, Row>();
  const senses = new Map<string, Row[]>();
  for (const r of rows) {
    // L-02: IDs.
    if (!ID.test(r.id)) add("L-02", r, `id "${r.id}"`);
    if (byId.has(r.id)) add("L-02", r, `duplicate id (also ${byId.get(r.id)?.file})`);
    // The prefix names the row's kind (§7); n: rows are base rows or, from a
    // source, plurals with a parent: the kinds the build keeps from parity
    // (R-LEX-001, ADR-049).
    const kindOf: Record<string, Kind> = {
      m: "base",
      p: "plural",
      v: "variation",
      e: "exception",
      n: "base",
    };
    const want = kindOf[r.id.charAt(0)];
    const sourcedPlural = r.id.startsWith("n:") && r.kind === "plural";
    if (ID.test(r.id) && want !== undefined && r.kind !== want && !sourcedPlural)
      add("L-02", r, `an ${r.id.charAt(0)}: row is a ${want} row, not ${r.kind}`);
    else byId.set(r.id, r);

    // L-03: the key is its own normal form.
    if (r.key === "" || lexiconKey(r.key) !== r.key)
      add("L-03", r, `key "${r.key}" changes under normalisation`);

    // L-04, L-09: syllables.
    if (r.kind === "exception") {
      if (r.syllables !== "") add("L-04", r, "an exception has no syllables");
    } else if (r.syllables === "") add("L-04", r, "no syllables");
    else {
      if (!spells(r.key, r.syllables)) add("L-04", r, `"${r.syllables}" does not spell "${r.key}"`);
      const counts = r.syllables
        .split(/[+\s]+/)
        .filter((s) => s !== "")
        .map(weighed);
      if (Array.from(r.key.replace(/\s/g, "")).length > 2 && counts.some((n) => n < 1 || n > 5))
        add("L-09", r, `syllable letter counts ${counts.join(",")}; weights need 1–5`);
    }

    // L-05: senses, collected below (a non-integer sense is L-06).
    (senses.get(r.key) ?? senses.set(r.key, []).get(r.key))?.push(r);

    // L-06: enumerations and numbers.
    if (!KINDS.includes(r.kind)) add("L-06", r, `kind "${r.kind}"`);
    if (r.kind === "base") {
      const parts = r.language.split(",");
      if (parts.some((p) => !LANGUAGES.has(p)) || new Set(parts).size !== parts.length)
        add("L-06", r, `language "${r.language}"`);
      if (parts.length > 1 && parts.includes("unknown")) add("L-06", r, "unknown in a list");
    } else if (r.language !== "") add("L-06", r, `a ${r.kind} takes its base's language`);
    for (const k of ["sense", "freq", "prior"] as const) {
      const v = r.cells[COLUMNS.indexOf(k)] ?? "";
      if (v !== "" && !INT.test(v)) add("L-06", r, `${k} "${v}"`);
    }
    if ((r.cells[COLUMNS.indexOf("prior")] ?? "") === "") add("L-06", r, "prior is empty");
    if ((r.cells[COLUMNS.indexOf("rime")] ?? "") !== "")
      add("L-06", r, "rime is reserved (empty in v1)");

    // L-07: codes exactly for exceptions.
    if ((r.kind === "exception") !== (r.codes !== ""))
      add("L-07", r, "codes are set exactly for exceptions");
    if (r.codes !== "" && !CODES.test(r.codes)) add("L-07", r, `codes "${r.codes}"`);

    // L-10: no placeholders in shipped columns (everything but note).
    COLUMNS.forEach((col, i) => {
      if (col !== "note" && PLACEHOLDER.test(r.cells[i] ?? ""))
        add("L-10", r, `${col} "${r.cells[i]}"`);
    });

    // L-11: the file of its initial letter.
    if (r.key !== "" && fileFor(r.key) !== r.file) add("L-11", r, `belongs in ${fileFor(r.key)}`);
  }

  // L-08: parents.
  for (const r of rows) {
    const child = r.kind === "plural" || r.kind === "variation";
    if (!child) {
      if (r.parent !== "") add("L-08", r, `a ${r.kind} has no parent`);
      continue;
    }
    const p = byId.get(r.parent);
    if (p === undefined)
      add("L-08", r, r.parent === "" ? "no parent" : `parent ${r.parent} does not exist`);
    else if (p.kind !== "base") add("L-08", r, `parent ${r.parent} is a ${p.kind}`);
  }

  // L-05: among base rows, (key, sense) unique and senses 0..n-1 without
  // gaps; other rows are readings of their own table and have sense 0.
  for (const [key, rs] of senses) {
    const bySense = new Map<number, Row>();
    for (const r of rs) {
      if (r.sense < 0) continue;
      if (r.kind !== "base") {
        if (r.sense !== 0) add("L-05", r, `a ${r.kind} must have sense 0`);
        continue;
      }
      const other = bySense.get(r.sense);
      if (other !== undefined) add("L-05", r, `sense ${r.sense} of "${key}" also on ${other.id}`);
      else bySense.set(r.sense, r);
    }
    const max = Math.max(-1, ...bySense.keys());
    if (bySense.size !== max + 1) {
      const r = rs.find((x) => x.kind === "base");
      if (r !== undefined) add("L-05", r, `senses of "${key}" have a gap`);
    }
  }

  // L-11: sorted within each file.
  const perFile = new Map<string, Row[]>();
  for (const r of rows) (perFile.get(r.file) ?? perFile.set(r.file, []).get(r.file))?.push(r);
  for (const rs of perFile.values())
    for (let i = 1; i < rs.length; i++) {
      const a = rs[i - 1];
      const b = rs[i];
      if (a !== undefined && b !== undefined && compareRows(a, b) >= 0)
        add("L-11", b, `out of order after ${a.id}`);
    }

  // L-12: weights against legacy, as warnings.
  if (legacyWeights !== undefined)
    for (const f of lintWeights(rows, legacyWeights)) {
      const r = byId.get(f.id);
      out.push({
        rule: "L-12",
        level: "warning",
        id: f.id,
        file: r?.file ?? "migration/legacy-weights.tsv",
        line: r?.line ?? 0,
        message: f.message,
      });
    }

  // L-13: a superseded 2015 row exists, names its source, and its
  // replacement is an n: row of the same word (ADR-049).
  if (superseded !== undefined) {
    const at = (line: number, id = "") => ({ id, file: SUPERSEDED_FILE, line });
    try {
      const seen = new Set<string>();
      for (const s of parseSuperseded(superseded, SUPERSEDED_FILE)) {
        const r = byId.get(s.id);
        const by = s.by === "" ? undefined : byId.get(s.by);
        if (seen.has(s.id)) add("L-13", at(s.line, s.id), "listed twice");
        else if (r === undefined) add("L-13", at(s.line, s.id), "no such row");
        else if (s.id.startsWith("n:"))
          add("L-13", at(s.line, s.id), "an n: row is not a 2015 row");
        else if (s.by !== "" && by === undefined)
          add("L-13", at(s.line, s.id), `by ${s.by} is not a row`);
        else if (by !== undefined && !by.id.startsWith("n:"))
          add("L-13", at(s.line, s.id), `by ${s.by} is not an n: row`);
        else if (by !== undefined && by.key !== r.key)
          add("L-13", at(s.line, s.id), `by ${s.by} is another word`);
        else if (s.source.trim() === "") add("L-13", at(s.line, s.id), "no source");
        seen.add(s.id);
      }
    } catch (e) {
      add("L-13", at(0), e instanceof Error ? e.message : String(e));
    }
  }

  // Baseline: every entry must still be needed.
  for (const b of baseline) {
    const k = `${b.rule} ${b.id}`;
    if (!BASELINABLE.has(b.rule))
      out.push({
        rule: "baseline",
        level: "error",
        id: b.id,
        file: "lint-baseline.tsv",
        line: 0,
        message: `${b.rule} cannot be baselined`,
      });
    else if (!used.has(k))
      out.push({
        rule: "baseline",
        level: "error",
        id: b.id,
        file: "lint-baseline.tsv",
        line: 0,
        message: `${b.rule} no longer fires; remove the entry`,
      });
  }
  return out;
}

const BASELINE_HEADER = "id\trule";

export function readBaseline(text: string): BaselineEntry[] {
  const lines = text.replace(/\n$/, "").split("\n");
  if (lines[0] !== BASELINE_HEADER) throw new Error("lint-baseline.tsv: header differs");
  const seen = new Set<string>();
  return lines.slice(1).map((l, i) => {
    const [id, rule, ...rest] = l.split("\t");
    if (id === undefined || rule === undefined || rest.length > 0)
      throw new Error(`lint-baseline.tsv:${i + 2}: expected two columns`);
    if (seen.has(l)) throw new Error(`lint-baseline.tsv:${i + 2}: ${rule} ${id} listed twice`);
    seen.add(l);
    return { id, rule };
  });
}

/** Baseline of every baselinable error, sorted by rule then ID. */
export function baselineFile(issues: readonly LexIssue[]): string {
  const entries = [
    ...new Set(issues.filter((i) => BASELINABLE.has(i.rule)).map((i) => `${i.id}\t${i.rule}`)),
  ].sort((a, b) => {
    const [ia = "", ra = ""] = a.split("\t");
    const [ib = "", rb = ""] = b.split("\t");
    return ra !== rb ? (ra < rb ? -1 : 1) : ia < ib ? -1 : ia > ib ? 1 : 0;
  });
  return `${[BASELINE_HEADER, ...entries].join("\n")}\n`;
}
