// SPDX-License-Identifier: GPL-2.0-only
// The result schema (INT-02, docs/reference/a-result-schema.md): what every
// channel returns. Plain JSON data. The JSON Schema is generated from the
// Zod schemas in apps/worker, which a type test holds to these types
// (ADR-021).
//
// Every field of the reference is here. Fields the engine cannot compute
// yet are null, and lists it cannot fill yet are empty; the comment on each
// names the work package that fills it.

import type { MetreFrequency, MetreGroup, MetreVariant } from "../catalogue/artefact.ts";

/** A weight string over `-`, `=` and `x`. */
export type Weights = string;

/** Half-open range of UTF-16 offsets in the original input. */
export interface Span {
  readonly start: number;
  readonly end: number;
}

/** The same text in Urdu and English. Urdu is null until WP-ENG-11 sets the wording. */
export interface Message {
  readonly ur: string | null;
  readonly en: string;
}

/** Present on every result (QR-07). */
export interface Versions {
  readonly engine: string;
  /** Content hashes of the artefacts the engine was created from. */
  readonly lexicon: string;
  readonly catalogue: string;
  /** The unknown-word model (R-G2P-001); null when the engine was given none. */
  readonly g2p: string | null;
  /** Hash of the configuration the result was computed with. */
  readonly config: string;
}

/** Work counters (§6 "Stage 5"). */
export interface Work {
  readonly states: number;
  readonly edges: number;
  readonly ops: number;
}

/** R-RNK-040. `notSure`: every match rests on an unlikely guess of an unknown word. */
export type Level = "fits" | "notSure" | "noFit" | "notChecked";
export type Margin = "clear" | "close";
export type Confidence = "lexicon" | "derived" | "model";
/** Where a reading came from (R-LEX-001). */
export type ReadingSource =
  | "exception"
  | "lexicon"
  | "plural"
  | "variation"
  | "derived"
  | "compound"
  | "g2p"
  | "user";
export type Severity = "error" | "warning" | "info";
/** Which of a metre's patterns matched (R-MTR-001..004). */
export type Variant = "base" | "finalShort" | "caesuraShort" | "both";

export interface ReadingResult {
  readonly weights: Weights;
  /**
   * The letters under each weight, one text each (R-WGT-090): کِ, تا, ب for
   * `-=-`. Null where no lexicon row settles them: derived, compound
   * and guessed readings, an exception unless another row of the word has its
   * weight, and, in the parity profile, every exception and any reading a
   * cross-word rule changed.
   */
  readonly syllables: string[] | null;
  /**
   * Where `syllables` is null, the letters shared out by rule (R-WGT-091): the
   * only way the weights allow. Not from the lexicon and not a source; a
   * display must say so. Null where the letters do not settle it, for a word
   * of one weight, and, in the parity profile, where a cross-word rule changed
   * the reading.
   */
  readonly ruleSyllables: string[] | null;
  /** 0 in the parity profile. */
  readonly cost: number;
  readonly rules: string[];
  readonly source: ReadingSource;
  /** Lexicon rows used. */
  readonly entryIds: string[];
}

export interface WordAnalysis {
  readonly span: Span;
  readonly surface: string;
  readonly key: string;
  readonly readings: ReadingResult[];
  /** Null when the word has no readings. */
  readonly confidence: Confidence | null;
}

export interface Foot {
  readonly id: string;
  readonly nameUr: string;
  readonly nameEn: string;
  readonly first: number;
  readonly last: number;
}

/**
 * The weights one word gives in a match (R-MTR-070): `weights[start, end)`,
 * empty for a word that adds no syllable, and the rules behind them: the
 * reading's own and the cross-word rules that changed it.
 */
export interface WordSpan {
  readonly start: number;
  readonly end: number;
  readonly rules: string[];
}

/** The izafats a reading supplies where the text has no mark (R-CRW-012). */
export interface ImpliedIzafat {
  /** The words, in order, each as it would be written with its mark. */
  readonly words: { readonly word: number; readonly spelling: string }[];
  /** The line's input with the marks put in. */
  readonly text: string;
}

export interface MetreMatchResult {
  readonly metreId: string;
  /** The metre's family, as its first metre's ID; a poem's metre is a family (R-POEM-010). */
  readonly family: string;
  readonly frequency: MetreFrequency;
  readonly variant: Variant;
  /**
   * Chosen reading index per word (an index into its `readings`), -1 for a
   * word that is not scanned or adds no syllable. Null where the matcher
   * keeps no path (Hindi and zamzama, R-MTR-020).
   */
  readonly path: number[] | null;
  readonly weights: Weights | null;
  /**
   * Each foot over `weights` (R-MTR-060). Null for Hindi and zamzama
   * metres (#133) and where there is no path.
   */
  readonly feet: Foot[] | null;
  /** One span per word, in order, tiling `weights` (R-MTR-070); null with `path`. */
  readonly spans: WordSpan[] | null;
  /** Null when it reads no izafat but those typed, and where there is no path. */
  readonly impliedIzafat: ImpliedIzafat | null;
  readonly cost: number;
}

export interface DiagnosticResult {
  /** Stable code, e.g. `lex.unknown_word`. */
  readonly code: string;
  readonly severity: Severity;
  /** The rule that raised it, if one did. */
  readonly rule: string | null;
  readonly message: Message;
  readonly span: Span | null;
}

export interface LineResult {
  readonly input: string;
  readonly level: Level;
  /** Null until ranking measures margins (R-RNK-040, WP-ENG-09). */
  readonly margin: Margin | null;
  readonly words: WordAnalysis[];
  /** Sorted by cost, then catalogue order. */
  readonly matches: MetreMatchResult[];
  readonly diagnostics: DiagnosticResult[];
  readonly versions: Versions;
  readonly work: Work;
}

