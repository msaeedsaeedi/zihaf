// SPDX-License-Identifier: GPL-2.0-only
// What a report of words is about (FR-REP-02): one word, or neighbours that are
// one phrase, with the izafats the reporter says are between them. A phrase the
// engine did not see as one can be reported only so.
import type { LineResult } from "@zihaf/engine";
import { MARK, unmarked } from "../taqti/view.ts";

/** Words of the misra from one index to another, both in it. */
export interface Span {
  readonly from: number;
  readonly to: number;
}
export const one = (word: number): Span => ({ from: word, to: word });

/**
 * The words chosen once `word` is pressed: a neighbour joins them, the first or
 * the last of several leaves them, and any other word begins anew.
 */
export function pressed(span: Span | null, word: number): Span {
  if (!span) return one(word);
  const { from, to } = span;
  if (word === from - 1) return { from: word, to };
  if (word === to + 1) return { from, to: word };
  if (from < to && word === from) return { from: from + 1, to };
  if (from < to && word === to) return { from, to: to - 1 };
  return one(word);
}

/** The word with its izafat as it is written: پردۂ, دنیائے, دلِ. */
function marked(surface: string): string {
  if (/[^ا]ہ$/u.test(surface) && surface.length > 2) return `${surface.slice(0, -1)}ۂ`;
  return /[او]$/u.test(surface) ? `${surface}ئے` : `${surface}\u0650`;
}

/** The words after which the engine reads an izafat, typed or supplied (R-CRW-010 to 012). */
export const engineZers = (r: LineResult): ReadonlySet<number> =>
  new Set([
    ...r.words.flatMap((w, i) => (MARK.test(w.surface.normalize("NFD")) ? [i] : [])),
    ...(r.matches[0]?.impliedIzafat?.words.map((w) => w.word) ?? []),
  ]);

/** The words as the reporter says they are read: with a mark at each of `zers`, and none elsewhere. */
export function phrase(r: LineResult, { from, to }: Span, zers: ReadonlySet<number>): string {
  // An izafat the engine supplied keeps its spelling: پرتوِ, where آرزو takes ئے.
  const supplied = new Map(r.matches[0]?.impliedIzafat?.words.map((w) => [w.word, w.spelling]));
  return r.words
    .slice(from, to + 1)
    .map((w, k) => {
      const word = from + k;
      // What follows the last word is not asked about.
      if (word === to) return w.surface;
      const plain = unmarked(w.surface);
      if (!zers.has(word)) return plain;
      return plain === w.surface ? (supplied.get(word) ?? marked(plain)) : w.surface;
    })
    .join(" ");
}
