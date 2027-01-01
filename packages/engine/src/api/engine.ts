// SPDX-License-Identifier: GPL-2.0-only
// The engine library (INT-01, WP-ENG-12): created from artefact buffers and
// a configuration; scans lines and poems, runs islah, lists metres.
// Synchronous and pure. It throws only on corrupt artefacts or a bad
// configuration; user input never makes it throw (§8).

import {
  currentMetres,
  type CatalogueArtefact,
  type CatalogueMetre,
  decodeCatalogue,
} from "../catalogue/artefact.ts";
import type { MetreGroup } from "../catalogue/artefact.ts";
import {
  improvedOrder,
  type ImprovedCatalogue,
  improvedCatalogue,
  type MetreMatch,
  matchImproved,
} from "../catalogue/improved.ts";
import { matchParityPaths, type ParityCatalogue, parityCatalogue } from "../catalogue/parity.ts";
import { chooseFree, FREE_LEAD, type FreeFoot, freeFeet } from "../catalogue/free-verse.ts";
import type { Counters } from "../kernel/match.ts";
import { type LatticeEdge, parityLattice } from "../lattice/build.ts";
import { type ImprovedEdge, improvedLattice, type PricedCode } from "../lattice/improved.ts";
import { crossWordParity } from "../lattice/legacy.ts";
import { type G2pModel, openG2p } from "../g2p/model.ts";
import { rememberingLookup } from "../lexicon/remembered.ts";
import { SPELT_FULL } from "../lexicon/reading-rules.ts";
import { type Entry, lookupParity } from "../lexicon/legacy-lookup.ts";
import type { Source } from "../lexicon/format.ts";
import { improvedLexicon, type Lexicon, openLexicon } from "../lexicon/read.ts";
import type { Diagnostic } from "../text/diagnostic.ts";
import { tokeniseParity } from "../text/parity.ts";
import { tokenise } from "../text/tokenise.ts";
import { LegacyFault } from "../weights/legacy.ts";
import { lettersByWeight } from "../weights/letters.ts";
import {
  configHash,
  DEFAULT_CONFIG,
  type EngineConfig,
  hash53,
  isOwnWeight,
  resolveConfig,
} from "./config.ts";
import { diagnostic, notBuilt } from "./diagnostics.ts";
import { alignFeet } from "./feet.ts";
import { respellings } from "./close-words.ts";
import { MAX_CANDIDATES, nearestMetres, othersFirst } from "./islah.ts";
import { familiesOfMost, mostInOneFamily, poemResult } from "./poem.ts";
import { rankMatches } from "./rank.ts";
import { asTyped, type Bases, impliedOn, MAX_IMPLIED, mayBeInIzafat } from "./implied-izafat.ts";
import type {
  CloseWord,
  ImpliedIzafat,
  Confidence,
  DiagnosticResult,
  FreeLine,
  FreeVerse,
  Candidate,
  IslahBasis,
  IslahResult,
  Level,
  LineResult,
  MetreEntry,
  MetreMatchResult,
  PoemResult,
  ReadingResult,
  ReadingSource,
  Variant,
  Versions,
  WordAnalysis,
  WordSpan,
} from "./result.ts";

/** Kept equal to packages/engine/package.json by a test. */
export const ENGINE_VERSION = "0.1.0";

export interface EngineArtefacts {
  /** The lexicon artefact (`lexicon.*.bin`). */
  readonly lexicon: Uint8Array;
  /** The catalogue artefact, parsed JSON (`catalogue.*.json`). */
  readonly catalogue: unknown;
  /**
   * The unknown-word model (`g2p.*.bin`). Without it a word no other source
   * reads has no reading, and its line is not checked.
   */
  readonly g2p?: Uint8Array;
}

/** A word's reading the user chose (FR-TAQ-06): indices into `words` and its `readings`. */
export interface ChosenReading {
  readonly word: number;
  readonly reading: number;
}
/** The weight the user gives a word of the line (R-LEX-070, FR-TAQ-06). */
export interface GivenWeights {
  readonly word: number;
  readonly weights: string;
}
/** The user's word that no izafat follows `word`, where none is typed (R-CRW-012, FR-TAQ-06). */
export interface RefusedIzafat {
  readonly word: number;
  readonly izafat: false;
}
export type FixedReading = ChosenReading | GivenWeights | RefusedIzafat;
/** A fixed reading in a poem: `line` indexes the poem's lines. */
export type PoemFixedReading = FixedReading & { readonly line: number };

export interface Engine {
  readonly config: EngineConfig;
  /** Versions for the engine's own configuration. */
  readonly versions: Versions;
  /**
   * `fixed` keeps only the chosen reading of each word it names. A fix that
   * names no reading is an input error (`inp.no_such_reading`) and is
   * ignored; a second fix for a word is reported (`inp.fixed_twice`).
   * A fix may give weights instead (R-LEX-070): the reading that has them is
   * kept, or one more, of source `user`, after the word's own.
   * Or it may refuse the izafat after a word, beside a fix of its reading:
   * none is supplied there (R-CRW-012). One that is typed stays.
   */
  scanLine(
    text: string,
    overrides?: Partial<EngineConfig>,
    fixed?: readonly FixedReading[],
  ): LineResult;
  scanPoem(
    lines: readonly string[],
    overrides?: Partial<EngineConfig>,
    fixed?: readonly PoemFixedReading[],
  ): PoemResult;
  /**
   * The poem of lines already scanned with `overrides` and `fixed`
   * (R-POEM-010, R-POEM-030): what `scanPoem` gives, for a caller that keeps
   * line results (FR-TAQ-04).
   */
  poemOf(
    lines: readonly LineResult[],
    overrides?: Partial<EngineConfig>,
    fixed?: readonly PoemFixedReading[],
  ): PoemResult;
  /**
   * The metres nearest to one line and what keeps it out of each (R-ISL-010).
   * `focus` is a line index; by default the first line off the poem's metre,
   * or without one the first that does not fit.
   */
  islah(
    lines: readonly string[],
    focus?: number,
    overrides?: Partial<EngineConfig>,
    fixed?: readonly PoemFixedReading[],
  ): IslahResult;
  /**
   * `islah` for a poem already scanned with `overrides` and `fixed`, for a
   * caller that keeps its results (FR-TAQ-04).
   */
  diagnose(
    poem: PoemResult,
    focus?: number,
    overrides?: Partial<EngineConfig>,
    fixed?: readonly PoemFixedReading[],
  ): IslahResult;
  /** Catalogue entries in catalogue order, optionally by group and a text query. */
  metres(group?: MetreGroup, query?: string): MetreEntry[];
  /** One entry by its stable ID, or null. */
  metre(id: string): MetreEntry | null;
  /**
   * The improved scan's lattice and metre matches, for cost learning
   * (WP-ENG-09); undefined when the line is not checked. Not an operation.
   * @internal
   */
  traceImproved(text: string, overrides?: Partial<EngineConfig>): ImprovedTrace | undefined;
}

