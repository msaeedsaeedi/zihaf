// SPDX-License-Identifier: GPL-2.0-only
// The improved profile's final-vowel rules on a word's own lexicon rows
// (WP-ENG-16, #110), each a switch with a floor cost until WP-ENG-09
// learns it (ADR-028). The artefact keeps legacy's weights (R-WGT-010);
// these rules reprice them at lookup time.
//
// - R-LEX-050: the closed lists of handbook §2.1, with چھ and پہ always
//   short (Thiesen §293), and کہ and نہ long only at a cost (A10).
// - R-WGT-020: legacy keeps a final long vowel long in Arabic words in ا or
//   ی and Persian words in ا (Scansion.cs:457–518). The sources allow it
//   short, rarely (Thiesen §298, §301; handbook §2.2), so the improved
//   profile adds the short final at a cost (A1).
//
// - R-LEX-040: ایک, میرا, تیرا and the inflected forms also read as اک, مرا,
//   ترا, and نہیں as one long syllable, each at a cost (A6).
// - R-WGT-030: a row whose final cluster is marked with a jazm (دوسْت) ends
//   `=-`, where legacy's assignCode gives `=--`.
//
// R-LEX-060's cost is not a switch: it is set in the lexicon step
// (./improved-lookup.ts), and a cost variant measures it.

import { removeAraab } from "../weights/legacy.ts";

/** Which reading rules are on (engine configuration). */
export interface ReadingSwitches {
  /** R-LEX-050's closed lists. */
  readonly lists: boolean;
  /** R-WGT-020's short final of an Arabic or Persian word. */
  readonly loanShort: boolean;
  /** R-WGT-030's final cluster. */
  readonly finalCluster: boolean;
  /** R-LEX-040's spelling variants. */
  readonly spelling: boolean;
}

/** Costs of the reading rules (§6 "Stage 6"). */
export interface ReadingCosts {
  /** `wgt.flex_unlisted`: a two-letter word not on a list, read short (R-LEX-050). */
  readonly flexUnlisted: number;
  /** `wgt.short_listed_long`: کہ, نہ or پہ read long (R-LEX-050, A10). */
  readonly shortListedLong: number;
  /** `wgt.long_listed_short`: گو, یا, واں or یاں read short (R-LEX-050). */
  readonly longListedShort: number;
  /** `wgt.loan_final_short`: an Arabic or Persian word's final long read short (R-WGT-020). */
  readonly loanFinalShort: number;
  /** `lex.spelt_full`: ایک, میرا or تیرا and its forms, read as اک, مرا, ترا (R-LEX-040). */
  readonly speltFull: number;
  /** `lex.nahin_one`: نہیں read as one long syllable (R-LEX-040). */
  readonly nahinOne: number;
}

/** Handbook §2.1: flexible monosyllables, long or short at no cost. */
export const FLEXIBLE_WORDS: ReadonlySet<string> = new Set([
  "بھی",
  "تو",
  "تھا",
  "تھے",
  "تھی",
  "جو",
  "دو",
  "سا",
  "سے",
  "سی",
  "کا",
  "کے",
  "کی",
  "کو",
  "میں",
  "نے",
  "وہ",
  "یہ",
  "ہو",
  "ہوں",
  "ہی",
  "ہے",
  "ہیں",
  "یوں",
]);

/** Handbook §2.1: always long. */
export const LONG_WORDS: ReadonlySet<string> = new Set(["تا", "گو", "یا", "واں", "یاں"]);
/**
 * Short at a cost: the handbook's glossary has rare or archaic short
 * readings of گو and یا, and §2.1 has واں and یاں short "once in a while"
 * in older poetry. No source gives تا short.
 */
const SHORT_AT_COST: ReadonlySet<string> = new Set(["گو", "یا", "واں", "یاں"]);

/**
 * Always short: بہ، کہ، نہ (handbook §2.1); چھ and پہ (Thiesen §293, whose
 * long forms are written چھے and پر).
 */
