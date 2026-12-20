// SPDX-License-Identifier: GPL-2.0-only
// Diagnostics from normalisation and tokenisation (architecture document §6,
// stages 1–2). Each names the rule in docs/prosody/rules.md that raised it.

export type DiagnosticCode =
  /** ه after a letter that may form an aspirate; read as ہ and, in the improved profile, as ھ (R-NRM-013). */
  | "nrm.heh_aspirate"
  /** A combining mark with no letter before it in its token (R-NRM-040). */
  | "nrm.orphan_mark"
  /** A combining mark outside the diacritic range, ignored (R-NRM-040). */
  | "nrm.mark_ignored"
  /** Digits or Latin text: kept for display, not scanned (R-TOK-030). */
  | "tok.not_scanned"
  /** A lone ھ, ں or ق, dropped (R-TOK-031). */
  | "tok.stray_dropped"
  /** More words than the line budget; the line is not scanned (R-TOK-040). */
  | "tok.line_too_long";

export interface Diagnostic {
  readonly code: DiagnosticCode;
  readonly rule: string;
  /** Half-open range of UTF-16 offsets in the original input. */
  readonly from: number;
  readonly to: number;
}
