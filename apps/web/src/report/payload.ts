// SPDX-License-Identifier: GPL-2.0-only
// What the report form sends (FR-REP-02, WP-WEB-08): the versions and the
// engine's result with every report, held to IDs and weights; the line, the
// word and the note only when the reporter ticks consent (QR-10). The
// Worker's schema (apps/worker/src/report.ts) is the contract; a test parses
// these payloads with it.
import type { LineResult } from "@zihaf/engine";
import { OWN } from "../taqti/own.ts";

/** The Worker's kinds; the form offers all but `other`. */
export const REPORT_KINDS = ["line", "word", "metre", "other"] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];

/** The Worker refuses a body over this (its MAX_BODY; a test keeps them equal). */
export const MAX_REPORT_BYTES = 4 * 1024;
/** The Worker's limits on free text, in characters. */
export const MAX_TEXT = 1000;
export const MAX_WORD = 100;
export const MAX_NOTE = 500;

/** What the reporter chose on the form. */
export interface ReportChoice {
  readonly kind: ReportKind;
  readonly consent: boolean;
  /** The word or phrase the report is about (kind `word`), as the reporter says it is read. */
  readonly word: string | null;
  /** A metre ID, or the weights expected for the word. Empty for none. */
  readonly expected: string;
  readonly note: string;
}

export interface ReportBody {
  readonly kind: ReportKind;
  readonly versions: LineResult["versions"];
  readonly output: {
    readonly level: LineResult["level"];
    readonly matches: { metreId: string; variant: string; weights: string | null }[];
    readonly words: string[][];
  };
  readonly consent: boolean;
  readonly text?: string;
  readonly word?: string;
  readonly expected?: string;
  readonly note?: string;
  readonly turnstile: string;
}

/**
 * Expected weights as typed: `=`, `-` and `x`, or the digits notation's 2
 * and 1 (§8), spaces allowed. Null when it is neither weights nor empty.
 */
export function expectedWeights(typed: string): string | null {
  const s = typed.trim();
  if (s === "") return "";
  if (!/^[-=x21\s]+$/.test(s)) return null;
  return s.replace(/2/g, "=").replace(/1/g, "-").replace(/\s+/g, " ");
}

/**
 * What the reporter expected, from the field the form shows for the kind:
 * a word's weights, or the metre for a line or metre report. A field the
 * kind hides is not sent. Null for weights that are not weights.
 */
export function expectedFor(kind: ReportKind, weights: string, metre: string): string | null {
  if (kind === "word") return expectedWeights(weights);
  return kind === "line" || kind === "metre" ? metre : "";
}

const byUser = (r: LineResult["words"][number]["readings"][number] | undefined): boolean =>
  r?.source === "user";
/**
 * The weight the user gave a word (R-LEX-070), as 2, 1 and x for either: what
 * they expect. Empty for none. A long sound at its end is the one they set: the
 * engine left it open by itself (R-WGT-020).
 */
export const givenWeights = (result: LineResult, word: number | null): string =>
  (result.words[word ?? -1]?.readings.find(byUser)?.weights ?? "")
    .replace(/=|x$/g, "2")
    .replace(/-/g, "1");

export function buildReport(result: LineResult, c: ReportChoice, token: string): ReportBody {
  const note = c.note.trim().slice(0, MAX_NOTE);
  const expected = c.expected.trim();
  return {
    kind: c.kind,
    versions: result.versions,
    // The Worker's caps: 20 matches, 40 words, 16 readings a word.
    output: {
      level: result.level,
      // The engine's own answer: no weight or bahr of the user's, nor what fits by them.
      matches: result.matches
        .filter(
          (m) =>
            m.metreId !== OWN &&
            !m.path?.some((k, word) => byUser(result.words[word]?.readings[k])),
        )
        .slice(0, 20)
        .map((m) => ({ metreId: m.metreId, variant: m.variant, weights: m.weights })),
      words: result.words.slice(0, 40).map((w) =>
        w.readings
          .filter((r) => !byUser(r))
          .slice(0, 16)
          .map((r) => r.weights),
      ),
    },
    consent: c.consent,
    ...(c.consent && { text: result.input.slice(0, MAX_TEXT) }),
    ...(c.consent && c.kind === "word" && c.word !== null && { word: c.word.slice(0, MAX_WORD) }),
    ...(expected !== "" && { expected }),
    ...(c.consent && note !== "" && { note }),
    turnstile: token,
  };
}

/** The body's size as sent, in bytes. */
export const reportBytes = (body: ReportBody): number =>
  new TextEncoder().encode(JSON.stringify(body)).length;

export type SendOutcome =
  | "sent"
  | "malformed"
  | "botCheck"
  | "tooLarge"
  | "tooMany"
  | "closed"
  | "offline";

/** What an answer from /api/v1/reports means for the reporter. */
export function outcome(status: number): SendOutcome {
  if (status === 201) return "sent";
  if (status === 403) return "botCheck";
  if (status === 413) return "tooLarge";
  if (status === 429) return "tooMany";
  if (status === 503) return "closed";
  return "malformed";
}

/**
 * The stored report's number (a ULID), from the Worker's answer: the only way
 * to ask for that report to be deleted (ADR-051). Null if it is not one.
 */
export function reportNumber(answer: unknown): string | null {
  const id = (answer as { id?: unknown } | null | undefined)?.id;
  return typeof id === "string" && /^[0-9A-HJKMNP-TV-Z]{26}$/.test(id) ? id : null;
}