export const SHORT_WORDS: ReadonlySet<string> = new Set(["بہ", "کہ", "نہ", "چھ", "پہ"]);
/**
 * Long at a cost: کہ and نہ (A10: Thiesen §295, and the handbook's Mir);
 * پہ, which the handbook's glossary has flexible. Without it, lines by Dagh,
 * Zauq, Nazir, Momin and Sauda with سر پہ, دل پہ read long stopped fitting
 * (behaviour diff, #110); decided by the maintainer, 20 Dec 2026.
 */
const LONG_AT_COST: ReadonlySet<string> = new Set(["کہ", "نہ", "پہ"]);

/**
 * R-LEX-040: a word spelt in full and the short spelling it is read as
 * (Thiesen §312, §317; handbook §7), with that spelling's weights.
 */
export const SPELT_FULL: ReadonlyMap<string, { readonly short: string; readonly weight: string }> =
  new Map([
    ["ایک", { short: "اک", weight: "=" }],
    ["میرا", { short: "مرا", weight: "-x" }],
    ["میری", { short: "مری", weight: "-x" }],
    ["میرے", { short: "مرے", weight: "-x" }],
    ["تیرا", { short: "ترا", weight: "-x" }],
    ["تیری", { short: "تری", weight: "-x" }],
    ["تیرے", { short: "ترے", weight: "-x" }],
  ]);
/** R-LEX-040: `=` "whether written" نئیں or نہیں (Thiesen §307, §310). */
const NAHIN = "نہیں";

/** One reading as the lexicon step gives it. */
export interface RowReading {
  readonly weight: string;
  /** A lexicon source (`Source`) or a lookup step's. */
  readonly source: string;
  /** Lexicon rows used (provenance, `entryIds`). */
  readonly ids: readonly string[];
  readonly rules: readonly string[];
  readonly cost: number;
  /** The letters under each weight (R-WGT-090). */
  readonly syllables: readonly string[] | null;
}

const VOWEL_FINAL = new Set(["ا", "ی", "ے", "و", "ہ"]);

/** The key as legacy counts its letters: no marks, ھ or ں (R-WGT-010). */
const counted = (key: string): string => removeAraab(key).replace(/[ھں]/gu, "");

const union = (a: readonly string[], b: readonly string[]): string[] => [...new Set([...a, ...b])];

/** One reading per weight, the cheaper kept in the first place, both rows cited. */
function merge<R extends RowReading>(rs: readonly R[]): R[] {
  const out: R[] = [];
  for (const r of rs) {
    const k = out.findIndex((x) => x.weight === r.weight);
    if (k < 0) {
      out.push(r);
      continue;
    }
    const was = out[k] as R;
    out[k] = { ...(r.cost < was.cost ? r : was), ids: union(was.ids, r.ids) };
  }
  return out;
}

/** R-LEX-050: a listed word, or an unlisted two-letter key ending in a vowel letter. */
function lists<R extends RowReading>(
  key: string,
  rs: readonly R[],
  costs: ReadingCosts,
): readonly R[] {
  if (FLEXIBLE_WORDS.has(key)) return rs;
  const tag = (r: R, weight: string, cost: number): R => ({
    ...r,
    weight,
    cost,
    rules: [...r.rules, "R-LEX-050"],
  });
  // A listed word's readings come from the list, not from one row: each cites them all.
  const all = rs.reduce<string[]>((a, r) => union(a, r.ids), []);
  const listed = (r: R, weight: string, cost: number): R => ({ ...tag(r, weight, cost), ids: all });
  const first = rs[0];
  if (first === undefined) return rs;
  if (SHORT_WORDS.has(key)) {
    const short = listed(first, "-", 0);
    return LONG_AT_COST.has(key) ? [short, listed(first, "=", costs.shortListedLong)] : [short];
  }
  if (LONG_WORDS.has(key)) {
    const long = listed(first, "=", 0);
    return SHORT_AT_COST.has(key) ? [long, listed(first, "-", costs.longListedShort)] : [long];
  }
  // چھ is listed above, though legacy counts it as one letter.
  const bare = counted(key);
  if (bare.length !== 2 || !VOWEL_FINAL.has(bare[1] ?? "")) return rs;
  // Unlisted: a flexible reading becomes long, and short at a cost.
  return merge(
    rs.flatMap((r) =>
      r.weight === "x" ? [tag(r, "=", r.cost), tag(r, "-", r.cost + costs.flexUnlisted)] : [r],
    ),
  );
}