/** What the improved scan chose from, and what it chose (WP-ENG-09). */
export interface ImprovedTrace {
  readonly lattice: readonly (readonly ImprovedEdge[])[];
  readonly catalogue: ImprovedCatalogue;
  /** By cost, the metre prior included; `cost` minus `prior` is the matcher's. */
  readonly matches: readonly (MetreMatch & { readonly prior: number })[];
  /** The word of the line each lattice column is: words not scanned have none. */
  readonly words: readonly number[];
}

/**
 * Most bits a guess may cost for a line to be *fits* on it (R-RNK-040): a
 * reading the model gives about one chance in six or better. Set on the
 * development lines (docs/evidence/unknown-words.md).
 */
export const SURE_GUESS = 2;

const SHADDA = "\u0651";

/** Lexicon sources (R-LEX-001) as the result schema names them. */
const SOURCE: Record<Source, ReadingSource> = {
  base: "lexicon",
  "alif-final": "lexicon",
  plural: "plural",
  variation: "variation",
  "noon-ghunna": "variation",
  exception: "exception",
};

const VARIANT: Record<string, Variant> = {
  "as-written": "base",
  hindi: "base",
  "final-short": "finalShort",
  "final-short-flexible": "finalShort",
  "caesura-short": "caesuraShort",
  both: "both",
};

const entry = (m: CatalogueMetre): MetreEntry => ({
  id: m.id,
  group: m.group,
  nameUr: m.nameUr,
  nameEn: m.nameEn,
  frequency: m.frequency,
  pattern: m.pattern,
  variants: [...m.variants],
  supersededBy: m.supersededBy,
  examples: [],
});

/** The edge a path took for each word, as a reading index (-1 for none). */
function readingPath(
  lattice: readonly (readonly LatticeEdge[])[],
  path: readonly number[],
): number[] {
  return path.map((e, w) => lattice[w]?.[e]?.reading ?? -1);
}

/** Each lattice column's span of the path's weights, with its edge's rules. */
function pathSpans(
  lattice: readonly (readonly LatticeEdge[])[],
  path: readonly number[],
): WordSpan[] {
  let at = 0;
  return path.map((e, w) => {
    const edge = lattice[w]?.[e];
    const start = at;
    at += edge?.code.length ?? 0;
    return { start, end: at, rules: [...(edge?.rules ?? [])] };
  });
}

const pathWeights = (
  lattice: readonly (readonly LatticeEdge[])[],
  path: readonly number[],
): string => path.map((e, w) => lattice[w]?.[e]?.code ?? "").join("");

/** How a parity reading was obtained, from the rules lookup put on it. */
function paritySource(rules: readonly string[], from: readonly Entry[]): ReadingSource {
  if (rules.includes("R-LEX-030")) return "compound";
  if (rules.includes("R-LEX-020")) return "derived";
  if (rules.includes("R-G2P-900") || rules.includes("R-G2P-910")) return "g2p";
  const first = from[0];
  return first ? SOURCE[first.source] : "lexicon";
}

/**
 * A parity reading's syllables (R-WGT-090): its row's, where the reading is
 * the row's own. Parity readings are taken after the cross-word rules and
 * derivation, which change the weights under the row's letters.
 */
function ownSyllables(
  r: { readonly code: string; readonly rules: readonly string[] },
  from: readonly Entry[],
): string[] | null {
  if (from.length !== 1 || r.rules.length > 0) return null;
  const own = from[0]?.syllables;
  return own && own.length === r.code.length ? [...own] : null;
}

const confidenceOf = (readings: readonly ReadingResult[]): Confidence | null =>
  readings.length === 0
    ? null
    : readings.some((r) => r.rules.includes("R-G2P-001"))
      ? "model"
      : readings.every((r) => ["exception", "lexicon", "plural", "variation"].includes(r.source))
        ? "lexicon"
        : "derived";

/** Whether a fix gives weights, or names one of a word's `readings` readings. */
const isFix = (f: FixedReading, readings: number): f is ChosenReading | GivenWeights => {
  if ("izafat" in f) return false;
  if ("weights" in f) return isOwnWeight(f.weights);
  return Number.isInteger(f.reading) && f.reading >= 0 && f.reading < readings;
};

/**
 * The fixes that name a reading of the scan, and a diagnostic for each that
 * does not. `own` has the reading of each word that was given weights, by
 * its fix or for the whole poem (R-LEX-070); null in the parity profile.
 */
function checkFixes(
  words: readonly WordAnalysis[],
  fixed: readonly FixedReading[],
  own: ReadonlyMap<number, number> | null,
): { keep: Map<number, number>; refused: Set<number>; diagnostics: DiagnosticResult[] } {
  const keep = new Map<number, number>();
  const refused = new Set<number>();
  const diagnostics: DiagnosticResult[] = [];
  for (const f of fixed) {
    const w = words[f.word];
    if ("izafat" in f) {
      // Beside a fix of the word's reading, not in its place.
      if (!w) diagnostics.push(diagnostic("inp.no_such_word", null, `word ${f.word}`));
      else if (refused.has(f.word))
        diagnostics.push(diagnostic("inp.fixed_twice", w.span, `word ${f.word}, izafat`));
      else refused.add(f.word);
      continue;
    }
    const what = `word ${f.word}, ${"weights" in f ? `weights ${f.weights}` : `reading ${f.reading}`}`;
    if (keep.has(f.word))
      // The first fix stands; a second for the same word is a slip to show.
      diagnostics.push(diagnostic("inp.fixed_twice", w?.span ?? null, what));
    else if ("weights" in f) {
      const k = isOwnWeight(f.weights) ? own?.get(f.word) : undefined;
      if (k !== undefined) keep.set(f.word, k);
      else
        diagnostics.push(
          diagnostic(own ? "inp.bad_weights" : "inp.own_weights_parity", w?.span ?? null, what),
        );
    } else if (w && isFix(f, w.readings.length)) keep.set(f.word, f.reading);
    else diagnostics.push(diagnostic("inp.no_such_reading", w?.span ?? null, what));
  }
  for (const [word, k] of own ?? []) if (!keep.has(word)) keep.set(word, k);
  return { keep, refused, diagnostics };
}

