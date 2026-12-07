// SPDX-License-Identifier: GPL-2.0-only
// Legacy lexicon migration (WP-DAT-01; architecture document §7 "Legacy
// migration", App. B "Lexicon rows"). Pure: tables in, rows and report out.
// Reconciliation is enforced: for every table, rows read = rows written +
// rows dropped + rows held, or migrate() throws.

import { LEGACY_MARKS, lexiconKey, normalise, removeLegacyMarks } from "@zihaf/engine";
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
  /**
   * Legacy splits a syllable string on '+' and ' ' (`Scansion.cs:428–431`).
   * A no-break space is split here too; legacy kept it inside a syllable.
   */
  const syllables = (id: string, taqti: string): string => {
    if (/\u00a0/.test(taqti)) {
      step("no-break space in syllables treated as a separator");
      parityNotes.push({
        id,
        note: "a no-break space in the syllables is a separator here; legacy kept it inside a syllable",
      });
    }
    return taqti
      .split(/[+\s\u00a0]+/u)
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
  /**
   * Why legacy could never use this row, if it could not. Legacy looks a
   * word up with its marks removed and no surrounding space, by LIKE without
   * wildcards (`Scansion.cs:1671–1730`); utf8_general_ci does not ignore
   * trailing spaces in LIKE. Such rows were dead in legacy, so holding them
   * keeps parity and keeps unreviewed data out of the lexicon.
   */
  const unusable = (word: string): string | undefined => {
    if (word.includes("?")) return "character lost in the legacy dump (?)";
    if (word !== word.trim()) return "legacy never found it: stored word has surrounding space";
    // Legacy strips its 11 marks from the input (LEGACY_MARKS) and has no
    // way to type a stray mark such as a madda before a letter.
    if (Array.from(word).some((c) => LEGACY_MARKS.has(c) || /\p{M}/u.test(c)))
      return "legacy never found it: stored word has diacritics";
    const m = HOMOGRAPH.exec(word);
    if (/\d/u.test(m ? (m[1] ?? "") : word)) return "digit inside the word";
    return undefined;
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
  const heldIds = new Set<string>();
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
    const why =
      str(r[2]).trim() === "NF" || str(r[3]).trim() === "NF" ? "NF placeholder" : unusable(word);
    if (why) {
      counts.mastertable.held++;
      held.push({ table: "mastertable", id, word, reason: why });
      heldIds.add(id);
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
      syllables: syllables(id, str(r[3])),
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
      const parent = redirect.get(raw) ?? raw;
      parents.add(parent);
      // Duplicates are judged after the parent moves to the kept twin, so
      // two rows under twin parents become one.
      const sig = JSON.stringify([parent, ...r.slice(1)]);
      if (dups.has(sig)) {
        counts[table].dropped++;
        step("exact duplicate dropped");
        return;
      }
      dups.add(sig);
      if (parent !== raw) {
        step("parent moved to the kept duplicate");
        // Legacy reads variations by the first matching entry's ID, so it
        // never returned these through the entry (`Scansion.cs:1754–1761`).
        if (table === "variations") {
          parityNotes.push({
            id,
            note: `parent ${raw} was an exact duplicate of ${parent}; legacy never returned this variation through the entry`,
          });
        }
      }
      trimmed(r[1], r[2], r[3]);
      const word = str(r[1]);
      const why =
        str(r[2]).trim() === "NF" || str(r[3]).trim() === "NF" ? "NF placeholder" : unusable(word);
      if (why) {
        counts[table].held++;
        held.push({ table, id, word, reason: why });
        return;
      }
      const keyedRow = keyed(id, word);
      const { key, sense } = keyedRow;
      // A variation's own language is never used by legacy; keep it only as a note.
      const own = table === "variations" && r[4] !== null ? `own language "${str(r[4])}"` : "";
      // A child of a held entry stays (legacy also finds it by its own
      // word), with no parent; the note keeps the link for the reviewer.
      const orphan = heldIds.has(parent) ? `parent ${parent} is held for review` : "";
      if (orphan) step("parent held; link kept in the note");
      const note = [keyedRow.note, own, orphan].filter((x) => x !== "").join("; ");
      rows.push({
        id,
        key,
        sense,
        muarrab: clean(str(r[2])),
        syllables: syllables(id, str(r[3])),
        // Empty: legacy gives these rows the language of the base rows found
        // with them (`Scansion.cs:1742`, `:1769–1772`), never their own.
        language: "",
        kind,
        parent: orphan ? "" : parent,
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
      // Legacy read the first code as it was (`Scansion.cs:1685`).
      parityNotes.push({ id, note: "held: no first weight code, which legacy read as it was" });
      continue;
    }
    const why = unusable(word);
    if (why) {
      counts.exceptions.held++;
      held.push({ table: "exceptions", id, word, reason: why });
      continue;
    }
    const bad = codes.find((c) => !VALID_CODE.test(c));
    if (bad !== undefined) {
      counts.exceptions.held++;
      held.push({ table: "exceptions", id, word, reason: `invalid weight code "${bad}"` });
      // Legacy used this row; holding it changes parity.
      parityNotes.push({
        id,
        note: `held: invalid weight code "${bad}", which legacy used as it was`,
      });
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

  // Rows that only become identical after cleaning (spaces in codes, trailing
  // space in a word) are dropped too; the first in dump order stays. Rows
  // are in table order, so a dropped base row's children, which come later,
  // move to the kept row first and are then judged as duplicates there.
  const cleanSeen = new Map<string, string>();
  const moved = new Map<string, string>();
  const kept: LexRow[] = [];
  for (const row of rows) {
    const to = moved.get(row.parent);
    if (to !== undefined) {
      step("parent moved to the kept duplicate");
      if (row.kind === "variation")
        parityNotes.push({
          id: row.id,
          note: `parent ${row.parent} was a duplicate of ${to} after cleaning; legacy never returned this variation through the entry`,
        });
    }
    const r = to === undefined ? row : { ...row, parent: to };
    const sig = JSON.stringify([
      r.key,
      r.sense,
      r.muarrab,
      r.syllables,
      r.language,
      r.kind,
      r.parent,
      r.codes,
    ]);
    const first = cleanSeen.get(sig);
    if (first !== undefined) {
      if (r.kind === "base") moved.set(r.id, first);
      // TABLES is in id-prefix order: m, p, v, e.
      const table = TABLES["mpve".indexOf(r.id[0] ?? "")];
      if (!table) throw new Error(`migrate: bad id ${r.id}`);
      counts[table].written--;
      counts[table].dropped++;
      step("duplicate after cleaning dropped");
      continue;
    }
    cleanSeen.set(sig, r.id);
    kept.push(r);
  }
  rows.length = 0;
  rows.push(...kept);

  // Senses of the base rows run from 0 without gaps (L-05): a held or
  // dropped homograph leaves the others renumbered in sense order. Parity
  // reads homographs by ID, not by sense, so results do not change.
  const bases = new Map<string, LexRow[]>();
  for (const r of rows)
    if (r.kind === "base") (bases.get(r.key) ?? bases.set(r.key, []).get(r.key))?.push(r);
  const renumbered = new Map<LexRow, number>();
  for (const bs of bases.values())
    [...bs].sort(compareRows).forEach((r, i) => {
      if (r.sense !== i) renumbered.set(r, i);
    });
  rows.forEach((r, i) => {
    const sense = renumbered.get(r);
    if (sense === undefined) return;
    step("sense renumbered after a held or dropped homograph");
    rows[i] = { ...r, sense };
  });

  // Held rows that legacy could use change parity results.
  for (const h of held) {
    if (h.reason === "NF placeholder")
      parityNotes.push({ id: h.id, note: "held: NF placeholder, which legacy used as it was" });
  }
  // A last check of the bookkeeping. Every branch above updates exactly one
  // bucket, so this guards edits to this function; missed rows are caught
  // against the pinned counts in scripts/migrate-legacy.ts.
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
