// SPDX-License-Identifier: GPL-2.0-only
// R-WGT-091: the letters under each weight where no lexicon row gives them.
// Not a source: the result keeps these apart from the lexicon's own split
// (R-WGT-090), and nothing writes them to the lexicon (C-08).

/** A letter with the weightless ھ and ں after it (R-WGT-050, R-WGT-060). */
const LETTER = /[^ھں][ھں]*/gu;
const WORD = /^\p{Script=Arabic}+$/u;

/** Letters that write a long vowel; after one of these a و or ی is a sound of its own. */
const VOWEL = /^[اآوی]/u;

/**
 * The one way to share a word's letters among its weights: a short takes one
 * letter, a long two, آ is a long by itself. Where that does not use every
 * letter once, one of these may, if only one does (`respelt`): a silent vowel,
 * a nasal ن, an aspirate written with ہ, ؤ at the end. A hamza with its vowel
 * at the end may be short (جائے `=-`: جا, ئے). Null for:
 * - any other silent letter, or a doubled one;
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
  const whole = share(letters, weights);
  if (whole) return whole;
  const ways = respelt(letters, weights).flatMap((l) => {
    const way = share(l, weights);
    return way ? [way] : [];
  });
  return ways.length === 1 ? (ways[0] ?? null) : null;
}

/** The letters with one spelling taken for one letter, or for none, each way it may be. */
function respelt(letters: readonly string[], weights: string): string[][] {
  const out: string[][] = [];
  const join = (i: number): number =>
    out.push([...letters.slice(0, i), `${letters[i]}${letters[i + 1]}`, ...letters.slice(i + 2)]);
  const [first = "", second = "", third = ""] = letters;
  // A long vowel read short: its letter is silent (میری `-x`: م, ری).
  if (weights.startsWith("-") && /^[وی]$/u.test(second) && !VOWEL.test(first) && !VOWEL.test(third))
    out.push([first, ...letters.slice(2)]);
  letters.forEach((l, i) => {
    const next = letters[i + 1];
    const after = letters[i + 2];
    if (next === undefined || after === undefined) return;
    // باندھتے: بان, دھ, تے.
    if (VOWEL.test(l) && next === "ن" && !VOWEL.test(after)) join(i);
    // تمہیں: ت, مہیں.
    if (/^[من]$/u.test(l) && next === "ہ" && VOWEL.test(after)) join(i);
  });
  return out;
}

/** Null unless the weights use every letter once. */
function share(letters: readonly string[], weights: string): string[] | null {
  const out: string[] = [];
  let at = 0;
  for (const [i, w] of Array.from(weights).entries()) {
    const first = letters[at++];
    if (first === undefined) return null;
    const ends = i > 0 && i === weights.length - 1;
    // جاؤں: جا, ؤں.
    const long = first.startsWith("آ") || (ends && at === letters.length && first.startsWith("ؤ"));
    if (w === "-") {
      if (long || first === "ے") return null;
      const vowel = letters[at] ?? "";
      if (ends && at === letters.length - 1 && first === "ئ" && /^[یے]/u.test(vowel)) {
        out.push(first + vowel);
        at++;
      } else out.push(first);
    } else if (long) out.push(first);
    else {
      const second = letters[at++];
      if (second === undefined || second.startsWith("آ")) return null;
      out.push(first + second);
    }
  }
  return at === letters.length ? out : null;
}