/** What a line's scan is read by besides its text and configuration. */
const fixesKey = (fixed: readonly FixedReading[]): string =>
  JSON.stringify(
    fixed.map((f) => [f.word, "izafat" in f ? false : "weights" in f ? f.weights : f.reading]),
  );

/** A scan's lattice and the word each of its columns is; null where none was built. */
type Scanned = Pick<ImprovedTrace, "lattice" | "words"> | null;

/**
 * The words whose reading is the user's: fixed in the line, or given weights
 * for the whole poem. None of them is a guess (R-RNK-040).
 */
const settled = (
  words: readonly WordAnalysis[],
  fixed: readonly FixedReading[],
  c: EngineConfig,
): ReadonlySet<number> =>
  new Set([
    ...fixed.flatMap((f) => (isFix(f, words[f.word]?.readings.length ?? 0) ? [f.word] : [])),
    ...words.flatMap((w, i) => (c.ownWords.some((o) => o.word === w.key) ? [i] : [])),
  ]);

/**
 * R-WGT-020 on a weight the user gave: a final long vowel may be read short.
 * They hear the word where it stands, and another line may need it short.
 */
const ownCode = (key: string, weights: string): string =>
  weights.endsWith("=") && /[اوؤیےۓہۂ]ں?$/u.test(key) ? `${weights.slice(0, -1)}x` : weights;

/** A word as typed, marks in place, with ھ for ہ where `spelling`, a key, has it (R-NRM-013). */
function respell(word: string, spelling: string): string {
  let at = 0;
  return word.replace(/\p{L}/gu, (ch) => {
    // ۓ is two letters of a key (R-NRM-017), but it ends a word.
    const letter = spelling[at++];
    return ch === "ہ" ? (letter ?? ch) : ch;
  });
}

/**
 * R-LEX-040: where the line's best match reads a word spelt in full as its
 * short form, the spelling the handbook (§7) asks for. Not where the full
 * form fits as well: ایک at the end of a line whose metre takes the extra
 * short (R-MTR-002), which its ک is.
 */
function spellShort(
  words: readonly WordAnalysis[],
  best: MetreMatchResult,
  metres: readonly CatalogueMetre[],
): DiagnosticResult[] {
  const last = words.findLastIndex((w) => w.readings.length > 0);
  // Read as one long, ایک ends the line in a long: the extra short is unused.
  const extra =
    metres.find((m) => m.id === best.metreId)?.variants.includes("final_short") === true;
  return words.flatMap((w, i) => {
    const r = w.readings[best.path?.[i] ?? -1];
    const spelt = SPELT_FULL.get(w.key);
    if (!r || !spelt || !r.rules.includes("R-LEX-040")) return [];
    if (i === last && extra && w.readings.some((x) => x.weights === `${r.weights}-`)) return [];
    return [diagnostic("lex.spell_short", w.span, `${w.key} → ${spelt.short}`)];
  });
}

/**
 * A lattice column with only the edges of reading `k` (FR-TAQ-06). Edges
 * with no reading of their own (-1: a و joined to the word before it) stay.
 * A parity reading with the same code as the word's first has no edge of
 * its own (legacy builds one per distinct code), so its code's edges serve.
 */
function keepReading<E extends { readonly reading: number; readonly code: string }>(
  column: readonly E[],
  k: number,
  code: string,
): E[] {
  if (column.some((e) => e.reading === k))
    return column.filter((e) => e.reading === k || e.reading === -1);
  return column.filter((e) => e.code === code || e.reading === -1);
}

/**
 * A lattice path's values, one per scanned word, as one per word of the
 * line: a word with no column (not scanned) gets `none`.
 */
const perWord = <T>(
  words: number,
  scanned: readonly number[],
  values: readonly T[],
  none: (before: T | undefined) => T,
): T[] => {
  const out: T[] = [];
  let before: T | undefined;
  for (let w = 0; w < words; w++) {
    const i = scanned.indexOf(w);
    const v = i < 0 ? undefined : values[i];
    out.push(v ?? none(before));
    before = v ?? before;
  }
  return out;
};
const widenPath = (words: number, scanned: readonly number[], path: readonly number[]): number[] =>
  perWord(words, scanned, path, () => -1);
/** A word not scanned adds no syllable where it stands. */
const widenSpans = (
  words: number,
  scanned: readonly number[],
  spans: readonly WordSpan[],
): WordSpan[] =>
  perWord(words, scanned, spans, (s) => ({ start: s?.end ?? 0, end: s?.end ?? 0, rules: [] }));

/** The words whose reading is a guess the user has not confirmed (R-G2P-001). */
const guesses = (words: readonly WordAnalysis[], fixed: ReadonlySet<number>): number[] =>
  words.flatMap((w, i) => (w.confidence === "model" && !fixed.has(i) ? [i] : []));

/** No guessed word's reading on the path is an unlikely one (R-RNK-040). */
const surePath = (
  words: readonly WordAnalysis[],
  guessed: readonly number[],
  path: readonly number[] | null,
  modelCost: number,
): boolean =>
  guessed.every((w) => {
    const r = words[w]?.readings[path?.[w] ?? -1];
    // A guessed word may also have readings of two known words (R-LEX-030).
    return r === undefined || r.source !== "g2p" || r.cost - modelCost <= SURE_GUESS;
  });

/** The ID and family of a bahr the user gave (R-RNK-061); no metre of the catalogue has it. */
export const OWN_METRE = "own";

/** R-CRW-012: whether a metre of this group may be read with an izafat supplied. */
const mayImply = (group: MetreGroup): boolean => group !== "hindi" && group !== "zamzama";

