// SPDX-License-Identifier: GPL-2.0-only
// The missing-zer hint (R-ISL-050) measured on Ghalib's development ghazals
// with their typed izafat marks taken off, as most typed and web text has
// them, and on lines that lack no mark but have a broken word.

import type { Engine } from "@zihaf/engine";
import { mulberry32 } from "../corpus/broken.ts";
import { seedOf } from "../eval/stats.ts";
import type { LineInPoem } from "./islah.ts";

/** The word without its izafat mark, or null if it has none. */
export function unmark(word: string): string | null {
  if (/[^\s][ِٔ]$/u.test(word)) return word.slice(0, -1);
  if (word.length > 1 && word.endsWith("ۂ")) return `${word.slice(0, -1)}ہ`;
  if (word.length > 1 && word.endsWith("ئ")) return `${word.slice(0, -1)}ی`;
  return null;
}

/** A line with the izafat marks of all words but the last taken off, and which words had one. */
export function unmarkLine(text: string): { readonly text: string; readonly words: number[] } {
  const ws = text.split(" ");
  const words: number[] = [];
  const out = ws.map((w, i) => {
    const bare = i < ws.length - 1 ? unmark(w) : null;
    if (bare === null) return w;
    words.push(i);
    return bare;
  });
  return { text: out.join(" "), words };
}

export interface LabelledPoem {
  readonly lines: readonly string[];
  /** The family of its labelled metre (ADR-033). */
  readonly family: string;
}

export interface ZerScore {
  /** Lines that fit as typed, lack a mark once it is off, and are then off their poem's metre. */
  readonly off: number;
  readonly hinted: number;
  /** Every word the hint names had a mark. */
  readonly right: number;
  readonly poems: number;
  /** Poems in their metre as typed and in none once the marks are off. */
  readonly lost: number;
  readonly lostRight: number;
  readonly lostWrong: number;
  /** Broken lines in their poem, as typed, that get a hint: a wrong one. */
  readonly broken: number;
  readonly brokenHinted: number;
  /** Groups of lines from different poems, marks off, that get no metre, and those given a hint. */
  readonly mixed: readonly {
    readonly size: number;
    readonly groups: number;
    readonly hinted: number;
  }[];
}

const MIXED_SIZES = [2, 4, 8, 14] as const;
const MIXED_GROUPS = 400;

export function scoreZer(
  engine: Engine,
  poems: readonly LabelledPoem[],
  broken: readonly LineInPoem[],
  seed: string,
): ZerScore {
  const s = { off: 0, hinted: 0, right: 0, lost: 0, lostRight: 0, lostWrong: 0, brokenHinted: 0 };
  const bare = poems.map((p) => p.lines.map(unmarkLine));
  poems.forEach((p, k) => {
    const marksOff = bare[k] ?? [];
    const typed = engine.scanPoem(p.lines, { profile: "improved" });
    if (typed.dominant?.family !== p.family) return;
    const r = engine.scanPoem(
      marksOff.map((l) => l.text),
      { profile: "improved" },
    );
    if (r.dominant === null && r.free === null) {
      s.lost++;
      if (r.missingZer?.family === p.family) s.lostRight++;
      else if (r.missingZer) s.lostWrong++;
    }
    if (r.dominant?.family !== p.family) return;
    for (const i of r.outliers) {
      const had = marksOff[i]?.words ?? [];
      if (had.length === 0 || typed.outliers.includes(i)) continue;
      s.off++;
      const hint = r.missingZer?.lines[i];
      if (!hint) continue;
      s.hinted++;
      if (hint.words.every((w) => had.includes(w.word))) s.right++;
    }
  });
  for (const { line, lines, at } of broken) {
    const r = engine.scanPoem(
      lines.map((l, i) => (i === at ? line.text : l)),
      { profile: "improved" },
    );
    if (r.missingZer?.lines[at]) s.brokenHinted++;
  }
  const rng = mulberry32(seedOf(`${seed}-zer`));
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rng() * xs.length)] as T;
  const mixed = MIXED_SIZES.map((size) => {
    let groups = 0;
    let hinted = 0;
    for (let g = 0; g < MIXED_GROUPS; g++) {
      const r = engine.scanPoem(
        Array.from({ length: size }, () => pick(pick(bare)).text),
        { profile: "improved" },
      );
      if (r.dominant !== null || r.free !== null) continue;
      groups++;
      if (r.missingZer) hinted++;
    }
    return { size, groups, hinted };
  });
  return { ...s, poems: poems.length, broken: broken.length, mixed };
}

/** The missing-zer section of docs/evidence/generated-corpora.md. */
export function zerReport(s: ZerScore): string[] {
  const of = (n: number, d: number): string =>
    d === 0 ? "–" : `${n} of ${d} (${((100 * n) / d).toFixed(1)}%)`;
  return [
    "## The missing-zer hint (R-ISL-050)",
    "",
    `Ghalib's ${s.poems} labelled development ghazals with every typed izafat mark taken off, as most typed and web text is written. A hint is *right* when every word it names had a mark.`,
    "",
    "| Case | Hint given | Right |",
    "|---|--:|--:|",
    `| A line off its poem's metre once its marks are off | ${of(s.hinted, s.off)} | ${of(s.right, s.hinted)} |`,
    `| A whole ghazal left with no metre once its marks are off | ${of(s.lostRight + s.lostWrong, s.lost)} | ${of(s.lostRight, s.lostRight + s.lostWrong)} |`,
    `| A line with a broken word, marks as typed, in its poem | ${of(s.brokenHinted, s.broken)} | 0 |`,
    "",
    "In the last row nothing is missing, so every hint is wrong: it would send the writer to a zer and not to the broken word. The broken lines are those of the islah section. Lines of different ghazals put together, marks off, have no metre to find; a hint is given for " +
      `${s.mixed.map((m) => `${of(m.hinted, m.groups)} of groups of ${m.size}`).join(", ")}. Some of those groups do share a metre by chance.`,
    "",
  ];
}
