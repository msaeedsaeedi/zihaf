// SPDX-License-Identifier: GPL-2.0-only
// Build-time port of the legacy weight assignment (WP-ENG-03; R-WGT-010 to
// R-WGT-060, R-LEX-050, R-G2P-900). A line-by-line translation of
// `Scansion.cs` at upstream commit 058fcd6: `assignCode` (:409–518),
// `NoonGhunna` (:519–667), the letter-count scans (:668–1516),
// `removeTashdid` (:3261–3305) and the guesswork for unknown words
// (:3641–3689). Branches that cannot change the result are kept, so the port
// can be read side by side with the original.
//
// The legacy code indexes strings without bounds checks. Where C# would throw,
// the port throws a LegacyFault with the same exception name, and the parity
// fixtures check that it does (test/weights.test.ts). Strings are UTF-16 in
// both languages, so indexes agree.

/** A C# exception the legacy code would have raised for this input. */
export class LegacyFault extends Error {
  readonly exception: "IndexOutOfRangeException" | "ArgumentOutOfRangeException";
  constructor(exception: LegacyFault["exception"]) {
    super(exception);
    this.name = "LegacyFault";
    this.exception = exception;
  }
}

// Araab.characters (HelperClasses.cs:520): shadd, zer, jazm, khari zer,
// noon ghunna mark, khari zabar, do zabar, do zer, zabar, pesh, izafat.
const CHARACTERS = [
  "\u0651",
  "\u0650",
  "\u0652",
  "\u0656",
  "\u0658",
  "\u0670",
  "\u064B",
  "\u064D",
  "\u064E",
  "\u064F",
  "\u0654",
] as const;
const MARKS: ReadonlySet<string> = new Set(CHARACTERS);
const SHADD = CHARACTERS[0];
const ZER = CHARACTERS[1];
const JAZM = CHARACTERS[2];
const ZABAR = CHARACTERS[8];
const PESH = CHARACTERS[9];
const DO_CHASHMI = "ھ"; // ھ
const NOON_GHUNNA = "ں"; // ں
const ALIF_MADDA = "آ"; // آ

/** `s[i]`, throwing where C# would. */
export function at(s: string, i: number): string {
  if (i < 0 || i >= s.length) throw new LegacyFault("IndexOutOfRangeException");
  return s[i] as string;
}

/** C# `s.Remove(start, count)`. */
export function remove(s: string, start: number, count: number): string {
  if (start < 0 || count < 0 || start + count > s.length)
    throw new LegacyFault("ArgumentOutOfRangeException");
  return s.slice(0, start) + s.slice(start + count);
}

/** C# `s.Remove(start)`: Mono requires start < length. */
export function removeFrom(s: string, start: number): string {
  if (start < 0 || start >= s.length) throw new LegacyFault("ArgumentOutOfRangeException");
  return s.slice(0, start);
}

// .NET Char.IsWhiteSpace, which String.Trim() uses.
const WS_CODES = [
  [0x09, 0x0d],
  [0x20, 0x20],
  [0x85, 0x85],
  [0xa0, 0xa0],
  [0x1680, 0x1680],
  [0x2000, 0x200a],
  [0x2028, 0x2029],
  [0x202f, 0x202f],
  [0x205f, 0x205f],
  [0x3000, 0x3000],
] as const;
const isCsSpace = (c: string): boolean => {
  const n = c.charCodeAt(0);
  return WS_CODES.some(([a, b]) => n >= a && n <= b);
};
/** C# String.Trim(). */
export function csTrim(s: string): string {
  let a = 0;
  let b = s.length;
  while (a < b && isCsSpace(s[a] as string)) a++;
  while (b > a && isCsSpace(s[b - 1] as string)) b--;
  return s.slice(a, b);
}

