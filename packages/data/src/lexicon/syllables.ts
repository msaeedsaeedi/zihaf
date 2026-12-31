// SPDX-License-Identifier: GPL-2.0-only
// The letters under each weight of a lexicon reading (R-WGT-090, #140). The
// lexicon splits a word into units of up to five letters, and one unit may
// hold several weights (مُکا `-=`), so a unit is cut further, by the weight
// the legacy scan gives it. Where letters and weights do not agree the
// reading has no split: nothing is guessed.

import { assignCode, isVowelPlusH, LegacyFault } from "@zihaf/engine/internal";
import { spells } from "./pronunciation.ts";

const NOON = "ن";
const JAZM = "ْ";
const ALIF_MADDA = "آ";

/**
 * A unit's letters, each with the marks and the weightless ھ and ں after it
 * (R-WGT-050, R-WGT-060); null if it holds anything but Arabic-script
 * letters and marks (some rows have brackets or digits).
 */
function letters(unit: string): string[] | null {
  const out: string[] = [];
  for (const c of unit) {
    if (c === "ھ" || c === "ں" || /^[ً-ٰٕ]$/u.test(c)) {
      if (out.length === 0) return null;
      out[out.length - 1] += c;
    } else if (/^\p{L}$/u.test(c) && /^\p{Script=Arabic}$/u.test(c)) out.push(c);
    else return null;
  }
  return out.length > 0 ? out : null;
}

/** Letters a letter counts for: آ is a long by itself. */
const size = (letter: string): number => (letter.startsWith(ALIF_MADDA) ? 2 : 1);

/** A nasal ن, typed with a jazm after a vowel, adds no weight (R-WGT-050). */
const isNasal = (letter: string, before: string | undefined): boolean =>
  letter.startsWith(NOON) && letter.includes(JAZM) && isVowelPlusH((before ?? "").charAt(0));

/** A unit cut by its weight: a short takes one letter, a long two. */
function cut(unit: string, weight: string): string[] | null {
  let ls = letters(unit);
  if (ls === null) return null;
  const need = Array.from(weight, (w): number => (w === "-" ? 1 : 2));
  const total = need.reduce((a, b) => a + b, 0);
  const have = ls.reduce((n, l) => n + size(l), 0);
  if (have === total + 1) {
    const k = ls.findIndex((l, i) => isNasal(l, ls?.[i - 1]));
    if (k > 0) ls = [...ls.slice(0, k - 1), `${ls[k - 1]}${ls[k]}`, ...ls.slice(k + 1)];
    else return null;
  } else if (have !== total) return null;
  const out: string[] = [];
  let i = 0;
  for (const n of need) {
    let cell = "";
    for (let left = n; left > 0; i++) {
      const l = ls[i] ?? "";
      // آ does not fit where the weight wants one letter.
      if (size(l) > left) return null;
      left -= size(l);
      cell += l;
    }
    out.push(cell);
  }
  return out;
}

/** A unit's own weight, by the scan for its letter count (R-WGT-010); "" where it has none. */
function unitWeight(unit: string): string {
  try {
    // Only the split matters here. A word of one or two letters would skip
    // it (R-LEX-050) and one in a final vowel would change the last weight
    // (R-WGT-020), so the word given is three consonants.
    return assignCode({
      word: "سبب",
      syllables: unit,
      arabic: false,
      persian: false,
      modified: false,
    });
  } catch (e) {
    if (e instanceof LegacyFault) return "";
    throw e;
  }
}

/**
 * One text per weight, or null where the split does not settle it: the
 * units do not spell the key (a variation read through its parent is
 * another spelling), or do not weigh what the reading does.
 */