export function createEngine(
  artefacts: EngineArtefacts,
  config: Partial<EngineConfig> = {},
): Engine {
  // The parity profile reads every row as legacy did; the improved profile
  // leaves out the rows a published source contradicts (ADR-049).
  const legacyLex: Lexicon = openLexicon(artefacts.lexicon);
  const lex: Lexicon = improvedLexicon(legacyLex);
  const model: G2pModel | null = artefacts.g2p ? openG2p(artefacts.g2p) : null;
  const artefact: CatalogueArtefact = decodeCatalogue(artefacts.catalogue);
  const feetById = new Map(artefact.feet.map((f) => [f.id, f]));
  const byMetreId = new Map(artefact.metres.map((m) => [m.id, m]));
  // The feet a user's bahr may have (R-RNK-061): the Hindi and zamzama metres'
  // are matched by rules of their own (R-MTR-020).
  const bahrFeet = new Set(
    artefact.metres.flatMap((m) => (m.group === "regular" || m.group === "rubai" ? m.feet : [])),
  );
  // A pin is checked here: resolveConfig does not know the catalogue.
  const resolve = (b: EngineConfig, o?: Partial<EngineConfig>): EngineConfig => {
    const c = resolveConfig(b, o);
    for (const id of c.ownFeet ?? [])
      if (!bahrFeet.has(id))
        throw new RangeError(`config: no foot ${JSON.stringify(id)} for a bahr`);
    if (c.metre !== null) {
      const m = byMetreId.get(c.metre);
      if (!m) throw new RangeError(`config: no metre ${JSON.stringify(c.metre)}`);
      if (c.profile === "parity" && m.legacyIndex === null)
        throw new RangeError(`config: the parity profile has no metre ${JSON.stringify(c.metre)}`);
    }
    return c;
  };
  const base = resolve(DEFAULT_CONFIG, config);
  const lexiconVersion = hash53(artefacts.lexicon);
  const g2pVersion = artefacts.g2p ? hash53(artefacts.g2p) : null;
  const catalogueVersion = hash53(JSON.stringify(artefact));
  const versionsFor = (c: EngineConfig): Versions => ({
    engine: ENGINE_VERSION,
    lexicon: lexiconVersion,
    catalogue: catalogueVersion,
    g2p: g2pVersion,
    config: configHash(c),
  });

  // The matcher's search order, the last tie-break (R-MTR-050).
  const searchOrder = new Map(improvedOrder(artefact).map((m, i) => [m.id, i] as const));

  // Catalogues per set of metre groups, built when first needed.
  const parityCats = new Map<string, ParityCatalogue>();
  const improvedCats = new Map<string, ImprovedCatalogue>();
  let ownCats: { readonly feet: string; readonly by: Map<string, ImprovedCatalogue> } = {
    feet: "",
    by: new Map(),
  };
  // In the improved profile a pin on a superseded entry means the one that
  // stands for it (R-MTR-040), so an old link still works.
  const pinned = (c: EngineConfig): string | null =>
    c.metre === null || c.profile === "parity"
      ? c.metre
      : (byMetreId.get(c.metre)?.supersededBy ?? c.metre);
  /**
   * R-RNK-061: the user's feet as a metre, which may end in one extra short,
   * as nearly every metre of the catalogue may (R-MTR-002). No caesura is known.
   */
  const ownMetre = (feet: readonly string[]): CatalogueMetre => {
    const names = feet.flatMap((id) => feetById.get(id) ?? []);
    return {
      id: OWN_METRE,
      legacyIndex: null,
      group: "regular",
      nameUr: names.map((f) => f.nameUr).join(" "),
      nameEn: names.map((f) => f.nameEn).join(" "),
      family: OWN_METRE,
      frequency: "common",
      usage: null,
      pattern: names.map((f) => f.pattern).join("/"),
      legacyPattern: null,
      supersededBy: null,
      variants: ["final_short"],
      feet,
    };
  };
  /** The metre every line is held to, or null. */
  const pinOf = (c: EngineConfig): CatalogueMetre | null =>
    c.ownFeet ? ownMetre(c.ownFeet) : (byMetreId.get(pinned(c) ?? "") ?? null);
  // A pin selects its metre's family, whatever the groups, since the lines of one
  // poem may be in any form of its metre; legacy knows only the metre itself
  // (R-RNK-060, FR-ISL-04).
  const only = (c: EngineConfig): CatalogueArtefact => {
    if (c.ownFeet) return { ...artefact, metres: [ownMetre(c.ownFeet)] };
    const pin = pinOf(c);
    const held = (m: CatalogueMetre): boolean => {
      if (c.metre === null) return c.metreGroups.includes(m.group);
      return c.profile === "parity" ? m.id === pin?.id : m.family === pin?.family;
    };
    return { ...artefact, metres: artefact.metres.filter(held) };
  };
  const selection = (c: EngineConfig): string => c.metre ?? c.metreGroups.join();
  const parityCat = (c: EngineConfig): ParityCatalogue => {
    const k = selection(c);
    const cat = parityCats.get(k) ?? parityCatalogue(only(c));
    parityCats.set(k, cat);
    return cat;
  };
  // `family` narrows the selection to one family, for a line held to its poem's
  // metre; `izafat` to the metres that may be read with an izafat supplied, or
  // to the others (R-CRW-012).
  const improvedCat = (c: EngineConfig, family?: string, izafat?: boolean): ImprovedCatalogue => {
    const what = `${family ?? ""} ${izafat ?? ""} ${JSON.stringify(c.costs.metre)}`;
    const feet = c.ownFeet?.join();
    // A user tries many feet: only the last bahr given is kept.
    if (feet !== undefined && feet !== ownCats.feet) ownCats = { feet, by: new Map() };
    const cats = feet === undefined ? improvedCats : ownCats.by;
    const k = feet === undefined ? `${selection(c)} ${what}` : what;
    const of = (a: CatalogueArtefact): CatalogueArtefact => ({
      ...a,
      metres: a.metres.filter(
        (m) =>
          (family === undefined || m.family === family) &&
          (izafat === undefined || mayImply(m.group) === izafat),
      ),
    });
    const cat = cats.get(k) ?? improvedCatalogue(of(only(c)), c.costs.metre);
    cats.set(k, cat);
    return cat;
  };

  const lookUp = rememberingLookup(lex, model);
  const freeFeetBy = new Map<string, readonly FreeFoot[]>();
  const freeFeetOf = (groups: readonly MetreGroup[]): readonly FreeFoot[] => {
    const k = groups.join();
    const feet = freeFeetBy.get(k) ?? freeFeet(artefact, groups);
    freeFeetBy.set(k, feet);
    return feet;
  };

  function scanParity(
    text: string,
    c: EngineConfig,
    counters: Counters,
    fixed: readonly FixedReading[] = [],
  ): Partial<LineResult> {
    const tokens = tokeniseParity(text);
    if (tokens.length === 0)
      return { level: "notChecked", diagnostics: [diagnostic("tok.nothing_to_scan", null)] };
    try {
      const looked = tokens.map((t) => lookupParity(legacyLex, t.text));
      const crossed = crossWordParity(
        looked.map((l) => ({
          word: l.word,
          length: l.length,
          ids: l.ids.map(() => 0),
          readings: l.readings,
        })),
      );
      const built = parityLattice(crossed);
      const words: WordAnalysis[] = tokens.map((t, w) => {
        const l = looked[w];
        const x = crossed[w];
        const readings = [...(x?.readings ?? []), ...(x?.graft ?? [])].map(
          (r, k): ReadingResult => {
            const o = x?.origin[k] ?? -1;
            const from = l?.from[o] ?? [];
            // The cross-word rules add to a reading's rules, never replace them.
            const syllables = ownSyllables(r, from);
            const crossed = r.rules.some((x) => x.startsWith("R-CRW-"));
            return {
              weights: r.code,
              syllables,
              ruleSyllables:
                syllables === null && !crossed && !t.text.includes(SHADDA)
                  ? lettersByWeight(t.key, r.code)
                  : null,
              cost: 0,
              rules: [...r.rules],
              source: paritySource(r.rules, from),
              entryIds: from.map((e) => e.id),
            };
          },
        );
        return {
          span: { start: t.from, end: t.to },
          surface: text.slice(t.from, t.to),
          key: t.key,
          readings,
          confidence: confidenceOf(readings),
        };
      });
      const fix = checkFixes(words, fixed, null);
      const lattice = built.map((col, w) => {
        const k = fix.keep.get(w);
        return k === undefined ? col : keepReading(col, k, words[w]?.readings[k]?.weights ?? "");
      });
      const matches = matchParityPaths(parityCat(c), lattice, counters).map(
        (m): MetreMatchResult => ({
          metreId: m.metre.id,
          family: m.metre.family,
          frequency: m.metre.frequency,
          variant: VARIANT[m.form] ?? "base",
          // A fixed reading that shares its code with the first has no edge
          // of its own (keepReading): the path names the reading chosen.
          path: m.path
            ? readingPath(lattice, m.path).map((k, w) => (k < 0 ? k : (fix.keep.get(w) ?? k)))
            : null,
          weights: m.path ? pathWeights(lattice, m.path) : null,
          // A chosen reading that took its code's edge (keepReading) keeps its
          // own rules, as `path` names it.
          impliedIzafat: null,
          spans: m.path
            ? pathSpans(lattice, m.path).map((s, w) => {
                const k = fix.keep.get(w);
                const e = lattice[w]?.[m.path?.[w] ?? -1];
                return k === undefined || e === undefined || e.reading === k
                  ? s
                  : { ...s, rules: [...(words[w]?.readings[k]?.rules ?? [])] };
              })
            : null,
          feet: m.path
            ? alignFeet(m.metre, feetById, VARIANT[m.form] ?? "base", pathWeights(lattice, m.path))
            : null,
          cost: 0,
        }),
      );
      return {
        level: matches.length > 0 ? "fits" : "noFit",
        words,
        matches,
        diagnostics: fix.diagnostics,
      };
    } catch (e) {
      if (!(e instanceof LegacyFault)) throw e;
      return {
        level: "notChecked",
        diagnostics: [diagnostic("eng.legacy_fault", null, e.exception)],
      };
    }
  }

  /**
   * The metres a line fits, with izafats supplied where its lattice has them
   * (R-CRW-012). Hindi and zamzama metres are matched on the text as typed:
   * they take so many patterns already that a syllable more lets in lines that
   * are in none. So is a metre whose cheapest reading supplies too many, so
   * that the rule never costs a line a metre.
   */
  function matchImplied(
    c: EngineConfig,
    family: string | undefined,
    lattice: ImprovedTrace["lattice"],
    counters: Counters,
    supplied: (m: MetreMatch) => ImpliedIzafat | null,
  ): MetreMatch[] {
    const plain = asTyped(lattice);
    if (plain.lattice.every((col, i) => col.length === lattice[i]?.length))
      return matchImproved(improvedCat(c, family), lattice, counters);
    const typed = (izafat: boolean): MetreMatch[] =>
      matchImproved(improvedCat(c, family, izafat), plain.lattice, counters).map((m) => ({
        ...m,
        path: m.path.map((e, i) => plain.from[i]?.[e] ?? -1),
      }));
    const over = (m: MetreMatch): boolean => (supplied(m)?.words.length ?? 0) > MAX_IMPLIED;
    const found = matchImproved(improvedCat(c, family, true), lattice, counters);
    const again = found.some(over) ? typed(true) : [];
    return [
      ...found.flatMap((m) => (over(m) ? again.filter((x) => x.metre === m.metre) : [m])),
      ...typed(false),
    ];
  }

  function scanImproved(
    text: string,
    c: EngineConfig,
    counters: Counters,
    fixed: readonly FixedReading[] = [],
    trace?: (t: ImprovedTrace) => void,
    family?: string,
  ): Partial<LineResult> {
    const line = tokenise(text);
    const diagnostics: DiagnosticResult[] = line.diagnostics.map((d: Diagnostic) =>
      diagnostic(d.code, { start: d.from, end: d.to }),
    );
    const words: WordAnalysis[] = [];
    const scanned: number[] = [];
    const priced: PricedCode[][] = [];
    /** The reading of each word that the user gave weights (R-LEX-070). */
    const own = new Map<number, number>();
    // The scanned words as the cross-word rules see them.
    const spelt: string[] = [];
    const lastScanned = line.tokens.findLastIndex((t) => t.scan);
    /**
     * The weights the user gives a word: in this line, else for the whole poem.
     * A fix that is ignored (checkFixes) leaves the poem's in place.
     */
    const givenWeights = (word: number, key: string, readings: number): string | undefined => {
      const f = fixed.filter((x) => isFix(x, readings)).find((x) => x.word === word);
      if (f) return "weights" in f ? f.weights : undefined;
      return c.ownWords.find((o) => o.word === key)?.weights;
    };
    const switches = {
      derived: c.lookupDerived,
      compound: c.lookupCompound,
      noonVariant: c.lookupNoonVariant,
      model: c.lookupModel,
      lists: c.flexLists,
      loanShort: c.loanFinalShort,
      finalCluster: c.finalCluster,
      spelling: c.spellingVariants,
      hehAspirate: c.hehAspirate,
      typedMarks: c.typedMarks,
    };
    // What each derived word is made from (R-CRW-012).
    const bases: Bases[] = [];
    // Whether the word may end in a sounded و (R-CRW-012), by word.
    const vavs: boolean[] = [];
    for (const [at, t] of line.tokens.entries()) {
      const readings: ReadingResult[] = [];
      const codes: PricedCode[] = [];
      // Of the engine's own readings: the user's says nothing of the lexicon.
      let confidence: Confidence | null = null;
      if (t.scan) {
        // The first source with readings (R-LEX-001); one per weight.
        const found = lookUp(
          {
            key: t.key,
            joins: t.joins,
            hehs: t.hehs,
            followed: at < lastScanned,
            marks: t.marks,
          },
          switches,
          c.costs.lookup,
        );
        if (found.readings.length > 0 && found.readings.every((r) => r.bases !== undefined))
          bases[words.length] = found.readings.flatMap((r) => r.bases ?? []);
        vavs[words.length] = found.readings.some((r) => r.ends === "vav");
        // For the cross-word rules the hamza is a mark of its own, as legacy
        // rewrites it (R-NRM-900), unless another vowel mark was typed there:
        // a zabar before ال is the article (R-CRW-040), not izafat.
        // They read the word's last letter and mark, so without any ZWNJ (R-TOK-010).
        const bare = t.text.replaceAll("\u200C", "");
        const typed = /\p{M}*$/u.exec(bare)?.[0];
        spelt.push(found.izafatOn === null ? bare : `${found.izafatOn}${typed || "\u0654"}`);
        for (const r of found.readings) {
          if (readings.length >= c.maxReadingsPerWord) break;
          if (readings.some((x) => x.weights === r.weight)) continue;
          readings.push({
            weights: r.weight,
            syllables: r.syllables === null ? null : [...r.syllables],
            // A typed shadda doubles a letter (R-WGT-070), so letters and weights need not
            // agree, unless no reading has it and it is not read (R-NRM-041).
            ruleSyllables:
              r.syllables === null && (found.unfit || !t.marks.some((m) => m.mark === SHADDA))
                ? lettersByWeight(r.spelling ?? t.key, r.weight)
                : null,
            cost: r.cost,
            rules: [...r.rules],
            source:
              r.source === "derived" || r.source === "compound" || r.source === "g2p"
                ? r.source
                : SOURCE[r.source],
            entryIds: [...r.ids],
          });
          codes.push({
            code: r.weight,
            rules: [...r.rules],
            cost: r.cost,
            ...(r.ends !== undefined && { ends: r.ends }),
            ...(r.spelling !== undefined && { word: respell(spelt.at(-1) ?? "", r.spelling) }),
          });
        }
        confidence = confidenceOf(readings);
        const given = givenWeights(words.length, t.key, readings.length);
        if (given !== undefined) {
          const code = ownCode(t.key, given);
          const has = (x: string): number => readings.findIndex((r) => r.weights === x);
          let k = has(given) < 0 ? has(code) : has(given);
          if (k < 0) {
            k = readings.length;
            const rules = ["R-LEX-070"];
            readings.push({
              weights: code,
              syllables: null,
              ruleSyllables: lettersByWeight(t.key, code),
              cost: 0,
              rules,
              source: "user",
              entryIds: [],
            });
            codes.push({ code, rules, cost: 0, own: true });
          }
          own.set(words.length, k);
        }
        scanned.push(words.length);
        priced.push(codes);
        if (codes.length === 0)
          diagnostics.push(diagnostic("lex.unknown_word", { start: t.from, end: t.to }));
        else if (found.readings.some((r) => r.source === "g2p"))
          diagnostics.push(diagnostic("lex.guessed_word", { start: t.from, end: t.to }));
        if (found.unfit)
          diagnostics.push(
            diagnostic("lex.mark_unfit", { start: t.from, end: t.to }, text.slice(t.from, t.to)),
          );
      }
      words.push({
        span: { start: t.from, end: t.to },
        surface: text.slice(t.from, t.to),
        key: t.key,
        readings,
        confidence,
      });
    }
    // Checked before the early returns, so a bad fix is named on a line
    // that is not checked too.
    const fix = checkFixes(words, fixed, own);
    diagnostics.push(...fix.diagnostics);
    if (!line.scan || scanned.length === 0) {
      if (line.scan) diagnostics.push(diagnostic("tok.nothing_to_scan", null));
      return { level: "notChecked", words, matches: [], diagnostics };
    }
    // An unknown word, or no metre in the groups asked for (an artefact
    // without them): nothing was checked (R-RNK-040).
    const cat = improvedCat(c, family);
    if (priced.some((p) => p.length === 0) || cat.patterns.length === 0)
      return { level: "notChecked", words, matches: [], diagnostics };
    const typed = { input: text, words };
    const implied = c.impliedIzafat ? mayBeInIzafat(lex, typed, bases, vavs) : [];
    const built = improvedLattice(
      spelt.map((word, i) => ({ word, readings: priced[i] ?? [] })),
      c.costs.licence,
      scanned.map((w) => implied[w] === true && !fix.refused.has(w)),
    );
    const lattice = built.map((col, i) => {
      const w = scanned[i] ?? -1;
      const k = fix.keep.get(w);
      return k === undefined ? col : keepReading(col, k, words[w]?.readings[k]?.weights ?? "");
    });
    const kept = matchImplied(c, family, lattice, counters, (m) =>
      impliedOn(typed, scanned, lattice, m.path),
    );
    // The metre prior (R-RNK-030) is added per match, so they are ordered again.
    const ranked = rankMatches(
      kept.map((m) => {
        const prior = c.costs.metrePrior[m.metre.frequency];
        return {
          ...m,
          cost: m.cost + prior,
          prior,
          family: m.metre.family,
          order: cat.metres.indexOf(m.metre),
          readings: readingPath(lattice, m.path),
        };
      }),
      scanned.map((w) => ({ readings: words[w]?.readings ?? [] })),
    );
    trace?.({ lattice, catalogue: cat, matches: ranked, words: scanned });
    const matches = ranked.map((m): MetreMatchResult => ({
      metreId: m.metre.id,
      family: m.metre.family,
      frequency: m.metre.frequency,
      variant: VARIANT[m.form] ?? "base",
      path: widenPath(words.length, scanned, m.readings),
      weights: pathWeights(lattice, m.path),
      spans: widenSpans(words.length, scanned, pathSpans(lattice, m.path)),
      feet: alignFeet(m.metre, feetById, VARIANT[m.form] ?? "base", pathWeights(lattice, m.path)),
      impliedIzafat: impliedOn(typed, scanned, lattice, m.path),
      cost: m.cost,
    }));
    const best = matches[0];
    if (best) diagnostics.push(...spellShort(words, best, cat.metres));
    const guessed = guesses(words, new Set(fix.keep.keys()));
    if (matches.length === 0 && guessed.length > 0) {
      // The guesses may miss the word's true weights, so the line cannot be
      // called broken.
      diagnostics.push(diagnostic("lex.guess_unfit", words[guessed[0] ?? 0]?.span ?? null));
      return { level: "notChecked", words, matches, diagnostics };
    }
    const sure = (m: MetreMatchResult): boolean =>
      surePath(words, guessed, m.path, c.costs.lookup.model);
    const level: Level = matches.length === 0 ? "noFit" : matches.some(sure) ? "fits" : "notSure";
    return { level, words, matches, diagnostics };
  }

  // What each result was read from, for `freeVerse`. Kept beside the results,
  // which stay plain data, and gone with them.
  const scans = new WeakMap<LineResult, { readonly fixes: string; readonly scanned: Scanned }>();

  function scanLine(
    text: string,
    overrides?: Partial<EngineConfig>,
    fixed: readonly FixedReading[] = [],
  ): LineResult {
    const c = resolve(base, overrides);
    const counters: Counters = { states: 0, edges: 0, ops: 0 };
    let scanned: Scanned = null;
    const keep = ({ lattice, words }: ImprovedTrace): void => {
      scanned = { lattice, words };
    };
    const r =
      c.profile === "parity"
        ? scanParity(text, c, counters, fixed)
        : scanImproved(text, c, counters, fixed, keep);
    const level: Level = r.level ?? "notChecked";
    const result: LineResult = {
      input: text,
      level,
      margin: null,
      words: r.words ?? [],
      matches: r.matches ?? [],
      diagnostics: r.diagnostics ?? [],
      versions: versionsFor(c),
      work: { ...counters },
    };
    scans.set(result, { fixes: fixesKey(fixed), scanned });
    return result;
  }

  /**
   * A line's lattice as the text is typed, without the izafats a scan supplies
   * (R-CRW-012). Taken from the line's own scan (#202), which may leave edges
   * that only a supplied izafat led to: no path reaches them now. A result that
   * is a copy, or was scanned under another configuration or with other fixes,
   * is scanned again.
   */
  function typedScan(
    line: LineResult,
    c: EngineConfig,
    config: string,
    fixed: readonly FixedReading[],
  ): Scanned {
    const own = scans.get(line);
    if (own && line.versions.config === config && own.fixes === fixesKey(fixed))
      return own.scanned && { ...own.scanned, lattice: asTyped(own.scanned.lattice).lattice };
    return traceLine(line.input, { ...c, impliedIzafat: false }, undefined, fixed) ?? null;
  }

  function traceLine(
    text: string,
    c: EngineConfig,
    family?: string,
    fixed: readonly FixedReading[] = [],
  ): ImprovedTrace | undefined {
    let t: ImprovedTrace | undefined;
    const keep = (x: ImprovedTrace): void => {
      t = x;
    };
    scanImproved(text, c, { states: 0, edges: 0, ops: 0 }, fixed, keep, family);
    return t;
  }

  function scanPoem(
    lines: readonly string[],
    overrides?: Partial<EngineConfig>,
    fixed: readonly PoemFixedReading[] = [],
  ): PoemResult {
    const c = resolve(base, overrides);
    const results = lines.map((l, i) =>
      scanLine(
        l,
        c,
        fixed.filter((f) => f.line === i),
      ),
    );
    return poemOf(results, c, fixed);
  }

  function poemOf(
    lines: readonly LineResult[],
    overrides?: Partial<EngineConfig>,
    fixed: readonly PoemFixedReading[] = [],
  ): PoemResult {
    const c = resolve(base, overrides);
    // Legacy chooses no metre for a poem (R-POEM-001).
    if (c.profile === "parity")
      return { lines: [...lines], dominant: null, free: null, outliers: [] };
    const pin = pinOf(c);
    const poem = poemResult(lines, searchOrder, pin);
    const free = pin ? null : freeVerse(poem, c, fixed);
    if (!free) return poem;
    const outliers = lines.flatMap((l, i) =>
      l.level !== "notChecked" && !free.lines[i] ? [i] : [],
    );
    return { lines: poem.lines, dominant: null, free, outliers };
  }

  /**
   * The poem as free verse (R-POEM-030), or null. It is tried only where enough
   * lines are outside every one metre. The rival is the metre the most lines
   * fit even without a majority: the sound lines of a faulty ghazal.
   */
  function freeVerse(
    poem: PoemResult,
    c: EngineConfig,
    fixed: readonly PoemFixedReading[],
  ): FreeVerse | null {
    const { lines } = poem;
    const inMetre = mostInOneFamily(lines);
    if (lines.length - inMetre < FREE_LEAD) return null;
    // As typed: with izafats supplied (R-CRW-012) the lines of a poem that has
    // a metre can fall into feet by chance.
    const config = configHash(c);
    const traces = lines.map((l, i) =>
      typedScan(
        l,
        c,
        config,
        fixed.filter((f) => f.line === i),
      ),
    );
    const choice = chooseFree(
      traces.map((t, i) => ({
        lattice: t?.lattice ?? null,
        counts:
          lines[i]?.level !== "notChecked" &&
          lines.findIndex((l) => l.input === lines[i]?.input) === i,
      })),
      freeFeetOf(c.metreGroups),
      c.costs.metre,
    );
    if (!choice || choice.fits - inMetre < FREE_LEAD) return null;
    const { foot, group } = choice.foot;
    return {
      footId: foot.id,
      nameUr: foot.nameUr,
      nameEn: foot.nameEn,
      group,
      lines: choice.lines.map((m, i): FreeLine | null => {
        const t = traces[i];
        const line = lines[i];
        if (!m || !t || !line) return null;
        const words = line.words;
        const path = widenPath(words.length, t.words, readingPath(t.lattice, m.path));
        const kept = settled(
          words,
          fixed.filter((f) => f.line === i),
          c,
        );
        return {
          level: surePath(words, guesses(words, kept), path, c.costs.lookup.model)
            ? "fits"
            : "notSure",
          path,
          weights: pathWeights(t.lattice, m.path),
          read: m.read,
          feet: m.feet.map(({ form, first, last }) => ({
            id: form.foot.id,
            nameUr: form.foot.nameUr,
            nameEn: form.foot.nameEn,
            first,
            last,
          })),
          spans: widenSpans(words.length, t.words, pathSpans(t.lattice, m.path)),
          startsInFoot: m.startsInFoot,
          endsInFoot: m.endsInFoot,
          cost: m.cost,
        };
      }),
    };
  }

  function diagnose(
    poem: PoemResult,
    focus?: number,
    overrides?: Partial<EngineConfig>,
    fixed: readonly PoemFixedReading[] = [],
  ): IslahResult {
    const c = resolve(base, overrides);
    const results = poem.lines;
    const at =
      focus !== undefined && Number.isInteger(focus) && focus >= 0 && focus < results.length
        ? focus
        : (poem.outliers[0] ??
          Math.max(
            0,
            results.findIndex((r) => r.level !== "fits"),
          ));
    const line = results[at] ?? scanLine("", overrides);
    // R-ISL-020: the poem's metre when no other comes close to it; a pin is
    // the poem's (poemResult), and is named in the parity profile too.
    const target = poem.dominant?.margin === "clear" ? poem.dominant : null;
    const held = c.metre ?? (c.ownFeet ? OWN_METRE : null);
    const poemMetre = held ?? target?.metreId ?? null;
    // Free verse has no metre for its lines to share.
    const others =
      poemMetre === null && !poem.free ? familiesOfMost(results.filter((_, i) => i !== at)) : [];
    const basis: IslahBasis =
      held !== null ? "pin" : target ? "poem" : others.length > 0 ? "others" : "line";
    const context = { basis, poemMetre, hedged: poemMetre === null };
    if (c.profile === "parity")
      return {
        line: { ...line, diagnostics: [...line.diagnostics, notBuilt("islah")] },
        ...context,
        candidates: [],
        closeWords: [],
      };
    const own = fixed.filter((f) => f.line === at);
    // Free verse has no metre a spelling could put the line in.
    const families = target ? [target.family] : others.map((f) => f.family);
    const closeWords = poem.free ? [] : closeWordsOf(line, c, families, own);
    // A line whose guessed word may be why it fits nothing is not called broken
    // (R-RNK-040), but islah says what the metre would need of the guesses. Any
    // other line not checked has no weights to compare.
    const guess = line.diagnostics.some((d) => d.code === "lex.guess_unfit");
    if (line.level === "notChecked" && !guess)
      return { line, ...context, candidates: [], closeWords };
    const nearest = (family?: string): Candidate[] => {
      const t = traceLine(line.input, c, family, own);
      if (!t) return [];
      const on = (
        lattice: ImprovedTrace["lattice"],
        budget: number,
        only?: ReadonlySet<string>,
      ): Candidate[] =>
        nearestMetres({
          ...t,
          lattice,
          costs: c.costs,
          budget,
          ...(only && { only }),
          reading: (metre, form, path, read) => {
            const variant = VARIANT[form] ?? "base";
            const n = line.words.length;
            return {
              variant,
              path: widenPath(n, t.words, readingPath(lattice, path)),
              weights: pathWeights(lattice, path),
              spans: widenSpans(n, t.words, pathSpans(lattice, path)),
              feet: alignFeet(metre, feetById, variant, read),
              impliedIzafat: impliedOn(line, t.words, lattice, path),
            };
          },
        });
      const found = on(asTyped(t.lattice).lattice, c.islahBudget);
      // R-CRW-012: a metre the scan fits with an izafat supplied is as the
      // scan has it. Any other is taken as typed: an izafat that takes the
      // place of an edit would hide the broken word.
      const supplied = new Set(
        line.matches.filter((m) => m.impliedIzafat !== null).map((m) => m.metreId),
      );
      if (supplied.size === 0) return found;
      const order = new Map(t.catalogue.metres.map((m, i) => [m.id, i]));
      const at = (x: Candidate): number => order.get(x.metreId) ?? 0;
      return [...on(t.lattice, 0, supplied), ...found.filter((x) => !supplied.has(x.metreId))]
        .sort((a, b) => a.cost - b.cost || at(a) - at(b))
        .slice(0, MAX_CANDIDATES);
    };
    return {
      line,
      ...context,
      candidates: othersFirst(
        others.map((f) => ({ others: f.cost, candidates: nearest(f.family) })),
        nearest(target?.family),
      ),
      closeWords,
    };
  }

  /** R-ISL-040: the words close to an unknown one that put the line in one of `families`, or in any metre if there are none. */
  function closeWordsOf(
    line: LineResult,
    c: EngineConfig,
    families: readonly string[],
    fixed: readonly FixedReading[],
  ): CloseWord[] {
    const held = (m: MetreMatchResult): boolean =>
      families.length === 0 || families.includes(m.family);
    // A word the user gave a weight is no slip, though a guess has that weight too (R-LEX-070).
    const given = new Set(
      line.words.flatMap((w, i) =>
        fixed.some((f) => f.word === i && "weights" in f && isOwnWeight(f.weights)) ||
        c.ownWords.some((o) => o.word === w.key)
          ? [i]
          : [],
      ),
    );
    return respellings(lex, line.input, line.words)
      .filter(({ words }) => !words.some((w) => given.has(w)))
      .flatMap(({ words, spelling, text }) => {
        const [first = 0] = words;
        // The user's readings stay with their words; two words made one move the rest back.
        const kept = fixed
          // A refused izafat follows the word, however it is spelt.
          .filter((f) => !words.includes(f.word) || ("izafat" in f && f.word === words.at(-1)))
          .map((f) => (f.word > first ? { ...f, word: f.word - words.length + 1 } : f));
        const r = scanImproved(text, c, { states: 0, edges: 0, ops: 0 }, kept);
        // Each metre must be sure of itself: the line's level may rest on another.
        const guessed = guesses(r.words ?? [], settled(r.words ?? [], kept, c));
        const sure = (m: MetreMatchResult): boolean =>
          surePath(r.words ?? [], guessed, m.path, c.costs.lookup.model);
        const matches = (r.matches ?? []).filter((m) => held(m) && sure(m));
        const cost = matches[0]?.cost;
        if (cost === undefined) return [];
        const metreIds = matches.map((m) => m.metreId);
        return [{ cost, close: { words: [...words], spelling, text, metreIds } }];
      })
      .sort((a, b) => a.cost - b.cost)
      .map((x) => x.close);
  }

  const all = currentMetres(artefact);
  return {
    poemOf,
    config: base,
    versions: versionsFor(base),
    scanLine,
    scanPoem,
    diagnose,
    islah: (lines, focus, overrides, fixed) =>
      diagnose(scanPoem(lines, overrides, fixed), focus, overrides, fixed),
    traceImproved: (text, overrides) =>
      traceLine(text, resolve(base, { ...overrides, profile: "improved" })),
    metres: (group, query) => {
      const q = query?.trim().toLowerCase() ?? "";
      return all
        .filter((m) => group === undefined || m.group === group)
        .filter(
          (m) => q === "" || [m.id, m.nameUr, m.nameEn].some((s) => s.toLowerCase().includes(q)),
        )
        .map(entry);
    },
    metre: (id) => {
      const m = byMetreId.get(id);
      return m ? entry(m) : null;
    },
  };
}
