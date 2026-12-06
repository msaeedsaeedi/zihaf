// SPDX-License-Identifier: GPL-2.0-only
// Parity profile: line cleaning exactly as the 2015 engine did it
// (R-NRM-900; legacy `HelperClasses.cs:544–576` at upstream 058fcd6).
// Checked against the oracle in test/parity.test.ts.

export interface ParityToken {
  /** The word as legacy stores it after `Lines.Replace`. */
  readonly text: string;
  /** Lookup key: `text` without the 11 legacy marks (`Araab.removeAraab`). */
  readonly key: string;
  /** Half-open range of UTF-16 offsets in the original input. */
  readonly from: number;
  readonly to: number;
}

/** Characters the legacy `Lines` constructor deletes (`HelperClasses.cs:546`). */
const DELETED = new Set([
  ",",
  '"',
  "*",
  "'",
  "-",
  "۔",
  "،",
  "?",
  "!",
  "\u0614",
  "؟",
  "‘",
  "(",
  ")",
  "؛",
  ";",
  "\u200B",
  "\u200C",
  "\u200D",
  "\uFEFF",
  ".",
  "\u0612",
  "؎",
  "=",
  "\u0611",
  "\u0613",
  "\uFDFD",
  "\uFDFA",
  ":",
  "’",
]);

/** The 11 marks of `Araab.characters` (`HelperClasses.cs:520`); LD-03. */
export const LEGACY_MARKS = new Set([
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
]);

/** .NET `Char.IsWhiteSpace`, used by `String.Trim()`. */
const DOTNET_SPACE = /[\t\n\v\f\r \u0085\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000]/;

export const removeLegacyMarks = (s: string): string =>
  Array.from(s)
    .filter((c) => !LEGACY_MARKS.has(c))
    .join("");

/** `Lines.Replace` (`HelperClasses.cs:560–576`). */
function legacyReplace(word: string): string {
  let w = word;
  if (w.length > 0) {
    if (w.endsWith("\u0626")) w = `${w.slice(0, -1)}\u06CC\u0654`;
    if (w.length >= 2) {
      w = w.replaceAll("\u0627\u0653", "\u0622");
      w = w.replaceAll("\u06C2", "\u06C1\u0654");
    }
  }
  return w;
}

/** Splits a line into the words legacy scans, in order. */
export function tokeniseParity(line: string): ParityToken[] {
  // Delete (keeping each kept unit's input offset), then split on ',' and
  // ' ' (',' is already deleted), trim each part, drop empty words.
  const kept: number[] = [];
  let text = "";
  for (let i = 0; i < line.length; i++) {
    const ch = line[i] ?? "";
    if (!DELETED.has(ch)) {
      kept.push(i);
      text += ch;
    }
  }
  const out: ParityToken[] = [];
  let i = 0;
  while (i <= text.length) {
    let j = i;
    while (j < text.length && text[j] !== " ") j++;
    let a = i;
    let b = j;
    while (a < b && DOTNET_SPACE.test(text[a] ?? "")) a++;
    while (b > a && DOTNET_SPACE.test(text[b - 1] ?? "")) b--;
    if (b > a) {
      const word = legacyReplace(text.slice(a, b));
      const key = removeLegacyMarks(word);
      if (key.length > 0) {
        out.push({ text: word, key, from: kept[a] ?? 0, to: (kept[b - 1] ?? 0) + 1 });
      }
    }
    i = j + 1;
  }
  return out;
}
