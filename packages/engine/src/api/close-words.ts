// SPDX-License-Identifier: GPL-2.0-only
// Typo or metre error (R-ISL-040, FR-ISL-07): the words close to one the
// lexicon lacks, in look or in sound. Whether one puts the line in a metre is the scan's to say
// (./engine.ts). The word may be sound and only missing from the lexicon, so
// it is never called a typo, and nothing is corrected.

import type { Lexicon } from "../lexicon/index.ts";
import type { WordAnalysis } from "./result.ts";

/**
 * Letters that differ only in dots or a small mark: the joining groups of the
 * Unicode Character Database, ArabicShaping.txt, for the letters of Urdu.
 */
const GROUPS = ["اآ", "بپتٹث", "جچحخ", "دڈذ", "رڑزژ", "سش", "صض", "طظ", "عغ", "کگ", "نں", "وؤ"];
/** Alike only where the letter joins the next: ن and ی have the tooth of ب there, ق the loop of ف. */
const INNER = ["بپتٹثنیئ", "فق"];
/** Of two joining groups in Unicode, since ی has no dots at the end of a word; they differ in the hamza. */
const YEHS = "یئ";
/** Letters of one sound in Urdu: T. Naseem and S. Hussain, "Spelling Error Trends in Urdu" (2007), p. 3. */
const SOUNDS = ["کق", "تط", "ثسص", "زذضظ", "اع", "حہھ"];

/** The letters that could have been meant for `letter`. */
function alike(letter: string, last: boolean): string[] {
  const groups = [...GROUPS, YEHS, ...SOUNDS, ...(last ? [] : INNER)];
  return [...new Set(groups.filter((g) => g.includes(letter)).join(""))].filter(
    (l) => l !== letter,
  );
}

/**
 * The lexicon has neither the word nor a stem of it. A word read as two put
 * together (R-LEX-030) is one too: مشتاک is not مشت and اک. Not where the
 * typist parted the two with a ZWNJ (R-TOK-010).
 */
export const isUnknown = (w: WordAnalysis): boolean =>
  w.key !== "" &&
  w.readings.every(
    (r) => r.source === "g2p" || (r.source === "compound" && !w.surface.includes("\u200C")),
  );

export interface Respelling {
  /** The words of the line it replaces: one, or two that are one word. */
  readonly words: readonly number[];
  readonly spelling: string;
  /** The line's input with the spelling put in. */
  readonly text: string;
}

/** `surface` with the letter at `at` of its key changed, its marks kept where they can be. */
function respelt(surface: string, key: string, at: number, letter: string): string {
  const chars = Array.from(surface.normalize("NFC"));
  const letters = chars.flatMap((c, i) => (/\p{L}/u.test(c) ? [i] : []));
  const i = letters.length === key.length ? letters[at] : undefined;
  return i === undefined
    ? key.slice(0, at) + letter + key.slice(at + 1)
    : chars.with(i, letter).join("");
}

/** Every close spelling of an unknown word of the line that is in the lexicon, one word at a time. */
export function respellings(
  lex: Lexicon,
  input: string,
  words: readonly WordAnalysis[],
): Respelling[] {
  const out: Respelling[] = [];
  const put = (first: number, last: number, spelling: string): void => {
    const start = words[first]?.span.start ?? 0;
    const end = words[last]?.span.end ?? start;
    out.push({
      words: first === last ? [first] : [first, last],
      spelling,
      text: input.slice(0, start) + spelling + input.slice(end),
    });
  };
  const known = (key: string): boolean =>
    lex.find(key) >= 0 ||
    // The izafat hamza is not part of the word (R-NRM-014).
    (key.endsWith("ۂ") && lex.find(`${key.slice(0, -1)}ہ`) >= 0);
  for (const [w, word] of words.entries()) {
    const { key } = word;
    if (isUnknown(word))
      for (let at = 0; at < key.length; at++)
        for (const letter of alike(key[at] ?? "", at === key.length - 1))
          if (known(key.slice(0, at) + letter + key.slice(at + 1)))
            put(w, w, respelt(word.surface, key, at, letter));
    const next = words[w + 1];
    // Two words with nothing but space between them.
    if (
      next &&
      next.key !== "" &&
      key !== "" &&
      (isUnknown(word) || isUnknown(next)) &&
      /^\s+$/u.test(input.slice(word.span.end, next.span.start)) &&
      known(key + next.key)
    )
      put(w, w + 1, word.surface + next.surface);
  }
  return out;
}
