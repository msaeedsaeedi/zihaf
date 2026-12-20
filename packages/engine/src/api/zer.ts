// SPDX-License-Identifier: GPL-2.0-only
// R-ISL-050: lines that would be in the poem's metre if an izafat mark the
// text leaves out were typed. A hint only: no reading, match, level or metre
// depends on it. Reading izafat without a mark is R-CRW-012 (#97).

import { IMPLIED_RULE, type ImprovedEdge } from "../lattice/improved.ts";
import type { Lexicon } from "../lexicon/read.ts";
import { dominantMetre } from "./poem.ts";
import type { LineResult, MissingZer, MissingZerLine, PoemResult, WordAnalysis } from "./result.ts";

/** Most marks a line may lack. A third adds no poem and lets more broken lines in. */
export const MAX_MISSING = 2;

const ZER = "\u0650";
/** ہ with its hamza: the one character keyboards type. */
const HEH_HAMZA = "\u06C2";

/**
 * Origins whose words take izafat or follow one: Persian and Arabic (handbook
 * §3.2), and those that reached Urdu through them. A word of an origin the
 * lexicon does not know may be one; a word it does not have may not.
 */
const ORIGINS: ReadonlySet<string> = new Set([
  "persian",
  "arabic",
  "turkish",
  "greek",
  "hebrew",
  "pahlavi",
  "avestan",
]);

function joinsIzafat(lex: Lexicon, key: string): boolean {
  const of = new Set(lex.readings(key).flatMap((r) => r.languages));
  return [...of].some((l) => ORIGINS.has(l)) || (of.size === 1 && of.has("unknown"));
}

/**
 * The word as typed, less a ZWNJ or other invisible character at its end: it
 * joins nothing there (R-TOK-010, R-NRM-031).
 */
const unjoined = (w: WordAnalysis): string => w.surface.replace(/\p{Cf}+$/u, "");

/**
 * The words of a line that may lack the mark: no mark is typed on the last
 * letter, the letter takes one (after ا, و and ے izafat is a letter of its
 * own, and ں would be a ن), and this word and the next both take izafat with
 * nothing but space between them. The و that joins two words is neither:
 * شوق و ذوق has no izafat.
 */
export function mayLackZer(lex: Lexicon, line: Pick<LineResult, "input" | "words">): boolean[] {
  const { input, words } = line;
  const takes = words.map((w) => w.key !== "و" && joinsIzafat(lex, w.key));
  return words.map((w, i) => {
    const next = words[i + 1];
    return (
      next !== undefined &&
      /[^\P{L}اآوےںؤئۂۓ]$/u.test(unjoined(w)) &&
      takes[i] === true &&
      takes[i + 1] === true &&
      // \p{Cf}: direction marks and the like, which no reader sees.
      /^[\s\p{Cf}]*$/u.test(input.slice(w.span.end, next.span.start))
    );
  });
}

/**
 * The word with its mark: a hamza on a silent ہ (قطرۂ), else a zer (راہِ).
 * A silent ہ ends the reading flexible; after ا and in a two-letter word it is
 * sounded. Judged on the key, so an Arabic keyboard's ه is a ہ (R-NRM-013)
 * and marks are not letters.
 */
export function marked(surface: string, key: string, code: string): string {
  const silent = /[^ا]ہ$/u.test(key) && key.length > 2 && code.endsWith("x");
  return silent ? `${surface.slice(0, -1)}${HEH_HAMZA}` : `${surface}${ZER}`;
}

/** A way to read a line, some of its words in izafat without a mark. */
export interface ImpliedMatch {
  readonly metreId: string;
  readonly family: string;
  readonly cost: number;
  readonly missing: readonly { readonly word: number; readonly spelling: string }[];
}

/** The words a path reads in izafat without a mark, as they should be written. */
export function missingOn(
  words: readonly WordAnalysis[],
  scanned: readonly number[],
  lattice: readonly (readonly ImprovedEdge[])[],
  path: readonly number[],
): ImpliedMatch["missing"] {
  return path.flatMap((e, i) => {
    const edge = lattice[i]?.[e];
    const word = scanned[i] ?? -1;
    const w = words[word];
    if (!w || !edge?.rules.includes(IMPLIED_RULE)) return [];
    return [
      { word, spelling: marked(unjoined(w), w.key, w.readings[edge.reading]?.weights ?? "") },
    ];
  });
}

const lineOf = (
  poem: PoemResult,
  i: number,
  m: ImpliedMatch | undefined,
): MissingZerLine | null => {
  const line = poem.lines[i];
  if (!line || !m || m.missing.length === 0) return null;
  let text = line.input;
  // From the end, so the spans before stay good.
  for (const { word, spelling } of [...m.missing].reverse()) {
    const { start, end } = line.words[word]?.span ?? { start: 0, end: 0 };
    text = text.slice(0, start) + spelling + text.slice(end);
  }
  return { words: [...m.missing], text };
};

/**
 * The hint for a poem. `read` gives a line's matches with marks implied, at
 * most MAX_MISSING, cheapest first, in the pinned metre alone if there is a
 * pin. With a metre, each line off it is tried. Without one, the poem's metre is chosen from those matches as
 * R-POEM-010 does, and must be clear.
 */
export function missingZer(
  poem: PoemResult,
  read: (line: number) => readonly ImpliedMatch[],
  order: ReadonlyMap<string, number>,
): MissingZer | null {
  let aim: Pick<MissingZer, "metreId" | "family"> | null = poem.dominant;
  let at: readonly number[] = poem.outliers;
  const kept = new Map<number, readonly ImpliedMatch[]>();
  if (!aim) {
    const found = dominantMetre(
      poem.lines.map((l, i) => {
        const matches = l.level === "notChecked" ? [] : read(i);
        kept.set(i, matches);
        return { level: l.level, matches };
      }),
      order,
    );
    if (found?.margin !== "clear") return null;
    aim = found;
    at = poem.lines.flatMap((l, i) =>
      l.matches.some((m) => m.family === found.family) ? [] : [i],
    );
  }
  const { family, metreId } = aim;
  const lines = poem.lines.map((_, i) =>
    at.includes(i)
      ? lineOf(
          poem,
          i,
          (kept.get(i) ?? read(i)).find((m) => m.family === family),
        )
      : null,
  );
  return lines.some((l) => l !== null) ? { metreId, family, lines } : null;
}
