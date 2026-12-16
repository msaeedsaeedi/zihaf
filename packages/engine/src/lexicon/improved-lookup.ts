// SPDX-License-Identifier: GPL-2.0-only
// Lookup in the improved profile (WP-ENG-15, #109): R-LEX-001's sources in
// order, each after the lexicon a switch with a floor cost until WP-ENG-09
// learns it (ADR-028).
//
// 1. The lexicon artefact: every row of the key, shadowed ones included,
//    and the ں variant of a ن entry (R-WGT-050) at `lex.noon_variant`.
// 2. Suffix derivation (R-LEX-020) at `lex.derived`: legacy's derivation,
//    run on the same view of the lexicon, so a stem is any row the improved
//    profile reads. Where legacy's code would throw, the word gets nothing.
// 3. Compound split (R-LEX-030) at `lex.compound`: the first cut, ZWNJ
//    boundaries first (R-TOK-010), then from the left, where both parts have
//    readings (the second may derive, at its cost too) and each has at least
//    two letters. A one-letter part found in the lexicon gave junk such as
//    پ + ہنے; measured, it fitted fewer of Ghalib's checked lines. Unlike
//    legacy, a short part is never weighed by letter count (R-LEX-050's
//    lists are #110).
//
// A word with izafat written as a hamza on its last letter (بادۂ, شوخئ) is
// looked up without it (R-NRM-014, R-NRM-016): the lexicon has بادہ, شوخی.
// Final ئ only before another word.
//
// The unknown-word model (R-G2P-001, `lex.model`) is WP-ENG-10 (#34).

import { derivedReadings } from "./legacy-lookup.ts";
import type { Source } from "./format.ts";
import type { Lexicon } from "./read.ts";

const HEH_GOAL = "ہ";
const HEH_GOAL_HAMZA = "ۂ";
const YEH = "ی";
const YEH_HAMZA = "ئ";

/** Which sources after the lexicon's own rows are read (engine configuration). */
export interface LookupSwitches {
  readonly derived: boolean;
  readonly compound: boolean;
  readonly noonVariant: boolean;
}

/** Costs of the lookup sources (§6 "Stage 6"). */
export interface LookupCosts {
  /** `lex.derived`: a reading from suffix derivation (R-LEX-020). */
  readonly derived: number;
  /** `lex.compound`: a reading from the compound split (R-LEX-030). */
  readonly compound: number;
  /** `lex.noon_variant`: the ں variant of a ن entry (R-WGT-050). */
  readonly noonVariant: number;
}

/** A floor of 1 for each until WP-ENG-09 learns the costs. */
export const PROVISIONAL_LOOKUP_COSTS: LookupCosts = { derived: 1, compound: 1, noonVariant: 1 };

export type LookupSource = Source | "derived" | "compound";

/** One reading of a word, with where it came from and what it costs. */
export interface LookupReading {
  readonly weight: string;
  readonly source: LookupSource;
  /** Lexicon rows used: the word's own, the stem's, or both parts'. */
  readonly ids: readonly string[];
  /** Rules that made the reading (R-LEX-060, R-WGT-050, R-LEX-020, R-LEX-030). */
  readonly rules: readonly string[];
  readonly cost: number;
}

const SOURCE_RULE: Partial<Record<Source, string>> = {
  "alif-final": "R-LEX-060",
  "noon-ghunna": "R-WGT-050",
};

/** The lexicon's rows the improved profile reads: all, the ں variant only when on. */
const rows = (lex: Lexicon, key: string, sw: LookupSwitches) =>
  lex.find(key) < 0
    ? []
    : lex.readings(key).filter((r) => sw.noonVariant || r.source !== "noon-ghunna");

/**
 * Step 1: the key's rows, one reading per weight in lexicon order, the rows
 * of a repeated weight merged into the first (R-LEX-001).
 */
function fromLexicon(
  lex: Lexicon,
  key: string,
  sw: LookupSwitches,
  costs: LookupCosts,
): LookupReading[] {
  const out: { weight: string; source: Source; ids: string[]; rules: string[]; cost: number }[] =
    [];
  for (const r of rows(lex, key, sw)) {
    const same = out.find((x) => x.weight === r.weight);
    if (same) {
      same.ids.push(r.id);
      continue;
    }
    const rule = SOURCE_RULE[r.source];
    out.push({
      weight: r.weight,
      source: r.source,
      ids: [r.id],
      rules: rule ? [rule] : [],
      cost: r.source === "noon-ghunna" ? costs.noonVariant : 0,
    });
  }
  return out;
}

/**
 * The lexicon as derivation sees it in the improved profile: every row the
 * improved lookup reads counts as found, shadowed or not.
 */
function improvedView(lex: Lexicon, sw: LookupSwitches): Lexicon {
  return {
    keys: lex.keys,
    records: lex.records,
    find: (key) => lex.find(key),
    readings: (key) => rows(lex, key, sw).map((r) => (r.shadowed ? { ...r, shadowed: false } : r)),
    keyList: () => lex.keyList(),
  };
}

