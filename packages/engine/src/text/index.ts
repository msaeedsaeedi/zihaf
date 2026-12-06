// SPDX-License-Identifier: GPL-2.0-only
// Stages 1–2: normalisation and tokenisation (WP-ENG-01).
export type { Diagnostic, DiagnosticCode } from "./diagnostic.ts";
export { lexiconKey } from "./key.ts";
export { type Normalised, normalise } from "./normalise.ts";
export {
  type Mark,
  MAX_WORDS,
  type WordToken,
  type TokenisedLine,
  tokenise,
  tokeniseNormalised,
} from "./tokenise.ts";
export { LEGACY_MARKS, type ParityToken, removeLegacyMarks, tokeniseParity } from "./parity.ts";