/**
 * R-WGT-020: a row of three letters or more whose final long vowel legacy
 * kept long. In the artefact that is exactly a final `=` after ا or ی,
 * since assignCode makes every other final long after ا ی ے و ہ ؤ an `x`
 * (unless the key ends in ں, below). Legacy reads the language of any row
 * of the key (Scansion.cs:1742), so a row of another language can carry it.
 * Legacy's exceptions table and R-LEX-060's extra reading are left alone.
 */
function loanShort<R extends RowReading>(
  key: string,
  rs: readonly R[],
  costs: ReadingCosts,
): readonly R[] {
  // A final ں makes the syllable long by itself (R-WGT-050), so there the
  // final `=` is not the ban's: زمیں, نشاں. 1,283 keys of the artefact.
  if (key.endsWith("ں")) return rs;
  const bare = counted(key);
  const last = bare[bare.length - 1];
  if (bare.length < 3 || (last !== "ا" && last !== "ی")) return rs;
  const added = rs
    .filter((r) => r.weight.endsWith("=") && r.source !== "exception" && r.source !== "alif-final")
    .map((r) => ({
      ...r,
      weight: `${r.weight.slice(0, -1)}-`,
      cost: r.cost + costs.loanFinalShort,
      rules: [...r.rules, "R-WGT-020"],
    }));
  return merge([...rs, ...added]);
}

/** R-LEX-040: the short reading of a full spelling, last and at its cost. */
function spelling<R extends RowReading>(
  key: string,
  rs: readonly R[],
  costs: ReadingCosts,
): readonly R[] {
  const weight = SPELT_FULL.get(key)?.weight ?? (key === NAHIN ? "=" : undefined);
  const first = rs[0];
  if (weight === undefined || first === undefined) return rs;
  // A variation row already gives ایک as اک, free; it takes the cost instead.
  const own = rs.find((r) => r.weight === weight);
  const ids = own?.ids ?? rs.reduce<string[]>((a, r) => union(a, r.ids), []);
  const added: R = {
    ...first,
    weight,
    ids,
    source: own?.source ?? first.source,
    rules: ["R-LEX-040"],
    cost: key === NAHIN ? costs.nahinOne : costs.speltFull,
    syllables: own?.syllables ?? null,
  };
  return [...rs.filter((r) => r !== own), added];
}

const JAZM = "\u0652";

/**
 * R-WGT-030: the letters under each weight of a row that reads `=--` because
 * its final cluster is marked with a jazm (دو|سْ|ت), as `=-` (دوسْ|ت);
 * null for any other row. Only the mark shows the cluster: کاغذ, with the
 * same letters' shape, has a vowel between its last two consonants.
 */
export function closedCluster(
  weight: string,
  syllables: readonly string[] | null,
): readonly string[] | null {
  if (!weight.endsWith("=--") || syllables === null) return null;
  const [long, mid, last] = syllables.slice(-3);
  if (long === undefined || mid === undefined || last === undefined) return null;
  if (!mid.includes(JAZM) || !/[اآویے]$/u.test(removeAraab(long))) return null;
  return [...syllables.slice(0, -3), long + mid, last];
}

/** The reading rules that are on, applied to a key's own lexicon readings. */
export function readingRules<R extends RowReading>(
  key: string,
  rs: readonly R[],
  sw: ReadingSwitches,
  costs: ReadingCosts,
): readonly R[] {
  let out = rs;
  if (sw.lists) out = lists(key, out, costs);
  if (sw.loanShort) out = loanShort(key, out, costs);
  if (sw.spelling) out = spelling(key, out, costs);
  return out;
}
