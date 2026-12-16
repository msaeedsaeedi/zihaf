// SPDX-License-Identifier: GPL-2.0-only
// R-WGT-091: the letters under each weight where no lexicon row gives them.
// Not a source: the result keeps these apart from the lexicon's own split
// (R-WGT-090), and nothing writes them to the lexicon (C-08).

/** A letter with the weightless ھ and ں after it (R-WGT-050, R-WGT-060). */
const LETTER = /[^ھں][ھں]*/gu;
const WORD = /^\p{Script=Arabic}+$/u;

/**
 * The one way to share a word's letters among its weights: a short takes one
 * letter, a long two, آ is a long by itself. Null where that does not use
 * every letter once (a silent or a doubled letter), and for:
 * - a word of one weight, which needs no split;
 * - a typed mark, which may double a letter, and anything but letters;
 * - للہ, whose long vowel is not written;
 * - a ے alone under a short: it only ends a syllable.
 */
export function lettersByWeight(key: string, weights: string): string[] | null {
  if (weights.length < 2 || !/^[=x-]+$/.test(weights)) return null;
  if (!WORD.test(key) || !/^\p{L}+$/u.test(key) || key.includes("للہ")) return null;
  const letters = key.match(LETTER) ?? [];
  if (letters.join("") !== key) return null;
  const out: string[] = [];
  let at = 0;
  for (const w of weights) {
    const first = letters[at++];
    if (first === undefined) return null;
    const long = first.startsWith("آ");
    if (w === "-") {
      if (long || first === "ے") return null;
      out.push(first);
    } else if (long) out.push(first);
    else {
      const second = letters[at++];
      if (second === undefined || second.startsWith("آ")) return null;
      out.push(first + second);
    }
  }
  return at === letters.length ? out : null;
}
