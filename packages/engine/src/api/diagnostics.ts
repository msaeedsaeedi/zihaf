// SPDX-License-Identifier: GPL-2.0-only
// Diagnostics as the result schema gives them: a stable code, a severity,
// the rule that raised it and an English message. Urdu messages wait for
// WP-ENG-11, where the wording is set (§8 "Web app views").

import type { DiagnosticResult, Severity, Span } from "./result.ts";

interface Kind {
  readonly severity: Severity;
  readonly rule: string | null;
  readonly en: string;
}

/** Every diagnostic code the engine gives, with its severity, rule and message. */
export const DIAGNOSTICS = {
  "nrm.heh_aspirate": {
    severity: "info",
    rule: "R-NRM-013",
    en: "ه after a letter that may form an aspirate can stand for ہ or ھ. Type the one you mean if the word is misread.",
  },
  "nrm.orphan_mark": {
    severity: "warning",
    rule: "R-NRM-040",
    en: "A diacritic has no letter before it.",
  },
  "nrm.mark_ignored": {
    severity: "info",
    rule: "R-NRM-040",
    en: "A mark outside the diacritic range was ignored.",
  },
  "tok.not_scanned": {
    severity: "info",
    rule: "R-TOK-030",
    en: "Digits or Latin text are shown but not scanned.",
  },
  "tok.stray_dropped": {
    severity: "info",
    rule: "R-TOK-031",
    en: "A lone ھ, ں or ق was dropped.",
  },
  "tok.line_too_long": {
    severity: "error",
    rule: "R-TOK-040",
    en: "The line has too many words to scan.",
  },
  "tok.nothing_to_scan": {
    severity: "info",
    rule: null,
    en: "The line has no words to scan.",
  },
  "lex.unknown_word": {
    severity: "error",
    rule: "R-LEX-001",
    en: "The word has no reading in the lexicon, so the line is not checked.",
  },
  "lex.guessed_word": {
    severity: "warning",
    rule: "R-G2P-001",
    en: "The word is not in the lexicon; its weights are a guess.",
  },
  "lex.mark_unfit": {
    severity: "info",
    rule: "R-NRM-041",
    en: "None of the readings found for the word agrees with the marks typed on it, so they are ignored.",
  },
  "lex.spell_short": {
    severity: "info",
    rule: "R-LEX-040",
    en: "The metre needs the word's short form, which is better spelt as it is read.",
  },
  "lex.guess_unfit": {
    severity: "error",
    rule: "R-RNK-040",
    en: "The line fits no metre with the weights guessed for a word the lexicon does not have, so it is not judged.",
  },
  "eng.legacy_fault": {
    severity: "error",
    rule: null,
    en: "The legacy engine fails on this line, so the parity profile does too.",
  },
  "inp.no_such_reading": {
    severity: "error",
    rule: null,
    en: "A fixed reading names no reading of the word, so it was ignored.",
  },
  "inp.no_such_word": {
    severity: "error",
    rule: "R-CRW-012",
    en: "An izafat was refused after a word the line does not have, so it was ignored.",
  },
  "inp.fixed_twice": {
    severity: "warning",
    rule: null,
    en: "A word was fixed twice; the first fix stands.",
  },
  "inp.bad_weights": {
    severity: "error",
    rule: "R-LEX-070",
    en: "A weight given for a word is not 1 to 12 of = and - (or x), or names no word to weigh, so it was ignored.",
  },
  "inp.own_weights_parity": {
    severity: "error",
    rule: "R-LEX-070",
    en: "The parity profile weighs every word as the 2015 engine did, so a weight given for one was ignored.",
  },
  "api.islah_not_built": {
    severity: "info",
    rule: null,
    en: "Islah is not built for the parity profile (#228): no candidates.",
  },
} as const satisfies Record<string, Kind>;

export type DiagnosticKind = keyof typeof DIAGNOSTICS;

/** A diagnostic of a known code; `detail` is added to the message. */
export function diagnostic(
  code: DiagnosticKind,
  span: Span | null,
  detail?: string,
): DiagnosticResult {
  const k: Kind = DIAGNOSTICS[code];
  return {
    code,
    severity: k.severity,
    rule: k.rule,
    message: { ur: null, en: detail === undefined ? k.en : `${k.en} (${detail})` },
    span,
  };
}

/** A notice that a part of the result is not built yet. */
export const notBuilt = (what: "islah"): DiagnosticResult =>
  diagnostic(`api.${what}_not_built`, null);