/** Whether `s[i]` is one of CHARACTERS, all between U+064B and U+0670. */
const isAraab = (s: string, i: number): boolean => {
  const c = s.charCodeAt(i);
  return c >= 0x064b && c <= 0x0670 && MARKS.has(s.charAt(i));
};
/** Araab.removeAraab (HelperClasses.cs:523). */
export function removeAraab(s: string): string {
  // Most words have no mark: they are given back as they are.
  let i = 0;
  while (i < s.length && !isAraab(s, i)) i++;
  if (i === s.length) return s;
  let out = s.slice(0, i);
  for (; i < s.length; i++) if (!isAraab(s, i)) out += s.charAt(i);
  return out;
}

/** Removes ھ and ں, as legacy does "for scansion purposes". */
const dropHN = (s: string): string => s.replaceAll(DO_CHASHMI, "").replaceAll(NOON_GHUNNA, "");

const isMark = (c: string): boolean => MARKS.has(c);
const isMuarrab = (s: string): boolean => Array.from(s).some(isMark);
/** zer, zabar or pesh. */
const isVowelMark = (c: string): boolean => c === ZER || c === ZABAR || c === PESH;
const isJazm = (c: string): boolean => c === JAZM;

/** isVowelPlusH (Scansion.cs:242). */
export const isVowelPlusH = (c: string): boolean =>
  c === "ا" || c === "ی" || c === "ے" || c === "و" || c === "ہ" || c === "ؤ";

/**
 * locateAraab (Scansion.cs:302): for each letter, the mark after it or a
 * space. Only the first of several marks is taken; a second one counts as a
 * letter of its own.
 */
function locateAraab(word: string): string {
  let loc = "";
  for (let i = 0; i < word.length; i++) {
    if (i < word.length - 1) {
      const next = word[i + 1] as string;
      if (isMark(next)) {
        loc += next;
        i += 1;
      } else {
        loc += " ";
      }
    } else {
      loc += " ";
    }
  }
  return loc;
}

/** containsNoon (Scansion.cs:3147): ن anywhere but last. */
function containsNoon(word: string): boolean {
  if (word.length > 1) {
    for (let i = 0; i < word.length - 1; i++) if (word[i] === "ن") return true;
  }
  return false;
}

/** lengthOneScan (Scansion.cs:668). */
export function lengthOneScan(substr: string): string {
  return removeAraab(substr) === ALIF_MADDA ? "=" : "-";
}

/** lengthTwoScan (Scansion.cs:681), R-LEX-050. */
export function lengthTwoScan(substr: string): string {
  const stripped = removeAraab(dropHN(substr));
  let code = "=";
  if (at(substr, 0) === ALIF_MADDA) code = "=-";
  else if (isVowelPlusH(at(stripped, stripped.length - 1))) code = "x";
  return code;
}

/** NoonGhunna (Scansion.cs:519), R-WGT-050. */
function noonGhunna(word: string, code0: string): string {
  let code = code0;
  const subString = dropHN(word);
  const stripped = removeAraab(subString);
  const loc = locateAraab(subString);
  const s = (i: number): string => at(stripped, i);
  const l = (i: number): string => at(loc, i);
  if (stripped.length === 3) {
    if (s(0) === "آ") {
      if (s(1) === "ن" && isJazm(l(1))) {
        if (code === "=--") code = "=-";
      }
    } else if (s(1) === "ن" && isJazm(l(1))) {
      if (code === "=-") {
        if (s(0) === "ا") code = "=-";
        else if (isVowelPlusH(s(0))) code = "=";
      }
    }
  } else if (stripped.length === 4) {
    if (s(0) === "آ") {
      if (s(1) === "ن" && isJazm(l(1))) {
        if (code === "=-=") code = "==";
      }
    } else if (s(1) === "ن" && isJazm(l(1))) {
      if (code === "==") {
        if (s(0) === "ا") code = "==";
        else if (isVowelPlusH(s(0))) code = "-=";
      }
    } else if (s(2) === "ن" && isJazm(l(2))) {
      if (code === "=--") {
        if (isVowelPlusH(s(1))) code = "=-";
      } else if (code === "==") {
        if (isVowelPlusH(s(1)) && !isVowelPlusH(s(3))) code = "=-";
      }
    }
  } else if (stripped.length === 5) {
    if (s(0) === "آ") {
      if (s(1) === "ن" && isJazm(l(1))) {
        if (at(code, 1) === "-") code = remove(code, 1, 1);
      }
    } else if (s(1) === "ن" && isJazm(l(1))) {
      // Legacy tests code[0] here and changes nothing.
      at(code, 0);
    } else if (s(2) === "ن" && isJazm(l(2))) {
      if (at(code, 0) === "=" && at(code, 1) === "-") {
        if (isVowelPlusH(s(1))) code = remove(code, 1, 1);
      }
    } else if (s(3) === "ن" && isJazm(l(3))) {
      if (at(code, code.length - 1) === "-" && at(code, code.length - 2) === "-") {
        if (isVowelPlusH(s(2)) && code.length > 2 && at(code, code.length - 3) === "=")
          code = remove(code, code.length - 1, 1);
      }
    }
  }
  return code;
}

