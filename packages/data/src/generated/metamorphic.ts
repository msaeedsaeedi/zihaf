// SPDX-License-Identifier: GPL-2.0-only
// Metamorphic checks (WP-QA-03, BM-ACC-08; §11 "Metamorphic"). An in-metre
// line changed in a way that should not matter must keep its verdict.
// Whitespace and ZWNJ variants keep the level and the set of matched metres:
// ZWNJ is removed from the lookup key (R-TOK-010). A diacritic that agrees
// with the reading the engine chose may only remove readings, so the metre
// stays among the matches (R-NRM-040, R-LEX-010). That shows that correct
// marks do no harm, not that marks choose a reading: until R-LEX-010 is built
// (#110), marks that contradict the reading pass too.

import type { Engine, LineResult, Profile } from "@zihaf/engine";

export const ZWNJ = "‌";

const MARK = /\p{M}/gu;

/** Extra spaces: two between words, one at each end of the line. */
export const whitespaceVariant = (words: readonly string[]): string => ` ${words.join("  ")} `;

/**
 * A ZWNJ at the end of each word, before its space. Punctuation alone is not
 * a word and gets none (R-TOK-020).
 */
export const zwnjVariant = (words: readonly string[]): string =>
  words.map((w) => (/\p{L}/u.test(w) ? `${w}${ZWNJ}` : w)).join(" ");

/** The words with any ZWNJ taken off: a line with and without ZWNJ is one line here. */
const unjoined = (words: readonly string[]): string[] =>
  words.map((w) => w.replaceAll(ZWNJ, "")).filter((w) => w !== "");

/**
 * A word typed in izafat (R-CRW-010): its last mark is the izafat mark, which a
 * diacritic variant must keep, so such a word is not varied (as in run.ts).
 */
const IZAFAT_END = /(?:\u0650|\u0654|[\u06c2\u0626\u06d3])$/u;

/**
 * The word with the marks of its chosen reading, when those marks spell the
 * word's own letters; null if there is no reading, it spells other letters,
 * or it is in izafat.
 */
export function vowelled(
  word: string,
  syllables: readonly string[] | null | undefined,
): string | null {
  if (syllables === null || syllables === undefined || syllables.length === 0) return null;
  if (IZAFAT_END.test(word)) return null;
  const v = syllables.join("");
  return v.replace(MARK, "") === word.replace(MARK, "") ? v : null;
}

/** The line with each word replaced by its vowelled form where there is one. */
export const diacriticVariant = (
  words: readonly string[],
  marks: readonly (string | null)[],
): string => words.map((w, i) => marks[i] ?? w).join(" ");

/** The verdict: the level and the set of metres matched, sorted. */
export function verdictOf(r: LineResult): string {
  const ids = [...new Set(r.matches.map((m) => m.metreId))].sort();
  return `${r.level}|${ids.join(",")}`;
}

/**
 * The marks of each word's chosen reading in the match for `metreId`, by the
 * match's path (R-MTR-070's reading index); null where the match
 * has no path or the words do not line up.
 */
function chosenMarks(
  r: LineResult,
  metreId: string,
  words: readonly string[],
): (string | null)[] | null {
  const m = r.matches.find((x) => x.metreId === metreId);
  const path = m?.path;
  if (path === undefined || path === null) return null;
  if (r.words.length !== words.length || path.length !== words.length) return null;
  return r.words.map((w, i) => {
    const k = path[i];
    if (k === undefined || k < 0) return null;
    return vowelled(words[i] ?? "", w.readings[k]?.syllables);
  });
}

/** A line of the corpus: its ID, its metre, and its words as written. */
export interface MetamorphicSource {
  readonly id: string;
  readonly metre: string;
  readonly words: readonly string[];
}

export type MetamorphicCheck = "whitespace" | "zwnj" | "diacritic";

export interface MetamorphicFailure {
  readonly id: string;
  readonly check: MetamorphicCheck;
  /** The variant as scanned. */
  readonly text: string;
  readonly expected: string;
  readonly got: string;
}

export interface Metamorphic {
  readonly profile: Profile;
  /** Lines given. */
  readonly lines: number;
  /** Lines the engine places in their metre to begin with; only these are checked. */
  readonly inMetre: number;
  /** Lines with a diacritic variant that differs from the line. */
  readonly diacritic: number;
  /** Words of the in-metre lines, and those the diacritic variants change. */
  readonly words: number;
  readonly markedWords: number;
  readonly failures: readonly MetamorphicFailure[];
}

