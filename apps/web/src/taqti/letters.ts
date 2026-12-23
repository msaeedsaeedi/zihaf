// SPDX-License-Identifier: GPL-2.0-only
// The letters in the grid's cells (R-MTR-070, R-WGT-090, #140). A word that
// keeps its reading shows the reading's syllables. Where two words join, the
// cross-word rule says which letter moves: دلِ is دِ, لِ; سنگ و is سَن, گو;
// and in an alif-wasl the last consonant opens the next word. Only the rule's
// own weights decide; a shape no rule gives shows no letters.

import type { LineResult, MetreMatchResult } from "@zihaf/engine";

export interface CellLetters {
  /** Null where the result does not settle them. */
  readonly letters: string | null;
  /** A cross-word rule changed this syllable: two words meet in it. */
  readonly joined: boolean;
  /** Shared out by rule (R-WGT-091), not the lexicon's split. */
  readonly byRule: boolean;
}

/** A letter with its marks; ھ and ں belong to the letter before them (R-WGT-050, R-WGT-060). */
const CLUSTER = /[^\p{M}ھں][\p{M}ھں]*/gu;
const clusters = (s: string): string[] => s.replaceAll("‌", "").match(CLUSTER) ?? [];
const unmarked = (s: string): string => s.replace(/\p{M}/gu, "");

type Part = string | null;

/** A syllable without its last letter, which another syllable takes. */
const without = (part: Part | undefined): Part => {
  const ls = clusters(part ?? "");
  return ls.length > 1 ? ls.slice(0, -1).join("") : null;
};

interface Word {
  readonly surface: string;
  /** The reading's weights and its syllables, before any cross-word rule. */
  readonly weights: string;
  readonly parts: readonly Part[];
  /** The weights it gives in the match. */
  readonly got: string;
}

/**
 * The word's last syllables after izafat or ataf (R-CRW-010, R-CRW-011,
 * R-CRW-012, R-CRW-020): its last letter opens the added vowel's syllable, `end`. A
 * final short becomes that syllable (نگاہِ: نِ, گا, ہِ); a final long gives
 * up its last letter (دلِ: دِ, لِ), or stays whole when the rule adds a
 * syllable after it, `after`.
 */
function addVowel(w: Word, end: Part, after: Part): readonly Part[] | null {
  const n = w.weights.length;
  const head = w.parts.slice(0, -1);
  const last = w.parts.at(-1);
  if (w.got.length === n && w.weights.endsWith("-")) return [...head, end];
  if (w.got.length !== n + 1) return null;
  if (w.got[n - 1] === "-" || w.got === "xx") return [...head, without(last), end];
  return [...w.parts, after];
}

/** R-CRW-030: the last consonant leaves the word. */
function giveLast(w: Word): readonly Part[] {
  const head = w.parts.slice(0, -1);
  return w.weights.endsWith("-") ? head : [...head, without(w.parts.at(-1))];
}

/** R-CRW-040 on the word before the article: the article's consonant closes it (دارُ السلام: دا, رُس). */
function closeWith(w: Word, typed: string, article: Part): readonly Part[] | null {
  if (article === null) return null;
  const head = w.parts.slice(0, -1);
  const last = w.parts.at(-1) ?? null;
  if (w.got.length === w.weights.length)
    return [
      ...head,
      w.weights.endsWith("-") ? `${typed}${article}` : last === null ? null : `${last}${article}`,
    ];
  return w.got.endsWith("-=") ? [...head, without(last), `${typed}${article}`] : null;
}

/** R-CRW-030 on the word after: its alif gives way to the consonant (دل اب: لَب). */
function openWith(part: Part, consonant: string): Part {
  if (part === null) return null;
  if (part.startsWith("آ")) return `${consonant}ا${part.slice(1)}`;
  return part.startsWith("ا") ? `${consonant}${part.slice(1)}` : null;
}