/** lengthThreeScan (Scansion.cs:698). */
export function lengthThreeScan(substr: string): string {
  let code = "";
  const subString = dropHN(substr);
  const stripped = removeAraab(subString);
  const s = (i: number): string => at(stripped, i);

  if (stripped.length === 1) return s(0) === "آ" ? "-" : "=";
  if (stripped.length === 2) return lengthTwoScan(substr);
  if (isMuarrab(subString)) {
    const loc = locateAraab(subString);
    const l = (i: number): string => at(loc, i);
    if (isJazm(l(1))) {
      code = s(0) === "آ" ? "=--" : "=-";
    } else if (isVowelMark(l(1))) {
      code = "-=";
    } else if (l(1) === SHADD) {
      code = "==";
    } else if (s(2) === "ا") {
      code = "-=";
    } else if (s(2) === "ا" || s(2) === "ی" || s(2) === "ے" || s(2) === "و" || s(2) === "ہ") {
      code = s(1) === "ا" ? "=-" : "-=";
    } else if (s(1) === "ا" || s(1) === "ی" || s(1) === "ے" || s(1) === "و" || s(2) === "ہ") {
      code = "=-";
    } else {
      code = "=-";
    }
  } else if (s(0) === "آ") {
    code = "==";
  } else if (s(1) === "ا") {
    code = "=-";
  } else if (s(2) === "ا") {
    code = "-=";
  } else if (s(1) === "ی" || s(1) === "ے" || s(1) === "و" || s(1) === "ہ") {
    if (s(2) === "ہ") code = "=-";
    else if (s(2) === "ی" || s(2) === "ے" || s(2) === "و") code = "-=";
    else code = "=-";
  } else if (s(2) === "ی" || s(2) === "ے" || s(2) === "و" || s(2) === "ہ") {
    code = "-=";
  } else {
    // isVowelPlusH(stripped[0]) and the default both give "-=".
    code = "-=";
  }

  if (containsNoon(stripped)) code = noonGhunna(substr, code);
  return code;
}

/** The `stripped[0] == 'ب'` block shared by the four- and five-letter scans. */
function beh(stripped: string, code: string): string {
  if (at(stripped, 0) !== "ب") return code;
  const c = at(stripped, 1);
  if (isVowelPlusH(c) || c === "ر" || c === "ن" || c === "غ") return "==-";
  return "--=-";
}