export function weightSyllables(key: string, split: string, weight: string): string[] | null {
  const units = split.split(/[+ ]/).filter((u) => u !== "");
  if (units.length === 0 || weight === "" || !spells(key, split)) return null;
  // A word of one or two letters is weighed as one syllable whatever its
  // units are (R-LEX-050). A letter's name (ب: بے) is not cut to its weight.
  if (weight.length === 1) return cut(units.join(""), weight);
  const weights = units.map(unitWeight);
  const own = weights.join("");
  // The word may leave a final long flexible (R-WGT-020).
  if (own !== weight && own !== weight.replace(/x$/, "=")) return null;
  const out: string[] = [];
  for (const [i, u] of units.entries()) {
    const cells = cut(u, weights[i] ?? "");
    if (cells === null) return null;
    out.push(...cells);
  }
  return out;
}

/** و, ہ or ی as a consonant with a short vowel, then نْ and one last consonant: وَنْد, ہَنْگ. */
const FULL_NOON = /^[وہی][\u064E-\u0650]نْ\p{L}ھ?$/u;
/** A long vowel, then نْ and one last consonant: لانْگ in چھَلانْگ. */
const NASAL_NOON = /[اویے]نْ\p{L}ھ?$/u;

/** One unit's weight with its ن read as the handbook has it, or its own. */
function nasalUnit(unit: string, weight: string, first: boolean): string {
  // A nasal ن follows a short vowel only in a word's first syllable (§1.2).
  if (!first && weight === "=" && FULL_NOON.test(unit)) return "=-";
  // Five letters, the nasal one weighing nothing.
  if (weight === "-==" && letters(unit)?.length === 5 && NASAL_NOON.test(unit)) return "-=-";
  return weight;
}

/**
 * R-WGT-050, improved profile: a 2015 reading whose نْ the legacy scan
 * misreads (Scansion.cs:519–667), weighed again. It takes و, ہ and ی before
 * the ن for vowels, so a full ن is dropped as nasal (خا+وَنْد `==` for
 * `==-`), and has no case for a nasal ن in a five-letter unit (چھَلانْگ
 * `-==` for `-=-`). The handbook (§1.2): ن is nasal only after a long vowel,
 * but for some Indic words, in their first syllable. Undefined where there
 * is nothing to correct, or the split does not weigh what the reading does.
 */
export function nasalCorrection(
  key: string,
  split: string,
  weight: string,
): { weight: string; syllables: string[] } | undefined {
  if (!split.includes(`${NOON}${JAZM}`) || !spells(key, split)) return undefined;
  const units = split.split(/[+ ]/).filter((u) => u !== "");
  const own = units.map(unitWeight);
  // The word may leave a final long flexible (R-WGT-020).
  const flexible = weight.endsWith("x") && own.join("") !== weight;
  if (own.join("") !== (flexible ? weight.replace(/x$/, "=") : weight)) return undefined;
  const right = units.map((u, i) => nasalUnit(u, own[i] ?? "", i === 0));
  if (right.join("") === own.join("")) return undefined;
  const syllables: string[] = [];
  for (const [i, u] of units.entries()) {
    const cells = cut(u, right[i] ?? "");
    if (cells === null) return undefined;
    syllables.push(...cells);
  }
  const joined = right.join("");
  return { weight: flexible ? joined.replace(/=$/, "x") : joined, syllables };
}

/** The split of a ن entry's ں variant (R-WGT-050): خُو + ن `=-` gives خُوں `=`. */
export function noonGhunnaSyllables(
  syllables: readonly string[] | null,
  weight: string,
): string[] | null {
  const last = syllables?.at(-1);
  if (!syllables || last === undefined) return null;
  const at = last.lastIndexOf(NOON);
  if (at < 0 || /\p{L}/u.test(last.slice(at + 1))) return null;
  const nasal = `${last.slice(0, at)}ں`;
  if (weight.length === syllables.length) return [...syllables.slice(0, -1), nasal];
  return at === 0 && syllables.length > 1
    ? [...syllables.slice(0, -2), `${syllables.at(-2)}${nasal}`]
    : null;
}