/** For each word of the line, one entry per weight it gives in the match. */
export function lineLetters(
  line: LineResult,
  match: Pick<MetreMatchResult, "path" | "weights" | "spans"> &
    Partial<Pick<MetreMatchResult, "impliedIzafat">>,
): CellLetters[][] {
  const spans = match.spans ?? [];
  const readingOf = (i: number) => line.words[i]?.readings[match.path?.[i] ?? -1];
  const rulesOf = (i: number): readonly string[] => spans[i]?.rules ?? [];
  const isArticle = (i: number): boolean =>
    rulesOf(i).includes("R-CRW-040") && (line.words[i]?.surface.startsWith("ال") ?? false);
  // An izafat the reading supplies shows as it would be written (R-CRW-012).
  const spelt = new Map(match.impliedIzafat?.words.map((w) => [w.word, w.spelling]));
  return line.words.map((word, i) => {
    const surface = spelt.get(i) ?? word.surface;
    const got = match.weights?.slice(spans[i]?.start, spans[i]?.end) ?? "";
    const reading = readingOf(i);
    const rules = rulesOf(i);
    const crossed = rules.some((r) => r.startsWith("R-CRW-"));
    const letters = clusters(surface);
    const typed = letters.at(-1) ?? "";
    const opened = rulesOf(i - 1).includes("R-CRW-030");
    // The article's first syllable went to the word before it.
    const article = isArticle(i) && rulesOf(i - 1).includes("R-CRW-040");
    const joins = /^R-CRW-0(?:10|11|12|20|30)$/;
    const beforeArticle = isArticle(i + 1) && rules.includes("R-CRW-040");
    const ends = rules.some((r) => joins.test(r)) || beforeArticle;
    const own = (reading?.weights.length ?? 0) - (article ? 1 : 0);
    const flags = Array.from(
      got,
      (_, k) => (ends && k >= own - 1) || ((opened || article) && k === 0),
    );
    const none = (): CellLetters[] =>
      flags.map((joined) => ({ letters: null, joined: joined || crossed, byRule: false }));
    // The parity profile's readings are taken after the cross-word rules, so
    // the word's own weights are not known.
    if (!reading || reading.rules.some((r) => r.startsWith("R-CRW-"))) return none();
    // A word of one syllable is that syllable, with or without a split in
    // the lexicon (ہے, کہ: exceptions).
    const bare = ends ? [...letters.slice(0, -1), typed.replace(/\p{M}+$/u, "")].join("") : "";
    const whole: readonly Part[] =
      reading.syllables ??
      (reading.weights.length === 1
        ? [ends ? bare : surface]
        : (reading.ruleSyllables ?? Array.from(reading.weights, () => null)));
    const byRule = Boolean(reading.ruleSyllables);
    const w: Word = {
      surface,
      weights: article ? reading.weights.slice(1) : reading.weights,
      parts: article ? whole.slice(1) : whole,
      got,
    };
    let parts: readonly Part[] | null = w.parts;
    const nasal = typed.includes("ں");
    if (rules.some((r) => /^R-CRW-01[012]$/.test(r))) {
      // After ا or و the vowel is written with a hamza; ی carries it itself.
      const after = /^[یئ]/u.test(typed) ? typed : "ئِ";
      parts = addVowel(w, nasal ? null : typed, after);
    } else if (rules.includes("R-CRW-020"))
      // A final ے is written ی before the و (مے و: مَ, یو).
      parts = addVowel(w, nasal ? null : `${unmarked(typed).replace("ے", "ی")}و`, null);
    else if (rules.includes("R-CRW-030")) parts = giveLast(w);
    else if (beforeArticle) {
      // Only the lexicon's split: it has the sound that closes the word before
      // (السلام: اَس), and a rule-made one only the written ل (R-WGT-091).
      const first = clusters(readingOf(i + 1)?.syllables?.[0] ?? "").at(-1);
      parts = closeWith(w, typed, first === undefined ? null : unmarked(first));
    }
    if (parts !== null && opened) {
      const from = clusters(line.words[i - 1]?.surface ?? "").at(-1) ?? "";
      const first = parts[0] ?? null;
      parts = [from === "" ? null : openWith(first, unmarked(from)), ...parts.slice(1)];
    }
    if (parts?.length !== got.length) return none();
    return parts.map((p, k) => ({
      letters: p === null || p === "" ? null : p,
      joined: flags[k] ?? false,
      byRule: byRule && p !== null && p !== "",
    }));
  });
}
