// SPDX-License-Identifier: GPL-2.0-only
// The lexicon's words for the unknown-word model (WP-ENG-10, §6 "Unknown
// words"), and their split by lemma: forms of one word (a plural or
// variation and its parent, a derived form and its stem) are all in one
// part, so a test word's other forms never appear in training.

import {
  derivedReadings,
  hash53,
  type Lexicon,
  openLexicon,
  type Reading,
} from "@zihaf/engine/internal";
import { type BuiltReading, encodeLexicon } from "../lexicon/build.ts";
import type { LexRow } from "../lexicon/model.ts";

export interface TrainingWord {
  readonly key: string;
  /** The word's readings as weights, one each, in lexicon order. */
  readonly weights: readonly string[];
}

/** Every key of one word that has a weight. */
export function trainingWords(
  readings: ReadonlyMap<string, readonly BuiltReading[]>,
): TrainingWord[] {
  const out: TrainingWord[] = [];
  for (const [key, rs] of readings) {
    if (/\s/u.test(key)) continue;
    // A row a source contradicts is not taught to the model (ADR-049).
    const weights = [...new Set(rs.filter((r) => !r.parityOnly).map((r) => r.weight))].filter(
      (w) => w !== "",
    );
    if (weights.length > 0) out.push({ key, weights });
  }
  return out.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
}

/** The lexicon as if it did not have `key`, every other row read as found. */
const without = (lex: Lexicon, key: string): Lexicon => ({
  ...lex,
  find: (k) => (k === key ? -1 : lex.find(k)),
  readings: (k) =>
    k === key ? [] : lex.readings(k).map((r): Reading => ({ ...r, shadowed: false })),
});

/** Each word's lemma group, named by its first key in code point order. */
export function lemmaGroups(
  words: readonly TrainingWord[],
  readings: ReadonlyMap<string, readonly BuiltReading[]>,
  rows: readonly LexRow[],
): Map<string, string> {
  const parent = new Map(words.map((w) => [w.key, w.key]));
  const top = (k: string): string => {
    let x = k;
    for (let p = parent.get(x); p !== undefined && p !== x; p = parent.get(x)) x = p;
    parent.set(k, x);
    return x;
  };
  const join = (a: string, b: string | undefined): void => {
    if (b === undefined || !parent.has(a) || !parent.has(b)) return;
    const [x, y] = [top(a), top(b)];
    if (x < y) parent.set(y, x);
    else if (y < x) parent.set(x, y);
  };
  const keyOf = new Map(rows.map((r) => [r.id, r.key]));
  for (const r of rows) if (r.parent !== "") join(r.key, keyOf.get(r.parent));
  for (const [key, rs] of readings) for (const r of rs) join(key, keyOf.get(r.id));
  const lex = openLexicon(encodeLexicon(new Map(readings)).bytes);
  for (const { key } of words) {
    const d = derivedReadings(without(lex, key), key);
    for (const e of d?.from.flat() ?? []) join(key, keyOf.get(e.id));
  }
  return new Map(words.map((w) => [w.key, top(w.key)]));
}

export type Part = "train" | "validation" | "test";
/** Names the split; another name gives another one. */
export const SPLIT_SEED = "zihaf-g2p-1";

/** 80/10/10 by a hash of the lemma group. */
export function partOf(group: string): Part {
  const n = Number.parseInt(hash53(`${SPLIT_SEED} ${group}`).slice(-8), 16) % 10;
  return n === 0 ? "test" : n === 1 ? "validation" : "train";
}
