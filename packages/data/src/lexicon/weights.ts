// SPDX-License-Identifier: GPL-2.0-only
// Lint L-12 (App. B; WP-ENG-03): the lexicon's readings, weighed by the port
// of legacy `assignCode`, against the weights the legacy oracle gave the
// same readings in the pinned dump (data/lexicon/migration/legacy-weights.tsv,
// written by scripts/weights-parity.ts). A difference is a warning: a
// reviewed fix to a row is expected to change its weight, and the build
// report lists it for the reviewer.

import { assignCode, LegacyFault } from "@zihaf/engine/internal";
import type { LexRow } from "./model.ts";

/** Whether a reading weighs from its own row or its parent base row. */
export type Via = "own" | "parent";

export interface LegacyWeight {
  readonly id: string;
  readonly via: Via;
  /** Weight string, possibly empty, or `!` and the C# exception legacy threw. */
  readonly weight: string;
}

const HEADER = "id\tvia\tweight";
const WEIGHT = /^(?:[-=x]*|![A-Za-z]+)$/;

export function legacyWeightsFile(ws: readonly LegacyWeight[]): string {
  const sorted = [...ws].sort((a, b) => {
    if (a.id !== b.id) {
      const pa = a.id.slice(0, 2);
      const pb = b.id.slice(0, 2);
      if (pa !== pb) return pa < pb ? -1 : 1;
      return Number(a.id.slice(2)) - Number(b.id.slice(2));
    }
    if (a.via === b.via) return 0;
    return a.via === "own" ? -1 : 1;
  });
  return `${[HEADER, ...sorted.map((w) => `${w.id}\t${w.via}\t${w.weight}`)].join("\n")}\n`;
}

export function readLegacyWeights(text: string): LegacyWeight[] {
  const lines = text.replace(/\n$/, "").split("\n");
  if (lines[0] !== HEADER) throw new Error("legacy-weights.tsv: header differs");
  const seen = new Set<string>();
  return lines.slice(1).map((l, i) => {
    const [id, via, weight, ...rest] = l.split("\t");
    const at = `legacy-weights.tsv:${i + 2}`;
    if (id === undefined || via === undefined || weight === undefined || rest.length > 0)
      throw new Error(`${at}: expected three columns`);
    if (via !== "own" && via !== "parent") throw new Error(`${at}: via "${via}"`);
    if (!WEIGHT.test(weight)) throw new Error(`${at}: weight "${weight}"`);
    if (seen.has(`${id} ${via}`)) throw new Error(`${at}: ${id} ${via} listed twice`);
    seen.add(`${id} ${via}`);
    return { id, via, weight };
  });
}

/** What assignCode reads for one reading of the lexicon as it is now. */
export interface WeighInput {
  readonly word: string;
  readonly syllables: string;
  readonly arabic: boolean;
  readonly persian: boolean;
}

const idNumber = (r: LexRow): number => Number(r.id.slice(2));
const isSourced = (r: LexRow): boolean => r.id.startsWith("n:");

/**
 * The weighing input of each (row, via) in the lexicon, mirroring
 * src/legacy/contexts.ts: base rows by key in ID order; languages collected
 * up to the row (own) or over all base rows of the parent's key (parent).
 * Rows added from sources (`n:`) are weighed apart, so that their origins do
 * not change what the 2015 rows weigh (ADR-049).
 */
export function weighInputs(
  rows: readonly LexRow[],
): (id: string, via: Via) => WeighInput | string {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const bases = new Map<string, LexRow[]>();
  for (const r of rows)
    if (r.kind === "base") (bases.get(r.key) ?? bases.set(r.key, []).get(r.key))?.push(r);
  for (const bs of bases.values()) bs.sort((a, b) => idNumber(a) - idNumber(b));
  /** The base rows of a row's key that are, like the row, from 2015 or sourced. */
  const peers = (r: LexRow): LexRow[] =>
    (bases.get(r.key) ?? []).filter((b) => isSourced(b) === isSourced(r));
  const langs = (rs: readonly LexRow[]): string[] => rs.flatMap((r) => r.language.split(","));
  const input = (word: string, syllables: string, ls: readonly string[]): WeighInput => ({
    word,
    syllables,
    arabic: ls.includes("arabic"),
    persian: ls.includes("persian"),
  });
  return (id, via) => {
    const r = byId.get(id);
    if (r === undefined) return "the row is no longer in the lexicon";
    if (r.kind === "exception") return "an exception is not weighed";
    if (via === "own") {
      if (r.kind !== "base") return input(r.key, r.syllables, []);
      const bs = peers(r);
      return input(r.key, r.syllables, langs(bs.slice(0, bs.indexOf(r) + 1)));
    }
    const p = byId.get(r.parent);
    if (r.kind !== "variation" || p === undefined) return "no longer a variation with a parent";
    return input(p.key, r.syllables, langs(peers(p)));
  };
}

/** The port's weight for an input, or `!` and the exception legacy would throw. */
export function weigh(i: WeighInput): string {
  try {
    return assignCode({ ...i, modified: false });
  } catch (e) {
    if (e instanceof LegacyFault) return `!${e.exception}`;
    throw e;
  }
}

export interface WeightFinding {
  readonly id: string;
  readonly via: Via;
  readonly message: string;
}

/** L-12 findings: every recorded reading whose weight is not legacy's. */
export function lintWeights(
  rows: readonly LexRow[],
  legacy: readonly LegacyWeight[],
): WeightFinding[] {
  const inputs = weighInputs(rows);
  const out: WeightFinding[] = [];
  for (const w of legacy) {
    const i = inputs(w.id, w.via);
    if (typeof i === "string") {
      out.push({ id: w.id, via: w.via, message: `${w.via}: ${i}` });
      continue;
    }
    const got = weigh(i);
    if (got !== w.weight)
      out.push({
        id: w.id,
        via: w.via,
        message: `${w.via}: weighs "${got}", legacy "${w.weight}"`,
      });
  }
  return out;
}