/** lengthFourScan (Scansion.cs:811). */
export function lengthFourScan(substr: string): string {
  let code = "";
  const subString = dropHN(substr);
  const stripped = removeAraab(subString);
  const s = (i: number): string => at(stripped, i);

  if (stripped.length === 1) {
    code = lengthOneScan(subString);
  } else if (stripped.length === 2) {
    code = lengthTwoScan(subString);
  } else if (stripped.length === 3) {
    code = lengthThreeScan(subString);
  } else if (s(0) === "آ") {
    code = `=${lengthThreeScan(remove(subString, 0, 1))}`;
  } else if (isMuarrab(subString)) {
    const loc = locateAraab(subString);
    const l = (i: number): string => at(loc, i);
    if (s(1) === "ا") {
      code = isJazm(l(2)) ? "=--" : "==";
    } else if (s(2) === "ا") {
      code = "-=-";
    } else if (s(1) === "و") {
      if (s(3) === "ت" && isJazm(l(3))) code = "=-";
      else if (isVowelMark(l(1))) code = "-=-";
      else code = isJazm(l(2)) ? "=--" : "==";
    } else if (s(1) === "ی") {
      if (s(3) === "ت" && isJazm(l(3))) code = "=-";
      else if (isVowelMark(l(0))) {
        if (isVowelMark(l(1))) code = "-=-";
        else code = isJazm(l(2)) ? "=--" : "==";
      } else code = "==";
    } else if (isVowelMark(l(0))) {
      if (isVowelMark(l(1))) {
        if (isVowelPlusH(s(2))) code = "-=-";
        else if (isJazm(l(2))) code = "-=-";
        else code = "--=";
      } else if (isJazm(l(1))) {
        code = "==";
      } else if (isJazm(l(2))) {
        code = "-=-";
      } else {
        code = s(3) === "ا" || s(3) === "ی" ? "--=" : "-=-";
      }
    } else if (isJazm(l(1))) {
      code = isJazm(l(2)) ? "==" : "=--";
    } else if (isJazm(l(2))) {
      code = "-=-";
    } else if (isVowelMark(l(2))) {
      code = "==";
    } else if (isVowelPlusH(s(2))) {
      code = "-=-";
    } else {
      code = "==";
    }
  } else if (isVowelPlusH(s(2))) {
    if (s(3) === "ا") code = "==";
    else if (isVowelPlusH(s(1))) code = "==";
    else code = "-=-";
  } else {
    code = "==";
  }

  if (containsNoon(stripped)) code = noonGhunna(substr, code);
  return code;
}

