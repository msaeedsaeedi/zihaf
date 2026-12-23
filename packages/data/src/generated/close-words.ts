// SPDX-License-Identifier: GPL-2.0-only
// Slips of the pen planted in sound lines (BM-ACC-11, FR-ISL-07): one letter
// with the wrong dots, and whether islah gives the word that was there
// (R-ISL-040). Also how often it speaks on the lines as they are written,
// where the unknown word is sound and only the lexicon lacks it.

import type { Engine, WordAnalysis } from "@zihaf/engine";
import { mulberry32 } from "../corpus/broken.ts";
import { seedOf } from "../eval/stats.ts";

/** Dots only: the test's own list, not the rule's, which has more. */
const DOTS = ["بپتٹث", "جچحخ", "دڈذ", "رڑزژ", "سش", "صض", "طظ", "عغ", "کگ"];

export interface CloseWordScore {
  readonly planted: number;
  /** The slip made a word of the lexicon, or one a rule reads, which R-ISL-040 does not question. */
  readonly known: number;
  readonly unknown: number;
  /** Of `unknown`: the line still fits by a guess, the word that was there is given, and it alone is. */
  readonly stillFits: number;
  readonly right: number;
  readonly only: number;
  readonly sound: number;
  /** Of `sound`: with a word the lexicon lacks, and with close words given. */
  readonly soundUnknown: number;
  readonly soundTold: number;
}

const unknown = (w: WordAnalysis | undefined): boolean =>
  w !== undefined && w.key !== "" && w.readings.every((r) => r.source === "g2p");

/** Each line is held to its own metre, as from a poem or a pin. */
export function scoreCloseWords(
  engine: Engine,
  lines: readonly { readonly id: string; readonly text: string; readonly metre: string }[],
  seed: string,
): CloseWordScore {
  const rng = mulberry32(seedOf(`${seed}-slips`));
  const pick = <T>(xs: readonly T[]): T | undefined => xs[Math.floor(rng() * xs.length)];
  const s = {
    planted: 0,
    known: 0,
    unknown: 0,
    stillFits: 0,
    right: 0,
    only: 0,
    sound: 0,
    soundUnknown: 0,
    soundTold: 0,
  };
  for (const l of lines) {
    const held = { profile: "improved", metre: l.metre } as const;
    const line = engine.scanLine(l.text, held);
    if (line.level !== "fits") continue;
    s.sound++;
    if (line.words.some(unknown)) {
      s.soundUnknown++;
      if (engine.islah([l.text], 0, held).closeWords.length > 0) s.soundTold++;
    }
    // Words of the lexicon with three letters or more and no marks.
    const at = pick(
      line.words.flatMap((w, i) =>
        w.surface === w.key &&
        w.key.length > 2 &&
        w.readings.some((r) => r.entryIds.length > 0 && r.source !== "compound") &&
        Array.from(w.key).some((c) => DOTS.some((g) => g.includes(c)))
          ? [i]
          : [],
      ),
    );
    const word = at === undefined ? undefined : line.words[at];
    if (at === undefined || !word) continue;
    const letter = pick(
      Array.from(word.key).flatMap((c, i) => (DOTS.some((g) => g.includes(c)) ? [i] : [])),
    );
    const was = word.key[letter ?? 0] ?? "";
    const wrong = pick(
      Array.from(DOTS.find((g) => g.includes(was)) ?? "").filter((c) => c !== was),
    );
    if (letter === undefined || wrong === undefined) continue;
    const slip = word.key.slice(0, letter) + wrong + word.key.slice(letter + 1);
    const text = l.text.slice(0, word.span.start) + slip + l.text.slice(word.span.end);
    const r = engine.islah([text], 0, held);
    s.planted++;
    if (!unknown(r.line.words[at])) {
      s.known++;
      continue;
    }
    s.unknown++;
    if (r.line.matches.length > 0) s.stillFits++;
    if (!r.closeWords.some((x) => x.text === l.text)) continue;
    s.right++;
    if (r.closeWords.length === 1) s.only++;
  }
  return s;
}

/** The section of docs/evidence/generated-corpora.md. */
export function closeWordsReport(s: CloseWordScore): string[] {
  const of = (n: number, d: number): string =>
    `${n} of ${d}${d === 0 ? "" : ` (${((100 * n) / d).toFixed(1)}%)`}`;
  return [
    "## Words the lexicon lacks (R-ISL-040, BM-ACC-11)",
    "",
    "Islah gives, for a word the lexicon lacks, the words spelt alike with which the line fits. *Planted*: one letter of one word given the wrong dots, in each development Ghalib line that fits its poem's metre and is held to it, read with the guesser as on the site. *As written*: the same lines untouched, where the word is sound and only the lexicon lacks it.",
    "",
    "| Case | Lines |",
    "|---|--:|",
    `| Planted: the slip is a word of the lexicon or read by a rule, not questioned | ${of(s.known, s.planted)} |`,
    `| Planted, the slip is unknown: the line still fits by a guess | ${of(s.stillFits, s.unknown)} |`,
    `| Planted, the slip is unknown: the right word is given | ${of(s.right, s.unknown)} |`,
    `| Planted, the slip is unknown: it is the only word given | ${of(s.only, s.unknown)} |`,
    `| As written: a word the lexicon lacks | ${of(s.soundUnknown, s.sound)} |`,
    `| As written: a close word is given, though nothing is wrong | ${of(s.soundTold, s.sound)} |`,
    "",
    "So the note says only that the word is not in the lexicon, and never that it is a typo.",
    "",
  ];
}
