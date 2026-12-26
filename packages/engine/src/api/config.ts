// SPDX-License-Identifier: GPL-2.0-only
// Engine configuration (INT-01, docs/reference/c-interface-reference.md).
// Channels check user input against their Zod schemas and the operation
// table's ceilings first (ADR-021), so a bad value here is a caller's bug
// and throws.

import { lexiconKey } from "../text/key.ts";
import { METRE_GROUPS, type MetreGroup } from "../catalogue/artefact.ts";
import { canonicalCosts, checkCosts, type Costs, DEFAULT_COSTS } from "./costs.ts";

export const PROFILES = ["parity", "improved"] as const;
export type Profile = (typeof PROFILES)[number];
export const LANGUAGES = ["ur", "en"] as const;
export type Language = (typeof LANGUAGES)[number];

/** A weight the user gives a word wherever it comes (R-LEX-070). */
export interface OwnWord {
  readonly word: string;
  readonly weights: string;
}
/** Most words that can be given a weight at once. */
export const MAX_OWN_WORDS = 50;
/** Most feet of a bahr the user gives (R-RNK-061): as many as the longest in the catalogue. */
export const MAX_OWN_FEET = 8;
/** A weight as the user may give it; `x`, long or short, is in the lexicon's own readings. */
export const isOwnWeight = (weights: unknown): weights is string =>
  typeof weights === "string" && /^[-=x]{1,12}$/.test(weights);

export interface EngineConfig {
  readonly profile: Profile;
  /** Maximum edits islah considers. */
  readonly islahBudget: number;
  /** Cap on readings kept per word (improved profile; parity keeps legacy's all). */
  readonly maxReadingsPerWord: number;
  readonly metreGroups: readonly MetreGroup[];
  /**
   * A pinned metre's ID (R-RNK-060, FR-ISL-04): the scan checks each line against its
   * family, in the parity profile against it alone, and lists no other match. It overrides `metreGroups`. The engine
   * checks the ID against its catalogue.
   */
  readonly metre: string | null;
  /**
   * Improved profile: weights the user gives words (R-LEX-070), by lexicon key.
   * One fixed in its line (`FixedReading`) comes before them.
   */
  readonly ownWords: readonly OwnWord[];
  /**
   * Improved profile: a bahr the user gives as foot IDs (R-RNK-061), which
   * works as a pin does. The engine checks the IDs against its catalogue.
   */
  readonly ownFeet: readonly string[] | null;
  /** Language of messages in text output. */
  readonly language: Language;
  /**
   * Improved profile, lookup sources after the lexicon's own rows (R-LEX-001,
   * WP-ENG-15): suffix derivation (R-LEX-020, `lex.derived`), the compound
   * split (R-LEX-030, `lex.compound`) and the ں variant of a ن entry
   * (R-WGT-050, `lex.noon_variant`). Each is a switch measured on and off
   * (ADR-028).
   */
  readonly lookupDerived: boolean;
  readonly lookupCompound: boolean;
  readonly lookupNoonVariant: boolean;
  /**
   * Improved profile: guess the weights of a word no other source reads
   * (R-G2P-001, WP-ENG-10), when the engine was given a model artefact.
   */
  readonly lookupModel: boolean;
  /**
   * Improved profile, reading rules on a word's own lexicon rows (WP-ENG-16):
   * the closed lists of monosyllables (R-LEX-050, `wgt.flex_unlisted`,
   * `wgt.short_listed_long`) and the short final of an Arabic or Persian
   * word (R-WGT-020, `wgt.loan_final_short`). Each is a switch measured on
   * and off (ADR-028). The loanword short is off by default until WP-ENG-09
   * learns its cost (#33); decided by the maintainer, 20 Dec 2026.
   */
  readonly flexLists: boolean;
  readonly loanFinalShort: boolean;
  /**
   * Improved profile: a final cluster marked with a jazm is `=-` (R-WGT-030),
   * and ایک, میرا and تیرا get their short readings at a cost
   * (R-LEX-040, `lex.spelt_full`).
   */
  readonly finalCluster: boolean;
  readonly spellingVariants: boolean;
  /**
   * Improved profile: a word typed with ه (U+0647), an Arabic keyboard's one
   * letter for ہ and ھ, is read as both (R-NRM-013, `lex.heh_aspirate`).
   */
  readonly hehAspirate: boolean;
  /**
   * Improved profile: marks typed inside a word remove the lexicon's readings
   * they contradict (R-LEX-010, `lex.unvowelled`; R-NRM-041).
   */
  readonly typedMarks: boolean;
  /**
   * Improved profile: a word may be in izafat though no mark is typed
   * (R-CRW-012, `licence.izafat_implied`).
   */
  readonly impliedIzafat: boolean;
  /** Improved profile: the ranking costs (R-RNK-010..030, WP-ENG-09). */
  readonly costs: Costs;
}

export const DEFAULT_CONFIG: EngineConfig = {
  profile: "improved",
  islahBudget: 3,
  maxReadingsPerWord: 8,
  metreGroups: METRE_GROUPS,
  metre: null,
  ownWords: [],
  ownFeet: null,
  language: "ur",
  lookupDerived: true,
  lookupCompound: true,
  lookupNoonVariant: true,
  lookupModel: true,
  flexLists: true,
  loanFinalShort: false,
  finalCluster: true,
  spellingVariants: true,
  hehAspirate: true,
  typedMarks: true,
  impliedIzafat: true,
  costs: DEFAULT_COSTS,
};

