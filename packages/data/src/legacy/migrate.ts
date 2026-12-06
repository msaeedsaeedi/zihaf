// SPDX-License-Identifier: GPL-2.0-only
// Legacy lexicon migration (WP-DAT-01; architecture document §7 "Legacy
// migration", App. B "Lexicon rows"). Pure: tables in, rows and report out.
// Reconciliation is enforced: for every table, rows read = rows written +
// rows dropped + rows held, or migrate() throws.

import { lexiconKey, normalise, removeLegacyMarks } from "@zihaf/engine";
import type { Row, Value } from "./dump.ts";
import { mapLanguage } from "./language.ts";

export const TABLES = ["mastertable", "plurals", "variations", "exceptions"] as const;
export type Table = (typeof TABLES)[number];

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
}

export interface Held {
  readonly table: Table;
  readonly id: string;
  readonly word: string;
  readonly reason: string;
}

export interface Changed {
  readonly id: string;
  readonly legacy: string;
  readonly key: string;
}

export interface Counts {
  read: number;
  written: number;
  dropped: number;
  held: number;
}

export interface Report {
  readonly counts: Record<Table, Counts>;
  /** Cleaning steps and how many rows each touched. */
  readonly steps: Record<string, number>;
  /** Keys that differ from the legacy word without marks or digits. */
  readonly changedKeys: readonly Changed[];
  readonly held: readonly Held[];
  /** Rows whose cleaning may change parity-profile results (WP-QA-01 classifies them). */
  readonly parityNotes: readonly { id: string; note: string }[];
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

const str = (v: Value | undefined): string => (v === null || v === undefined ? "" : String(v));
const HOMOGRAPH = /^(.*?)\s*(\d+)$/su;
const VALID_CODE = /^[=\-x]+$/;

export function migrate(tables: ReadonlyMap<string, readonly Row[]>): {
  rows: LexRow[];
  report: Report;
} {
  const counts = Object.fromEntries(
    TABLES.map((t) => [t, { read: 0, written: 0, dropped: 0, held: 0 }]),
  ) as Record<Table, Counts>;
  const steps: Record<string, number> = {};
  const step = (name: string): void => {
    steps[name] = (steps[name] ?? 0) + 1;
  };
  const rows: LexRow[] = [];
  const held: Held[] = [];
  const changedKeys: Changed[] = [];
  const parityNotes: { id: string; note: string }[] = [];

  const clean = (s: string): string => normalise(s.trim()).text;
  /** Legacy splits a syllable string on '+' and ' ' (`Scansion.cs:428–431`). */
  const syllables = (taqti: string): string => {
    if (/ /.test(taqti)) step("no-break space in syllables treated as a separator");
    return taqti
      .split(/[+\s ]+/u)
      .filter((p) => p !== "")
      .map((p) => normalise(p).text)
      .join("+");
  };
  const keyed = (id: string, word: string): { key: string; sense: number; note: string } => {
    const m = HOMOGRAPH.exec(word.trim());
    let base = word.trim();
    let sense = 0;
    let note = "";
    if (m) {
      base = m[1] ?? "";
      sense = Number(m[2]);
      step("homograph digit suffix turned into sense");
      if (!/\s\d+$/u.test(word.trim())) {
        note = `legacy spelling "${word.trim()}" has no space before the digit; legacy never finds it`;
        parityNotes.push({ id, note });
      }
    }
    const key = lexiconKey(base);
    if (key === "") throw new Error(`migrate: ${id} has an empty key`);
    const legacy = removeLegacyMarks(base);
    if (key !== legacy) changedKeys.push({ id, legacy, key });
    return { key, sense, note };
  };
  const trimmed = (...fields: unknown[]): void => {
    if (fields.some((f) => typeof f === "string" && f !== f.trim()))
      step("leading or trailing white space trimmed");
  };

  // mastertable: (ID, Word, Muarrab, Taqti, Language, isVaried, isPlural).
  // isVaried and isPlural are dropped: they are true exactly when the entry
  // has variation or plural rows (checked below).
  const master = tables.get("mastertable") ?? [];
  const seen = new Map<string, string>();
  const redirect = new Map<string, string>();
  for (const r of master) {
    counts.mastertable.read++;
    const id = `m:${str(r[0])}`;
    const dup = JSON.stringify(r.slice(1));
    const first = seen.get(dup);
    if (first) {
      counts.mastertable.dropped++;
      redirect.set(id, first);
      step("exact duplicate dropped");
      continue;
    }
    seen.set(dup, id);
    const word = str(r[1]);
    trimmed(r[1], r[2], r[3]);
    if (str(r[2]).trim() === "NF" || str(r[3]).trim() === "NF") {
      counts.mastertable.held++;
      held.push({ table: "mastertable", id, word, reason: "NF placeholder" });
      continue;
    }
    const { key, sense, note } = keyed(id, word);
    const lang = mapLanguage(r[4] === null ? null : str(r[4]));
    if (lang.cleaned) step(`language ${lang.cleaned}`);
    if (lang.cleaned === "markup" || lang.cleaned === "whitespace" || lang.cleaned === "list") {
      parityNotes.push({
        id,
        note: `legacy language "${str(r[4])}" did not match R-WGT-020; now ${lang.value}`,
      });
    }
    rows.push({
      id,
      key,
      sense,
      muarrab: clean(str(r[2])),
      syllables: syllables(str(r[3])),
      language: lang.value,
      kind: "base",
      parent: "",
      codes: "",
      note,
    });
    counts.mastertable.written++;
  }
  const flagged = (col: number): Set<string> =>
    new Set(master.filter((r) => r[col] === "\u0001").map((r) => `m:${str(r[0])}`));
  const varied = flagged(5);
  const plural = flagged(6);

  // plurals: (parent ID, Word, Muarrab, Taqti); variations: the same plus
  // Language. Their own IDs are their 1-based positions in the dump.
  const child = (table: "plurals" | "variations", kind: Kind, flags: Set<string>): void => {
    const prefix = table === "plurals" ? "p" : "v";
    const parents = new Set<string>();
    const dups = new Set<string>();
    (tables.get(table) ?? []).forEach((r, i) => {
      counts[table].read++;
      const id = `${prefix}:${i + 1}`;
      const raw = `m:${str(r[0])}`;
      parents.add(redirect.get(raw) ?? raw);
      const sig = JSON.stringify(r);
      if (dups.has(sig)) {
        counts[table].dropped++;
        step("exact duplicate dropped");
        return;
      }
      dups.add(sig);
      const parent = redirect.get(raw) ?? raw;
      if (parent !== raw) step("parent moved to the kept duplicate");
      trimmed(r[1], r[2], r[3]);
      const word = str(r[1]);
      if (str(r[2]).trim() === "NF" || str(r[3]).trim() === "NF") {
        counts[table].held++;
        held.push({ table, id, word, reason: "NF placeholder" });
        return;
      }
      const { key, sense, note } = keyed(id, word);
      const lang = table === "variations" && r[4] !== null ? mapLanguage(str(r[4])) : { value: "" };
      rows.push({
        id,
        key,
        sense,
        muarrab: clean(str(r[2])),
        syllables: syllables(str(r[3])),
        // Empty: legacy gives these rows the language of the base rows found
        // with them (`Scansion.cs:1742`, `:1769–1772`), never their own.
        language: lang.value,
        kind,
        parent,
        codes: "",
        note,
      });
      counts[table].written++;
    });
    const a = [...parents].sort().join();
    const b = [...new Set([...flags].map((f) => redirect.get(f) ?? f))].sort().join();
    if (a !== b) throw new Error(`migrate: ${table} parents differ from the flagged entries`);
  };
  child("plurals", "plural", plural);
  child("variations", "variation", varied);

  // exceptions: (id, Word, Taqti, Taqti2, Taqti3); the three codes are kept
  // in legacy order in one row, separated by '|'.
  const exSeen = new Set<string>();
  for (const r of tables.get("exceptions") ?? []) {
    counts.exceptions.read++;
    const id = `e:${str(r[0])}`;
    const sig = JSON.stringify(r.slice(1));
    if (exSeen.has(sig)) {
      counts.exceptions.dropped++;
      step("exact duplicate dropped");
      continue;
    }
    exSeen.add(sig);
    const word = str(r[1]);
    trimmed(r[1], r[2], r[3], r[4]);
    // Legacy removes spaces from every code (`Scansion.cs:1685–1695`).
    const codes = [r[2], r[3], r[4]].map((c) => str(c).replaceAll(" ", "")).filter((c) => c !== "");
    if ([r[2], r[3], r[4]].some((c) => str(c).includes(" ")))
      step("spaces removed from exception codes");
    if (str(r[2]).replaceAll(" ", "") === "") {
      counts.exceptions.held++;
      held.push({ table: "exceptions", id, word, reason: "no first weight code" });
      continue;
    }
    const bad = codes.find((c) => !VALID_CODE.test(c));
    if (bad !== undefined) {
      counts.exceptions.held++;
      held.push({ table: "exceptions", id, word, reason: `invalid weight code "${bad}"` });
      continue;
    }
    const { key, sense, note } = keyed(id, word);
    rows.push({
      id,
      key,
      sense,
      muarrab: "",
      syllables: "",
      language: "",
      kind: "exception",
      parent: "",
      codes: codes.join("|"),
      note,
    });
    counts.exceptions.written++;
  }

  for (const t of TABLES) {
    const c = counts[t];
    if (c.read !== c.written + c.dropped + c.held) {
      throw new Error(`migrate: ${t} does not reconcile: ${JSON.stringify(c)}`);
    }
  }
  rows.sort(compareRows);
  return { rows, report: { counts, steps, changedKeys, held, parityNotes } };
}

/** Lexicon order: key, then sense, then legacy table and number. */
export function compareRows(a: LexRow, b: LexRow): number {
  if (a.key !== b.key) return a.key < b.key ? -1 : 1;
  if (a.sense !== b.sense) return a.sense - b.sense;
  const order = "mpve";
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