/** Step 2: suffix derivation at `lex.derived`. */
function fromDerivation(view: Lexicon, key: string, costs: LookupCosts): LookupReading[] {
  const d = derivedReadings(view, key);
  if (!d) return [];
  // One reading per weight, as for the lexicon's rows: a stem with several
  // rows of one weight derives that weight once.
  const out: { weight: string; source: "derived"; ids: string[]; rules: string[]; cost: number }[] =
    [];
  d.codes.forEach((weight, k) => {
    const ids = (d.from[k] ?? []).map((e) => e.id);
    const same = out.find((x) => x.weight === weight);
    if (same) same.ids.push(...ids);
    else out.push({ weight, source: "derived", ids, rules: ["R-LEX-020"], cost: costs.derived });
  });
  return out;
}

/** Shortest part of a compound split, in letters. */
export const MIN_SPLIT_PART = 2;

/** Step 3: the first cut where both parts have readings, at `lex.compound`. */
function fromSplit(
  lex: Lexicon,
  view: Lexicon,
  key: string,
  joins: readonly number[],
  sw: LookupSwitches,
  costs: LookupCosts,
): LookupReading[] {
  const inside = (i: number): boolean => i >= MIN_SPLIT_PART && key.length - i >= MIN_SPLIT_PART;
  const cuts = [...new Set(joins.filter(inside))];
  for (let i = MIN_SPLIT_PART; inside(i); i++) if (!cuts.includes(i)) cuts.push(i);
  for (const i of cuts) {
    const head = fromLexicon(lex, key.slice(0, i), sw, costs);
    if (head.length === 0) continue;
    const rest = key.slice(i);
    let tail = fromLexicon(lex, rest, sw, costs);
    if (tail.length === 0 && sw.derived) tail = fromDerivation(view, rest, costs);
    if (tail.length === 0) continue;
    // One reading per weight, as for the other sources: two pairs of parts
    // with one joined weight merge their rows into the cheaper pair.
    const out: LookupReading[] = [];
    for (const a of head)
      for (const b of tail) {
        const r: LookupReading = {
          weight: a.weight + b.weight,
          source: "compound",
          ids: [...a.ids, ...b.ids],
          rules: [...new Set([...a.rules, ...b.rules]), "R-LEX-030"],
          cost: a.cost + b.cost + costs.compound,
        };
        const k = out.findIndex((x) => x.weight === r.weight);
        if (k < 0) out.push(r);
        else {
          const [first, second] = out[k]!.cost <= r.cost ? [out[k]!, r] : [r, out[k]!];
          out[k] = {
            ...first,
            ids: [...first.ids, ...second.ids.filter((i) => !first.ids.includes(i))],
          };
        }
      }
    return out;
  }
  return [];
}

/** The first source that has readings of a key as it is spelt (R-LEX-001). */
function readingsOf(
  lex: Lexicon,
  word: { readonly key: string; readonly joins: readonly number[] },
  sw: LookupSwitches,
  costs: LookupCosts,
): LookupReading[] {
  const own = fromLexicon(lex, word.key, sw, costs);
  if (own.length > 0) return own;
  const view = improvedView(lex, sw);
  if (sw.derived) {
    const d = fromDerivation(view, word.key, costs);
    if (d.length > 0) return d;
  }
  return sw.compound ? fromSplit(lex, view, word.key, word.joins, sw, costs) : [];
}

/** A word's readings, and the word as the cross-word rules should see it. */
export interface ImprovedLookup {
  readonly readings: readonly LookupReading[];
  /**
   * The word without its izafat hamza, when that is what was looked up and
   * the hamza joins it to a next word: the izafat rules (R-CRW-011) apply.
   */
  readonly izafatOn: string | null;
}

/**
 * The improved profile's readings of a word (R-LEX-001): the first source
 * that has any. Empty when none does (`lex.unknown_word`).
 *
 * A key in final ۂ or ئ with no reading of its own is read as the word in
 * final ہ or ی (R-NRM-014, R-NRM-016). Final ئ is izafat only before
 * another word, and not where the lexicon has the word in ئی: there the ئ is that
 * word with its last letter left off (کئ for کئی), and reading it as izafat
 * on کی would be a guess.
 */
export function lookupImproved(
  lex: Lexicon,
  word: {
    readonly key: string;
    readonly joins: readonly number[];
    /** Whether another word follows on the line. */
    readonly followed?: boolean;
  },
  sw: LookupSwitches,
  costs: LookupCosts = PROVISIONAL_LOOKUP_COSTS,
): ImprovedLookup {
  const { key, joins, followed = false } = word;
  const plain = readingsOf(lex, word, sw, costs);
  const last = key[key.length - 1];
  const heh = last === HEH_GOAL_HAMZA;
  if (plain.length > 0 || key.length < 2 || !(heh || (last === YEH_HAMZA && followed)))
    return { readings: plain, izafatOn: null };
  if (!heh && fromLexicon(lex, `${key}${YEH}`, sw, costs).length > 0)
    return { readings: [], izafatOn: null };
  const base = key.slice(0, -1) + (heh ? HEH_GOAL : YEH);
  const readings = readingsOf(lex, { key: base, joins }, sw, costs).map((r) => ({
    ...r,
    rules: [...r.rules, heh ? "R-NRM-014" : "R-NRM-016"],
  }));
  return { readings, izafatOn: readings.length > 0 && followed ? base : null };
}
