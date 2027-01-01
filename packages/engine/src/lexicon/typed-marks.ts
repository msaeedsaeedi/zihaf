// SPDX-License-Identifier: GPL-2.0-only
// R-LEX-010 (WP-ENG-16, #110): whether a lexicon row agrees with the marks a
// writer typed inside the word. The row's side is its letters under each
// weight (R-WGT-090): their marks, a letter that ends one syllable and begins
// the next, which is doubled (حَب|بَت), and a consonant that closes a syllable,
// which has no vowel whether or not its jazm is kept (بَن|جَر).

import type { Mark } from "../text/tokenise.ts";

const ZABAR = "\u064E";
const PESH = "\u064F";
const ZER = "\u0650";
const SHADDA = "\u0651";
const JAZM = "\u0652";
const KHARI_ZABAR = "\u0670";
/** A letter has one of these at most: a short vowel, or none. */
const VOWELS: readonly string[] = [ZABAR, PESH, ZER, JAZM];

/** What a row says of the marks typed: silent where it does not give the letter's vowel. */
export type Agreement = "agrees" | "silent" | "contradicts";

/** A sounded letter: an aspirate and its ھ are one, whichever carries the mark. */
interface Sound {
  readonly letters: string;
  readonly marks: string;
}

function sounds(text: string): Sound[] {
  const out: { letters: string; marks: string }[] = [];
  for (const ch of text.normalize("NFC")) {
    const last = out.at(-1);
    if (last !== undefined && /\p{M}/u.test(ch)) last.marks += ch;
    else if (last !== undefined && ch === "ھ" && last.letters.length === 1) last.letters += ch;
    else out.push({ letters: ch, marks: "" });
  }
  return out;
}

interface RowSound {
  readonly marks: string;
  readonly doubled: boolean;
  /** It ends a syllable that another letter begins, and is no long vowel. */
  readonly closes: boolean;
  /** An alif of the same syllable follows, so its vowel is a zabar, written or not. */
  readonly beforeAlif: boolean;
}

/** The row's sounds, one for each of the key's; null where it does not spell the key. */
function rowSounds(key: readonly Sound[], syllables: readonly string[]): RowSound[] | null {
  const split = syllables.map(sounds);
  const flat = split.flatMap((s) =>
    s.map((x, i) => ({
      ...x,
      ends: i === s.length - 1,
      closes: i > 0 && i === s.length - 1 && !/[اآویے]/u.test(x.letters),
      next: s[i + 1]?.letters,
    })),
  );
  const out: RowSound[] = [];
  let at = 0;
  for (const [i, k] of key.entries()) {
    let x = flat[at++];
    if (x?.letters !== k.letters) return null;
    let marks = x.marks;
    const again = flat[at];
    const doubled = x.ends && again?.letters === k.letters && key[i + 1]?.letters !== k.letters;
    if (doubled && again !== undefined) {
      x = again;
      marks += again.marks;
      at++;
    }
    out.push({ marks, doubled, closes: x.closes, beforeAlif: x.next === "ا" });
  }
  return at === flat.length ? out : null;
}

function agreement(mark: string, x: RowSound): Agreement {
  if (mark === SHADDA) return x.doubled || x.marks.includes(SHADDA) ? "agrees" : "contradicts";
  if (VOWELS.some((v) => x.marks.includes(v)))
    return x.marks.includes(mark) ? "agrees" : "contradicts";
  if (x.beforeAlif || x.marks.includes(KHARI_ZABAR))
    return mark === ZABAR ? "agrees" : "contradicts";
  if (x.closes) return mark === JAZM ? "agrees" : "contradicts";
  return "silent";
}

/** Judges a row by its syllables, null where it has none. */
export type MarkCheck = (syllables: readonly string[] | null) => Agreement;

/**
 * The check for a word typed with these marks (R-NRM-040), or null when none
 * of them says anything of its reading. The marks of the last letter do not:
 * a zer there is izafat (R-CRW-010), a zabar or pesh joins it to an article
 * (R-CRW-040), and a shadda is heard only before such a vowel.
 */
export function markCheck(key: string, marks: readonly Mark[]): MarkCheck | null {
  if (marks.length === 0) return null;
  const word = sounds(key);
  /** The sound each letter of the key belongs to. */
  const of = word.flatMap((s, i) => s.letters.split("").map(() => i));
  const typed = marks
    .map((m) => ({ mark: m.mark, at: of[m.at] ?? word.length }))
    .filter((m) => m.at < word.length - 1 && (m.mark === SHADDA || VOWELS.includes(m.mark)));
  if (typed.length === 0) return null;
  return (syllables) => {
    const row = syllables && rowSounds(word, syllables);
    if (!row) return "silent";
    const all = typed.map((m) => {
      const x = row[m.at];
      return x ? agreement(m.mark, x) : "silent";
    });
    if (all.includes("contradicts")) return "contradicts";
    return all.includes("silent") ? "silent" : "agrees";
  };
}