/** lengthFiveScan (Scansion.cs:1003). Unlike the others it reads marks from `substr`, ھ and ں included. */
export function lengthFiveScan(substr: string): string {
  let code = "";
  const subString = dropHN(substr);
  const stripped = removeAraab(subString);
  const s = (i: number): string => at(stripped, i);

  if (stripped.length === 3) {
    code = lengthThreeScan(substr);
  } else if (stripped.length === 4) {
    code = lengthFourScan(substr);
  } else if (s(0) === "آ") {
    code = `=${lengthFourScan(remove(substr, 0, 2))}`;
  } else if (isMuarrab(substr)) {
    const loc = locateAraab(substr);
    const l = (i: number): string => at(loc, i);
    if (s(1) === "ا" || s(2) === "ا" || s(3) === "ا") {
      if (s(2) === "ا") {
        code = "-==";
      } else if (s(1) === "ا") {
        if (isMark(l(0))) {
          code = `=${lengthThreeScan(remove(substr, 0, isMark(l(1)) ? 3 : 4))}`;
        } else {
          code = `=${lengthThreeScan(remove(substr, 0, isMark(l(1)) ? 2 : 3))}`;
        }
      } else {
        code = "==-";
        if (isVowelMark(l(1)) || isJazm(l(1))) code = "--=-";
        else code = beh(stripped, code);
      }
    } else if (
      s(1) === "و" ||
      s(2) === "و" ||
      s(3) === "و" ||
      s(1) === "ی" ||
      s(2) === "ی" ||
      s(3) === "ی"
    ) {
      if (s(1) === "و" || s(1) === "ی") {
        if (isJazm(l(1))) {
          if (isMark(l(0))) {
            code = `=${lengthThreeScan(remove(substr, 0, isMark(l(1)) ? 5 : 4))}`;
          } else {
            code = `=${lengthThreeScan(remove(substr, 0, isMark(l(1)) ? 3 : 4))}`;
          }
        } else if (isVowelMark(l(1))) {
          code = isVowelMark(l(2)) ? "--=-" : "-==";
        } else if (isVowelMark(l(2))) {
          // Both the jazm and the default branch give "==-".
          code = isVowelMark(l(3)) ? "=-=" : "==-";
        } else if (isJazm(l(2))) {
          if (isVowelMark(l(3))) code = "=-=";
          else if (isJazm(l(3))) code = "=---";
          else code = `=${lengthThreeScan(remove(substr, 0, isMark(l(2)) ? 4 : 3))}`;
        } else {
          code = `=${lengthThreeScan(remove(substr, 0, 2))}`;
        }
      } else if (s(2) === "و" || s(2) === "ی") {
        if (isVowelMark(l(2))) {
          if (isVowelMark(l(1))) code = isVowelMark(l(3)) ? "-----" : "--=-";
        } else {
          // The jazm branch and the default both give "-==".
          code = "-==";
        }
      } else if (s(3) === "و" || s(3) === "ی") {
        if (isVowelMark(l(2))) {
          if (isVowelMark(l(1))) code = isVowelMark(l(3)) ? "---=" : "--=-";
        } else if (isJazm(l(2))) {
          code = "-==";
        } else {
          code = "==-";
        }
      } else {
        // Unreachable in legacy too: one of the three tests above holds.
        if (isVowelMark(l(2))) {
          if (isVowelMark(l(1))) code = isVowelMark(l(3)) ? "-----" : "--=-";
        } else if (isJazm(l(2))) {
          code = "-==";
        } else {
          code = "==-";
        }
      }
    } else if (isVowelMark(l(1))) {
      if (isVowelMark(l(2))) code = s(4) === "ا" ? "---=" : "--=-";
      else code = "-==";
    } else if (isJazm(l(1))) {
      code = `=${lengthThreeScan(remove(substr, 0, isMark(l(0)) ? 4 : 3))}`;
    } else if (isVowelMark(l(2))) {
      code = "=-=";
    }
  } else if (s(1) === "ا" || s(2) === "ا" || s(3) === "ا") {
    if (s(2) === "ا") {
      code = "-==";
    } else if (s(1) === "ا") {
      if (s(3) === "ا") code = "==-";
      else if (isVowelPlusH(s(3))) code = isVowelPlusH(s(4)) ? "=-=" : "==-";
      else if (isVowelPlusH(s(4))) code = "=-=";
      else code = "==-";
    } else {
      code = beh(stripped, "==-");
    }
  } else if (isVowelPlusH(s(1)) || isVowelPlusH(s(2)) || isVowelPlusH(s(3))) {
    if (isVowelPlusH(s(2))) {
      code = "-==";
    } else if (isVowelPlusH(s(1))) {
      if (isVowelPlusH(s(3))) code = "==-";
      else if (isVowelPlusH(s(4))) code = "=-=";
      else code = "==-";
    } else {
      code = beh(stripped, "==-");
      if (s(4) === "ت" && s(3) === "ی") code = `${remove(code, code.length - 1, 1)}=`;
    }
  } else {
    code = beh(stripped, "==-");
    if (s(0) === "ت" || s(0) === "ش") code = "-==";
    if (s(4) === "ت" && s(3) === "ی") code = `${remove(code, code.length - 1, 1)}=`;
    if (s(4) === "ا") code = "-==";
    else if (isVowelPlusH(s(4))) code = "=-=";
  }

  if (containsNoon(stripped)) code = noonGhunna(substr, code);
  return code;
}

/** What `assignCode` reads from the legacy `Words` object. */
export interface AssignInput {
  /** The word as looked up (legacy `Words.word`): the reader's spelling, not the row's. */
  readonly word: string;
  /** The row's syllable split, joined by `+` or spaces (legacy `taqti`). */
  readonly syllables: string;
  /** Some language found for the word so far is Arabic (legacy: equals "عربی"). */
  readonly arabic: boolean;
  /** Some language found for the word so far is Persian (legacy: equals "فارسی"). */
  readonly persian: boolean;
  /** The word was derived from a stem (R-LEX-020); always false for lexicon rows. */
  readonly modified: boolean;
}

