// SPDX-License-Identifier: GPL-2.0-only
// Lookup parity (WP-ENG-02; R-LEX-001, R-LEX-060): the readings the built
// lexicon gives a key, against the codes and IDs the legacy oracle gave the
// same word as a one-word line (mode `words`) on the pinned dump. The oracle
// output is kept in data/lexicon/migration/legacy-readings.tsv, written by
// scripts/lexicon-parity.ts, so the check runs without Docker.

import type { LexRow } from "../legacy/migrate.ts";
import type { BuiltReading } from "./build.ts";

export interface LegacyLookup {
  /** The lexicon key sent to the oracle. */
  readonly key: string;
  /** Legacy's tokens for that line, joined by space (R-NRM-900 may change them). */
  readonly word: string;
  /** Legacy IDs: mastertable id; -id for an exception; the base id for a plural or variation; -1 for a rule. */
  readonly ids: string;
  /**
   * Codes joined by `|`, or `!` and the error. Kept as legacy returned them:
   * two held exceptions carry codes outside `-=x` (data/lexicon/migration/held.tsv).
   */
  readonly codes: string;
}

const HEADER = "key\tword\tids\tcodes";

export function legacyLookupsFile(ls: readonly LegacyLookup[]): string {
  const sorted = [...ls].sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  return `${[HEADER, ...sorted.map((l) => `${l.key}\t${l.word}\t${l.ids}\t${l.codes}`)].join("\n")}\n`;
}

export function readLegacyLookups(text: string): LegacyLookup[] {
  const lines = text.replace(/\n$/, "").split("\n");
  if (lines[0] !== HEADER) throw new Error("legacy-readings.tsv: header differs");
  const seen = new Set<string>();
  return lines.slice(1).map((l, i) => {
    const [key, word, ids, codes, ...rest] = l.split("\t");
    const at = `legacy-readings.tsv:${i + 2}`;
    if (
      key === undefined ||
      word === undefined ||
      ids === undefined ||
      codes === undefined ||
      rest.length > 0
    )
      throw new Error(`${at}: expected four columns`);
    if (!/^(?:-?[0-9]+(?:,-?[0-9]+)*)?$/.test(ids)) throw new Error(`${at}: ids "${ids}"`);
    if (seen.has(key)) throw new Error(`${at}: ${key} listed twice`);
    seen.add(key);
    return { key, word, ids, codes };
  });
}

/** The legacy ID of a reading, or undefined if legacy has no such row. */
export function legacyId(
  r: Pick<BuiltReading, "id" | "source">,
  byId: ReadonlyMap<string, LexRow>,
): string | undefined {
  if (r.source === "alif-final") return "-1";
  const n = r.id.slice(2);
  switch (r.id.charAt(0)) {
    case "m":
      return n;
    case "e":
      return `-${n}`;
    case "p":
    case "v": {
      // Legacy's first column of Plurals and Variations is the base row's id.
      const parent = byId.get(r.id)?.parent ?? "";
      return parent.startsWith("m:") ? parent.slice(2) : undefined;
    }
    default:
      return undefined;
  }
}

export interface LookupDifference {
  readonly key: string;
  readonly legacy: string;
  readonly built: string;
}

/** What legacy returns for a key, as the built lexicon predicts it. */
export function predictLegacy(
  readings: readonly BuiltReading[],
  byId: ReadonlyMap<string, LexRow>,
): { ids: string; codes: string } {
  const visible = readings.filter((r) => !r.shadowed);
  // Legacy adds an exception's id once per row, however many codes it has
  // (Scansion.cs:1683–1701).
  const ids = visible
    .filter((r, i) => r.source !== "exception" || visible[i - 1]?.id !== r.id)
    .map((r) => legacyId(r, byId) ?? "?");
  return { ids: ids.join(","), codes: visible.map((r) => r.weight).join("|") };
}

/** Every key whose readings differ from what legacy gave its word. */
export function compareLookups(
  built: ReadonlyMap<string, readonly BuiltReading[]>,
  legacy: readonly LegacyLookup[],
  rows: readonly LexRow[],
): LookupDifference[] {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const out: LookupDifference[] = [];
  for (const l of legacy) {
    const p = predictLegacy(built.get(l.key) ?? [], byId);
    if (p.ids !== l.ids || p.codes !== l.codes)
      out.push({ key: l.key, legacy: `${l.ids} ${l.codes}`, built: `${p.ids} ${p.codes}` });
  }
  return out;
}

/** Why a key's readings differ from legacy's. */
export type DifferenceCause =
  /** R-NRM-900 rewrites the token before lookup, so legacy looked up another word. */
  | "token"
  /** The key was changed by normalisation (migration/changed-keys.tsv). */
  | "key"
  /** Legacy reads a row the migration dropped as a duplicate or held, or a held parent. */
  | "removed"
  /** Same rows, different weights: an L-12 warning. */
  | "weight"
  | "unexplained";

/**
 * The cause of one difference. `changedKeys` are the new keys of
 * migration/changed-keys.tsv.
 */
export function differenceCause(
  d: LookupDifference,
  legacy: LegacyLookup,
  rows: readonly LexRow[],
  changedKeys: ReadonlySet<string>,
): DifferenceCause {
  if (legacy.word !== legacy.key) return "token";
  if (changedKeys.has(d.key)) return "key";
  const [lids = "", lcodes = ""] = d.legacy.split(" ");
  const [bids = "", bcodes = ""] = d.built.split(" ");
  if (lids === bids) return lcodes === bcodes ? "unexplained" : "weight";
  const known = new Set<string>();
  for (const r of rows) {
    if (r.id.startsWith("m:")) known.add(r.id.slice(2));
    if (r.id.startsWith("e:")) known.add(`-${r.id.slice(2)}`);
  }
  const li = lids === "" ? [] : lids.split(",");
  const bi = bids === "" ? [] : bids.split(",");
  const lc = lcodes === "" ? [] : lcodes.split("|");
  const isGone = (i: string): boolean => i !== "-1" && !known.has(i);
  // Every row legacy read for the key was removed: the next source in
  // R-LEX-001 order is now the visible one.
  if (li.length > 0 && li.every(isGone)) return "removed";
  // Otherwise every row the built lexicon reads, legacy reads too, apart from
  // the R-LEX-060 reading (-1) and readings whose parent is held (?).
  if (!bi.every((i) => i === "-1" || i === "?" || li.includes(i))) return "unexplained";
  const gone = li.some(isGone);
  const heldParent = bi.includes("?");
  // A plural or variation dropped as an exact duplicate repeats its base id and code.
  const pairs = li.length === lc.length ? li.map((i, k) => `${i} ${lc[k]}`) : [];
  const repeated = new Set(pairs).size < pairs.length;
  // The rows both read must still weigh as legacy weighed them.
  const bc = bcodes === "" ? [] : bcodes.split("|");
  // Ids and codes align unless an exception row has several codes; then
  // only the codes can be compared, and only an R-LEX-060 reading may be new.
  if (li.length === lc.length && bi.length === bc.length) {
    const ok = bi.every(
      (i, k) => i === "-1" || i === "?" || li.some((j, m) => j === i && lc[m] === bc[k]),
    );
    if (!ok) return "unexplained";
  } else if (bc.filter((c) => !lc.includes(c)).length > bi.filter((i) => i === "-1").length)
    return "unexplained";
  return gone || heldParent || repeated ? "removed" : "unexplained";
}