/** How each check changes a line. */
export interface Variants {
  readonly whitespace: (words: readonly string[]) => string;
  readonly zwnj: (words: readonly string[]) => string;
  readonly diacritic: (words: readonly string[], marks: readonly (string | null)[]) => string;
}

export const STANDARD_VARIANTS: Variants = {
  whitespace: whitespaceVariant,
  zwnj: zwnjVariant,
  diacritic: diacriticVariant,
};

/**
 * Runs the checks on the in-metre lines of `sources` in `profile`. The lines
 * are taken without ZWNJ first, so the variants add it where it is not. A
 * line that is not in its metre to begin with is left out: there is no
 * verdict to keep. The diacritic check needs the matcher's path; without one
 * it is not made for that line.
 */
export function checkMetamorphic(
  engine: Engine,
  sources: readonly MetamorphicSource[],
  profile: Profile,
  variants: Variants = STANDARD_VARIANTS,
): Metamorphic {
  let inMetre = 0;
  let diacritic = 0;
  let words = 0;
  let markedWords = 0;
  const failures: MetamorphicFailure[] = [];
  const scan = (text: string): LineResult => engine.scanLine(text, { profile });
  for (const src of sources) {
    const s = { ...src, words: unjoined(src.words) };
    const base = scan(s.words.join(" "));
    if (!base.matches.some((m) => m.metreId === s.metre)) continue;
    inMetre++;
    words += s.words.length;
    const verdict = verdictOf(base);
    const same: [MetamorphicCheck, string][] = [
      ["whitespace", variants.whitespace(s.words)],
      ["zwnj", variants.zwnj(s.words)],
    ];
    for (const [check, text] of same) {
      const got = verdictOf(scan(text));
      if (got !== verdict) failures.push({ id: s.id, check, text, expected: verdict, got });
    }
    const marks = chosenMarks(base, s.metre, s.words);
    if (marks === null) continue;
    const text = variants.diacritic(s.words, marks);
    if (text === s.words.join(" ")) continue;
    diacritic++;
    markedWords += marks.filter((m, i) => m !== null && m !== s.words[i]).length;
    const r = scan(text);
    if (!r.matches.some((m) => m.metreId === s.metre))
      failures.push({
        id: s.id,
        check: "diacritic",
        text,
        expected: `metre ${s.metre}`,
        got: verdictOf(r),
      });
  }
  return {
    profile,
    lines: sources.length,
    inMetre,
    diacritic,
    words,
    markedWords,
    failures,
  };
}

/** Each failure on a line of its own: profile, check and line ID. Any failure fails the check. */
export const failureLines = (m: Metamorphic): string[] =>
  m.failures.map((f) => `${m.profile} ${f.check} ${f.id}: ${f.expected}, got ${f.got}`);

/**
 * The report's section (docs/evidence/generated-corpora.md): per profile, the
 * lines checked and how many kept their verdict in each check.
 */
export function metamorphicReport(runs: readonly Metamorphic[]): string[] {
  const rows = runs.map((m) => {
    const kept = (c: MetamorphicCheck, of: number): string => {
      const n = of - m.failures.filter((f) => f.check === c).length;
      return `${n} of ${of} (${of === 0 ? "–" : `${((100 * n) / of).toFixed(1)}%`})`;
    };
    return `| ${m.profile} | ${m.inMetre} of ${m.lines} | ${kept("whitespace", m.inMetre)} | ${kept("zwnj", m.inMetre)} | ${kept("diacritic", m.diacritic)} | ${m.markedWords} of ${m.words} |`;
  });
  return [
    "## Metamorphic checks (BM-ACC-08)",
    "",
    "Lines the engine places in their metre are changed in ways that should not change the verdict: extra and doubled spaces, a ZWNJ at the end of each word, or the diacritics of the reading the engine chose. With spaces and ZWNJ the line keeps its level and its set of metres; with diacritics it keeps the intended metre among the matches. The lines are the tiled lines above and the development lines of Ghalib, with Pritchett's metre.",
    "",
    "| Profile | Lines in their metre | Whitespace kept | ZWNJ kept | Metre kept with diacritics | Words given diacritics |",
    "|---|--:|--:|--:|--:|--:|",
    ...rows,
    "",
    "A line that is not in its metre to begin with is left out, since it has no verdict to keep. A word gets no diacritics when its reading has none that spell the word's own letters, or when it is in izafat; a line where no word gets any has no diacritic variant.",
    "",
    "The diacritics column shows that correct marks do no harm. It does not show that marks choose a reading: the engine does not use them for that yet (R-LEX-010, #110), so marks that contradict the reading would pass too.",
    "",
  ];
}