/** The poem's metre (R-POEM-010). */
export interface Dominant {
  /** The metre of the family that is the best match of the most lines; the pin, when there is one. */
  readonly metreId: string;
  /** A line is in the poem's metre when one of its matches has this family. */
  readonly family: string;
  /** `close`: another family fits as many lines at nearly the same cost. */
  readonly margin: Margin;
}

/**
 * A line of free verse in the poem's foot (R-POEM-030), read as typed: no
 * izafat is supplied. `path`, `weights` and `spans` are as in MetreMatchResult.
 */
export interface FreeLine {
  /** `notSure`: it rests on an unlikely guess of an unknown word (R-RNK-040). */
  readonly level: "fits" | "notSure";
  readonly path: number[];
  readonly weights: Weights;
  /** `weights` as the feet read them: each `x` is the weight of its place. */
  readonly read: Weights;
  /** The feet over `weights`; a foot broken by the line's end has only its part here. */
  readonly feet: Foot[];
  readonly spans: WordSpan[];
  /** The line begins by finishing the last foot of the line before. */
  readonly startsInFoot: boolean;
  /** The line's last foot is finished on the next line. */
  readonly endsInFoot: boolean;
  readonly cost: number;
}

/** A poem in free verse: lines of any number of one foot (R-POEM-030). */
export interface FreeVerse {
  /** The foot that repeats. */
  readonly footId: string;
  readonly nameUr: string;
  readonly nameEn: string;
  readonly group: MetreGroup;
  /** One per line of the poem; null for a line that does not fit the foot or was not scanned. */
  readonly lines: (FreeLine | null)[];
}

export interface PoemResult {
  readonly lines: LineResult[];
  /** Null when no family fits most of the lines, in free verse, and in the parity profile (R-POEM-001). */
  readonly dominant: Dominant | null;
  /** Set when the poem is free verse; `dominant` is then null. */
  readonly free: FreeVerse | null;
  /**
   * Checked lines not in the poem's metre (with a pin, not in the pin's family)
   * or its free verse's foot, as indices into `lines`; empty while it has neither.
   */
  readonly outliers: number[];
}

export type AlignmentOp = "match" | "sub" | "ins" | "del";

export interface Place {
  readonly word: number;
  readonly syllable: number;
}

export interface Deviation extends Place {
  readonly operation: "sub" | "ins" | "del";
  readonly expected: "-" | "=" | null;
  readonly rules: string[];
  readonly message: Message;
}

/**
 * A word spelt like one the lexicon lacks, with which the line fits
 * (R-ISL-040). The word typed may be a slip or sound: the lexicon cannot say.
 */
export interface CloseWord {
  /** The words it replaces: one, or two that are one word. */
  readonly words: number[];
  readonly spelling: string;
  /** The line's input with the spelling put in. */
  readonly text: string;
  /** The metres that line fits, of those it is held to, cheapest first. */
  readonly metreIds: string[];
}

export interface Suggestion {
  /** §6 "Repair". */
  readonly kind: "wordSwap" | "closedClass" | "reorder";
  readonly text: string;
}

export interface Candidate {
  readonly metreId: string;
  readonly cost: number;
  readonly edits: number;
  /** The line as the first fix reads it (FR-ISL-02): its form of the metre, readings, weights and spans, as in a match. */
  readonly variant: Variant;
  readonly path: number[];
  readonly weights: Weights;
  readonly spans: WordSpan[];
  readonly impliedIzafat: ImpliedIzafat | null;
  /** One for each syllable of `weights`, and an `ins` for each the line lacks. */
  readonly alignment: AlignmentOp[];
  /** The metre's weights, `=` or `-`: one for each of `alignment` but the `del`s. */
  readonly read: Weights;
  /** Feet over `read`; null where the metre's feet are not known (#133). */
  readonly feet: Foot[] | null;
  readonly deviations: Deviation[];
  /** Other fixes of the same cost in other words, each as its places (R-ISL-030). */
  readonly ties: Place[][];
  readonly suggestions: Suggestion[];
}

/**
 * What a diagnosis holds the line to (R-ISL-020): the user's pin, the poem's
 * metre, the metres most of the other lines fit, or nothing but the line.
 */
export type IslahBasis = "pin" | "poem" | "others" | "line";

export interface IslahResult {
  readonly line: LineResult;
  readonly basis: IslahBasis;
  /** The metre the line is held to: the pin, or the poem's when its margin is clear (R-ISL-020). */
  readonly poemMetre: string | null;
  /** No metre is settled (basis `others` or `line`): the candidates are guesses. */
  readonly hedged: boolean;
  /** The nearest metres, cheapest first (R-ISL-010); with basis `others`, those the other lines fit come before the rest. */
  readonly candidates: Candidate[];
  /** For each word the lexicon lacks (R-ISL-040), whether or not the line fits as typed. */
  readonly closeWords: CloseWord[];
}

/** A catalogue entry, as the metres operations return it. */
export interface MetreEntry {
  readonly id: string;
  readonly group: MetreGroup;
  readonly nameUr: string;
  readonly nameEn: string;
  readonly frequency: MetreFrequency;
  readonly pattern: string;
  readonly variants: MetreVariant[];
  /**
   * The entry the improved profile uses in this one's place; null for a
   * current entry. Only the parity profile reports a superseded one. The
   * entry's pattern and frequency are the catalogue's in either profile.
   */
  readonly supersededBy: string | null;
  /** Example lines; empty until corpora Zihaf may ship carry metre labels. */
  readonly examples: string[];
}