const whole = (v: number, min: number, name: string): void => {
  if (!Number.isSafeInteger(v) || v < min)
    throw new RangeError(`config: ${name} must be a whole number from ${min}`);
};

/** Lists ownWordsOf made: a resolved configuration is resolved again for each line of a poem. */
const checkedWords = new WeakSet<readonly OwnWord[]>();

/** The user's words by lexicon key, in one order whatever theirs was. */
function ownWordsOf(given: readonly OwnWord[]): readonly OwnWord[] {
  if (checkedWords.has(given)) return given;
  if (!Array.isArray(given) || given.length > MAX_OWN_WORDS)
    throw new RangeError(`config: ownWords must be a list of at most ${MAX_OWN_WORDS} words`);
  const by = new Map<string, OwnWord>();
  for (const own of given) {
    const { word, weights } = (own ?? {}) as Partial<OwnWord>;
    const key = typeof word === "string" ? lexiconKey(word) : "";
    if (key === "") throw new RangeError(`config: no word in ${JSON.stringify(word)}`);
    if (!isOwnWeight(weights))
      throw new RangeError(
        `config: weights ${JSON.stringify(weights)} for ${JSON.stringify(word)}`,
      );
    if (by.has(key)) throw new RangeError(`config: two weights for ${JSON.stringify(key)}`);
    by.set(key, { word: key, weights });
  }
  const words = Object.freeze([...by.values()].sort((a, b) => (a.word < b.word ? -1 : 1)));
  checkedWords.add(words);
  return words;
}

/** The configuration with `overrides` applied, checked; groups in catalogue order. */
export function resolveConfig(
  base: EngineConfig,
  overrides: Partial<EngineConfig> = {},
): EngineConfig {
  // An override left undefined keeps the base value.
  const set = Object.fromEntries(Object.entries(overrides).filter(([, v]) => v !== undefined));
  const c: EngineConfig = { ...base, ...set };
  if (!(PROFILES as readonly string[]).includes(c.profile))
    throw new RangeError(`config: profile ${JSON.stringify(c.profile)}`);
  if (!(LANGUAGES as readonly string[]).includes(c.language))
    throw new RangeError(`config: language ${JSON.stringify(c.language)}`);
  for (const k of [
    "lookupDerived",
    "lookupCompound",
    "lookupNoonVariant",
    "lookupModel",
    "flexLists",
    "loanFinalShort",
    "finalCluster",
    "spellingVariants",
    "hehAspirate",
    "typedMarks",
    "impliedIzafat",
  ] as const)
    if (typeof c[k] !== "boolean") throw new RangeError(`config: ${k} must be true or false`);
  checkCosts(c.costs);
  whole(c.islahBudget, 0, "islahBudget");
  whole(c.maxReadingsPerWord, 1, "maxReadingsPerWord");
  for (const g of c.metreGroups)
    if (!(METRE_GROUPS as readonly string[]).includes(g))
      throw new RangeError(`config: metre group ${JSON.stringify(g)}`);
  if (c.metre !== null && typeof c.metre !== "string")
    throw new RangeError("config: metre must be a metre ID or null");
  const ownWords = ownWordsOf(c.ownWords);
  if (c.ownFeet !== null) {
    if (!Array.isArray(c.ownFeet) || c.ownFeet.length < 1 || c.ownFeet.length > MAX_OWN_FEET)
      throw new RangeError(`config: ownFeet must be 1 to ${MAX_OWN_FEET} feet`);
    if (c.metre !== null) throw new RangeError("config: a pinned metre and ownFeet at once");
  }
  if (c.profile === "parity" && (ownWords.length > 0 || c.ownFeet !== null))
    throw new RangeError("config: the parity profile takes no weights or feet from the user");
  // With a pin the groups are not used (R-RNK-060), so they may be empty.
  if (c.metreGroups.length === 0 && c.metre === null && c.ownFeet === null)
    throw new RangeError("config: no metre groups");
  return {
    ...c,
    metreGroups: METRE_GROUPS.filter((g) => c.metreGroups.includes(g)),
    ownWords,
  };
}

/**
 * A 53-bit hash (cyrb53) as 14 hex digits: of a configuration's canonical
 * JSON, or of artefact bytes. Synchronous, so the engine stays pure; not
 * cryptographic, only to tell versions apart.
 */
export function hash53(data: Uint8Array | string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  const n = data.length;
  for (let i = 0; i < n; i++) {
    const c = typeof data === "string" ? data.charCodeAt(i) : (data[i] ?? 0);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const v = 4294967296 * (2097151 & h2) + (h1 >>> 0);
  return v.toString(16).padStart(14, "0");
}

/** Hash of a resolved configuration (key order fixed). */
export function configHash(c: EngineConfig): string {
  return hash53(
    JSON.stringify([
      c.profile,
      c.islahBudget,
      c.maxReadingsPerWord,
      c.metreGroups,
      c.metre,
      c.language,
      c.lookupDerived,
      c.lookupCompound,
      c.lookupNoonVariant,
      c.lookupModel,
      c.flexLists,
      c.loanFinalShort,
      c.finalCluster,
      c.spellingVariants,
      c.hehAspirate,
      c.typedMarks,
      c.impliedIzafat,
      canonicalCosts(c.costs),
      // Only where given, so every other configuration keeps its hash.
      ...(c.ownWords.length > 0 || c.ownFeet !== null
        ? [c.ownWords.map((w) => [w.word, w.weights]), c.ownFeet]
        : []),
    ]),
  );
}
