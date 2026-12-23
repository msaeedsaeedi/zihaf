// SPDX-License-Identifier: GPL-2.0-only
// Words outside the lexicon that can be cut into two words of it (R-LEX-030):
// two words typed as one, where the cut is right, and a slip in one word,
// where it is not. Whether the line still gets its metre.

import type { Engine } from "@zihaf/engine";
import { mulberry32 } from "../corpus/broken.ts";
import { seedOf } from "../eval/stats.ts";
import { DOTS, SOUNDS } from "./close-words.ts";

export interface SplitScore {
  readonly lines: number;
  /** The true metre's family is among the matches, and is the first. */
  readonly fits: number;
  readonly first: number;
}
export interface SplitScores {
  readonly joined: SplitScore;
  readonly dots: SplitScore;
  readonly sounds: SplitScore;
}

const LETTERS = /^[\u0621-\u06D2]+$/u;

export function scoreSplits(
  engine: Engine,
  has: (key: string) => boolean,
  lines: readonly { readonly text: string; readonly family: string }[],
  seed: string,
): SplitScores {
  const rng = mulberry32(seedOf(`${seed}-splits`));
  const cuts = (w: string): boolean => {
    for (let i = 2; i <= w.length - 2; i++) if (has(w.slice(0, i)) && has(w.slice(i))) return true;
    return false;
  };
  const score = (make: (words: readonly string[]) => string[]): SplitScore => {
    const s = { lines: 0, fits: 0, first: 0 };
    for (const l of lines) {
      const made = make(l.text.split(" "));
      const text = made[Math.floor(rng() * made.length)];
      if (text === undefined) continue;
      s.lines++;
      const { matches } = engine.scanLine(text, { profile: "improved" });
      if (matches.some((m) => m.family === l.family)) s.fits++;
      if (matches[0]?.family === l.family) s.first++;
    }
    return s;
  };
  const slips =
    (sets: readonly string[]) =>
    (words: readonly string[]): string[] =>
      words.flatMap((w, i) => {
        if (w.length < 4 || !LETTERS.test(w) || !has(w)) return [];
        return Array.from(w).flatMap((c, at) =>
          Array.from(sets.find((g) => g.includes(c)) ?? "").flatMap((d) => {
            const slip = w.slice(0, at) + d + w.slice(at + 1);
            return d === c || has(slip) || !cuts(slip) ? [] : [words.with(i, slip).join(" ")];
          }),
        );
      });
  return {
    joined: score((words) =>
      words.flatMap((a, i) => {
        const b = words[i + 1];
        if (b === undefined || a.length < 2 || b.length < 2 || !LETTERS.test(a + b)) return [];
        if (!has(a) || !has(b) || has(a + b)) return [];
        return [[...words.slice(0, i), a + b, ...words.slice(i + 2)].join(" ")];
      }),
    ),
    dots: score(slips(DOTS)),
    sounds: score(slips(SOUNDS)),
  };
}

/** The section of docs/evidence/generated-corpora.md. */
export function splitsReport(s: SplitScores): string[] {
  const row = (name: string, x: SplitScore): string => {
    const of = (n: number): string =>
      x.lines === 0 ? "–" : `${((100 * n) / x.lines).toFixed(1)}%`;
    return `| ${name} | ${x.lines} | ${of(x.fits)} | ${of(x.first)} |`;
  };
  return [
    "## Words that can be cut in two (R-LEX-030)",
    "",
    "Ghalib's labelled development lines, each changed in one place so that a word outside the lexicon can be cut into two words of it, and read with the guesser as on the site. *Right* is by the labelled metre's family.",
    "",
    "| Change | Lines | Right metre among the matches | Right metre first |",
    "|---|--:|--:|--:|",
    row("Two words typed as one", s.joined),
    row("A letter with the wrong dots", s.dots),
    row("A letter of the same sound", s.sounds),
    "",
  ];
}