/**
 * assignCode (Scansion.cs:409), R-WGT-010 and R-WGT-020: the weight string
 * of one lexicon reading. May return "" (no syllable could be weighed).
 */
export function assignCode(input: AssignInput): string {
  const word1 = dropHN(removeAraab(input.word));
  const last = dropHN(input.syllables);
  if (word1.length === 2) return lengthTwoScan(word1);
  if (word1.length === 1) return lengthOneScan(word1);

  let code = "";
  const parts = csTrim(last)
    .split(/[+ ]/)
    .filter((p) => p !== "");
  for (const sub of parts) {
    const n = removeAraab(dropHN(sub)).length;
    if (n === 1) code += lengthOneScan(sub);
    else if (n === 2) code += at(removeAraab(sub), 0) === ALIF_MADDA ? "=-" : "=";
    else if (n === 3) code += lengthThreeScan(sub);
    else if (n === 4) code += lengthFourScan(sub);
    else if (n === 5) code += lengthFiveScan(sub);
  }

  if (code.trim() !== "") {
    const end = code[code.length - 1];
    if (end === "=" || end === "x") {
      const final = at(word1, word1.length - 1);
      if (isVowelPlusH(final)) {
        let keep = false;
        if (final === "ا" || final === "ی") {
          if (input.arabic && !input.modified) keep = true;
          else if (input.persian && final === "ا" && !input.modified) keep = true;
        }
        code = `${remove(code, code.length - 1, 1)}${keep ? "=" : "x"}`;
      }
    }
  }
  return code;
}

/**
 * removeTashdid (Scansion.cs:3261), R-WGT-070: a letter with shadd becomes
 * the letter with jazm, then the letter with zabar.
 */
export function removeTashdid(word: string): string {
  if (!isMuarrab(word)) return word;
  let wrd = "";
  for (let i = 0; i < word.length; i++) {
    const c = word[i] as string;
    if (c !== SHADD) {
      wrd += c;
      continue;
    }
    if (i - 2 > -1) {
      if (!isMark(at(word, i - 2))) {
        if (!isMark(at(word, i - 1))) {
          wrd = removeFrom(wrd, wrd.length - 1);
          wrd += at(word, i - 1) + JAZM + at(word, i - 1) + ZABAR;
        } else {
          wrd = removeFrom(wrd, wrd.length - 2);
          wrd += at(word, i - 2) + JAZM + at(word, i - 2) + ZABAR;
        }
      } else {
        wrd += JAZM + at(word, i - 1) + ZABAR;
      }
    } else {
      wrd += JAZM + at(word, i - 1) + ZABAR;
    }
  }
  return wrd;
}

/**
 * The guesswork for a word with no lexicon reading (Scansion.cs:3641–3689),
 * R-G2P-900. Returns "" when no letter-count rule gives a code: more than
 * five letters counted with ھ and ں, or a scan that sets none. Legacy then
 * tries a compound split (R-LEX-030, WP-ENG-02) and falls back to `---`
 * (R-G2P-910).
 */
export function guessCode(word: string): string {
  const newWord = removeTashdid(dropHN(word));
  // Legacy counts letters with ھ and ں still in the word.
  const length = removeAraab(word).length;
  let code = "";
  if (length === 1) code = newWord === ALIF_MADDA ? "=" : "-";
  else if (length === 2) code = lengthTwoScan(newWord);
  else if (length === 3) code = lengthThreeScan(newWord);
  else if (length === 4) code = lengthFourScan(newWord);
  else if (length === 5) code = lengthFiveScan(newWord);

  if (code !== "" && code[code.length - 1] === "=") {
    const bare = removeAraab(word.replaceAll(NOON_GHUNNA, ""));
    if (isVowelPlusH(at(bare, bare.length - 1))) code = `${remove(code, code.length - 1, 1)}x`;
  }
  return code;
}
