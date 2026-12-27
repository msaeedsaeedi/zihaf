// SPDX-License-Identifier: GPL-2.0-only
// L-04: do a row's syllables spell its key? Legacy writes syllables as
// they are pronounced, not as the word is spelled (آئس → آ+اِس; izafat
// adds ے; tashdid doubles a letter). So the check aligns the two under a
// closed list of pronunciation conventions, measured on the migrated
// lexicon; anything else is a finding.

/** Key letters (left) written in the syllables as (right). */
export const SUBSTITUTIONS: readonly (readonly [string, string])[] = [
  // Vowel letters and hamza as pronounced.
  ["ی", "ے"],
  ["ے", "ی"],
  ["ئ", "ے"],
  ["ئ", "ا"],
  ["ئ", "ی"],
  ["ۓ", "ے"],
  ["ی", "ا"],
  ["ی", "و"],
  ["و", "ا"],
  ["ؤ", "او"],
  ["ؤ", "وا"],
  ["ؤ", "و"],
  ["ء", "اے"],
  ["ء", "ا"],
  ["ء", "ے"],
  ["ء", "ی"],
  ["آ", "ا"],
  ["أ", "ا"],
  // Izafat on ہ, teh marbuta, final ہ as a vowel, tanwin.
  ["ۂ", "ہاے"],
  ["ۂ", "ہے"],
  ["ۂ", "ہ"],
  ["ۃ", "ت"],
  ["ۃ", "ہ"],
  ["ة", "ت"],
  ["ہ", "ا"],
  ["ا", "ن"],
  // One sound typed with ہ (R-WGT-091): انہوں, sounded انھوں.
  ["نہ", "نھ"],
  ["مہ", "مھ"],
  // Noon ghunna and assimilation.
  ["ن", "ں"],
  ["ن", "م"],
  // Arabic consonants written by their Urdu sound.
  ["ذ", "ز"],
  ["ض", "ز"],
  ["ظ", "ز"],
  ["ث", "س"],
  ["ص", "س"],
  ["ط", "ت"],
  ["ح", "ہ"],
  ["ع", "ا"],
];

/** Key letters that may go unwritten (silent alif, vav, yeh, ain, he). */
export const SILENT = new Set(["ا", "و", "ی", "ع", "ہ"]);

/** Letters the syllables may add: vowels, izafat ے, glides. */
export const ADDED = new Set(["ے", "ی", "ا", "و"]);

const ARTICLE = "ال";

/**
 * The article's ل assimilated to `next`: written as `next` as sounded. (Written
 * as ل it needs no rule: the alif is silent and ل matches itself.)
 */
const assimilates = (next: string, written: string): boolean =>
  written === next || SUBSTITUTIONS.some(([a, b]) => a === next && b === written);

/** Letters of a syllable string: no marks, `+`, spaces or ZWNJ. */
export const syllableLetters = (s: string): string[] =>
  Array.from(s).filter((c) => !/[\p{M}+\s\u200C]/u.test(c));

/**
 * True if the syllables spell the key under the conventions above, plus:
 * a doubled letter or aspirate (tashdid), and the Arabic article ال
 * before a letter of the same word, written as that next letter
 * (assimilated). Its ل is never silent: a lost ل is a finding (گالف → گاف).
 */
export function spells(key: string, syllables: string): boolean {
  const chars = Array.from(key);
  const k = chars.filter((c) => !/\s/u.test(c));
  // Indices in k where a word begins (the article only stands there).
  const starts = new Set<number>();
  let w = 0;
  chars.forEach((c, x) => {
    if (/\s/u.test(c)) return;
    if (x === 0 || /\s/u.test(chars[x - 1] ?? "")) starts.add(w);
    w++;
  });
  const s = syllableLetters(syllables);
  const n = k.length;
  const m = s.length;
  // 0 unknown, 1 true, 2 false.
  const memo = new Uint8Array((n + 1) * (m + 1));
  const at = (xs: string[], i: number, w: string): boolean => {
    const ws = Array.from(w);
    return ws.every((c, d) => xs[i + d] === c);
  };
  const go = (i: number, j: number): boolean => {
    const slot = i * (m + 1) + j;
    const seen = memo[slot] ?? 0;
    if (seen !== 0) return seen === 1;
    memo[slot] = 2; // no cycles: every step advances i or j
    let ok = false;
    if (i === n && j === m) ok = true;
    if (!ok && i < n && j < m && k[i] === s[j]) ok = go(i + 1, j + 1);
    if (!ok)
      for (const [a, b] of SUBSTITUTIONS)
        if (at(k, i, a) && at(s, j, b) && go(i + Array.from(a).length, j + Array.from(b).length)) {
          ok = true;
          break;
        }
    if (!ok && at(k, i, ARTICLE) && i + 2 < n && !starts.has(i + 2))
      ok = j < m && assimilates(k[i + 2] ?? "", s[j] ?? "") && go(i + 2, j + 1);
    if (!ok && i < n && SILENT.has(k[i] ?? "")) ok = go(i + 1, j);
    if (!ok && j < m) {
      const c = s[j] ?? "";
      if (ADDED.has(c)) ok = go(i, j + 1);
      else if (j > 0 && c === s[j - 1]) ok = go(i, j + 1);
      else if (s[j + 1] === "ھ" && j >= 2 && c === s[j - 2] && s[j - 1] === "ھ") ok = go(i, j + 2);
    }
    memo[slot] = ok ? 1 : 2;
    return ok;
  };
  return go(0, 0);
}
