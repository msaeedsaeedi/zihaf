// SPDX-License-Identifier: GPL-2.0-only
// Stage 2: tokenisation of a normalised line (architecture document §6;
// rules R-TOK-*, R-NRM-017, R-NRM-040).

import type { Diagnostic } from "./diagnostic.ts";
import { type Normalised, normalise } from "./normalise.ts";

/** A diacritic typed on a letter, kept as a constraint (R-NRM-040). */
export interface Mark {
  /** Index of the letter in `WordToken.key` that carries the mark. */
  readonly at: number;
  readonly mark: string;
}

export interface WordToken {
  /** Normalised text of the token, marks included. */
  readonly text: string;
  /** Lookup key: letters only, ZWNJ removed, ۓ folded to ئے. */
  readonly key: string;
  readonly marks: readonly Mark[];
  /** Positions in `key` where a ZWNJ stood (R-TOK-010). */
  readonly joins: readonly number[];
  /** Positions in `key` of a ہ typed ه that may stand for ھ (R-NRM-013). */
  readonly hehs: readonly number[];
  /** Half-open range of UTF-16 offsets in the original input. */
  readonly from: number;
  readonly to: number;
  /** False for digits and Latin text (R-TOK-030). */
  readonly scan: boolean;
}

export interface TokenisedLine {
  readonly tokens: readonly WordToken[];
  /** False when the line is over the word budget. */
  readonly scan: boolean;
  readonly diagnostics: readonly Diagnostic[];
}

/** A line longer than this many words is reported, not scanned (R-TOK-040). */
export const MAX_WORDS = 120;

const ZWNJ = "\u200C";
const HEH_GOAL = "\u06C1";
/** Separators: white space, punctuation and symbols (R-TOK-020, R-TOK-021). */
const SEPARATOR = /[\p{White_Space}\p{P}\p{S}]/u;
const ARABIC_LETTER = /[\p{Script=Arabic}&&\p{L}]/v;
const MARK = /\p{M}/u;
/** Diacritics kept as constraints: U+064B–U+065F and U+0670 (App. C). */
const isDiacritic = (ch: string): boolean => {
  const c = ch.charCodeAt(0);
  return (c >= 0x064b && c <= 0x065f) || c === 0x0670;
};
/** Tokens with no syllable of their own (R-TOK-031). */
const STRAY = new Set(["\u06BE", "\u06BA", "\u0642"]);

type Kind = "arabic" | "other";
const kindOf = (ch: string): Kind =>
  ARABIC_LETTER.test(ch) || MARK.test(ch) || ch === ZWNJ ? "arabic" : "other";

export function tokenise(input: string): TokenisedLine {
  return tokeniseNormalised(normalise(input));
}

export function tokeniseNormalised(n: Normalised): TokenisedLine {
  const diagnostics: Diagnostic[] = [...n.diagnostics];
  const tokens: WordToken[] = [];
  const hehAt = new Set(
    n.diagnostics.filter((d) => d.code === "nrm.heh_aspirate").map((d) => d.from),
  );
  const units = Array.from(n.text);
  // Start offset (in UTF-16 units of n.text) of each code point.
  const offset: number[] = [];
  let o = 0;
  for (const u of units) {
    offset.push(o);
    o += u.length;
  }

  const emit = (a: number, b: number): void => {
    // A token is a run of code points [a, b). Split it into script runs, so
    // "۲دل" scans دل and reports the digit (R-TOK-030).
    // A mark belongs to the letter before it, whatever its script.
    const kinds: Kind[] = [];
    for (let k = a; k < b; k++) {
      const u = units[k] ?? "";
      kinds.push(MARK.test(u) && k > a ? (kinds[k - a - 1] ?? "arabic") : kindOf(u));
    }
    let i = a;
    while (i < b) {
      const kind = kinds[i - a] ?? "arabic";
      let j = i + 1;
      while (j < b && kinds[j - a] === kind) j++;
      const from = n.from[offset[i] ?? 0] ?? 0;
      const last = (offset[j - 1] ?? 0) + (units[j - 1]?.length ?? 1) - 1;
      const to = n.to[last] ?? from;
      if (kind === "other") {
        tokens.push({
          text: units.slice(i, j).join(""),
          key: "",
          marks: [],
          joins: [],
          hehs: [],
          from,
          to,
          scan: false,
        });
        diagnostics.push({ code: "tok.not_scanned", rule: "R-TOK-030", from, to });
      } else {
        word(i, j, from, to);
      }
      i = j;
    }
  };

  const word = (a: number, b: number, from: number, to: number): void => {
    let key = "";
    const marks: Mark[] = [];
    const joins: number[] = [];
    const hehs: number[] = [];
    for (let i = a; i < b; i++) {
      const ch = units[i] ?? "";
      const at = n.from[offset[i] ?? 0] ?? from;
      const end = n.to[offset[i] ?? 0] ?? to;
      if (ch === ZWNJ) {
        if (key.length > 0 && !joins.includes(key.length)) joins.push(key.length);
      } else if (MARK.test(ch)) {
        if (key.length === 0) {
          diagnostics.push({ code: "nrm.orphan_mark", rule: "R-NRM-040", from: at, to: end });
        } else if (isDiacritic(ch)) {
          marks.push({ at: key.length - 1, mark: ch });
        } else {
          diagnostics.push({ code: "nrm.mark_ignored", rule: "R-NRM-040", from: at, to: end });
        }
      } else {
        // With a hamza it is ۂ, which is no aspirate.
        if (ch === HEH_GOAL && hehAt.has(at)) hehs.push(key.length);
        key += ch === "\u06D3" ? "\u0626\u06D2" : ch; // R-NRM-017
      }
    }
    // A ZWNJ at the end joins nothing.
    const inner = joins.filter((j) => j < key.length);
    if (key.length === 0) return;
    if (STRAY.has(key)) {
      diagnostics.push({ code: "tok.stray_dropped", rule: "R-TOK-031", from, to });
      return;
    }
    tokens.push({
      text: units.slice(a, b).join(""),
      key,
      marks,
      joins: inner,
      hehs,
      from,
      to,
      scan: true,
    });
  };

  let start = -1;
  for (let i = 0; i <= units.length; i++) {
    const sep = i === units.length || SEPARATOR.test(units[i] ?? "");
    if (sep && start >= 0) {
      emit(start, i);
      start = -1;
    } else if (!sep && start < 0) {
      start = i;
    }
  }

  const words = tokens.filter((t) => t.scan).length;
  let scan = true;
  if (words > MAX_WORDS) {
    scan = false;
    const to = n.to[n.to.length - 1] ?? 0;
    diagnostics.push({ code: "tok.line_too_long", rule: "R-TOK-040", from: 0, to });
  }
  diagnostics.sort((x, y) => x.from - y.from || x.to - y.to);
  return { tokens, scan, diagnostics };
}
