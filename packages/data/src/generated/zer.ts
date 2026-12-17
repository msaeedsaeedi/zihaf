// SPDX-License-Identifier: GPL-2.0-only
// The missing-zer hint (R-ISL-050) measured on Ghalib's development ghazals
// with their typed izafat marks taken off, as most typed and web text has
// them, and on lines that lack no mark but have a broken word.

import type { Engine, PoemResult } from "@zihaf/engine";
import { mulberry32 } from "../corpus/broken.ts";
import { seedOf } from "../eval/stats.ts";
import type { LineInPoem } from "./islah.ts";

/** The word without its izafat mark, or null if it has none; punctuation after it stays. */
export function unmark(word: string): string | null {
  const [, body = "", after = ""] = /^(.*?)([^\p{L}\p{M}]*)$/su.exec(word) ?? [];
  if (/.[\u0650\u0654]$/su.test(body)) return body.slice(0, -1) + after;
  if (body.length > 1 && body.endsWith("ۂ")) return `${body.slice(0, -1)}ہ${after}`;
  if (body.length > 1 && body.endsWith("ئ")) return `${body.slice(0, -1)}ی${after}`;
  return null;
}

/** A line with the izafat marks of all words but the last taken off, and where those words start in it. */
export function unmarkLine(text: string): { readonly text: string; readonly starts: number[] } {
  const parts = text.split(/(\s+)/u);
  const last = parts.findLastIndex((p) => /\p{L}/u.test(p));
  const starts: number[] = [];
  let out = "";
  parts.forEach((p, i) => {
    const bare = i < last ? unmark(p) : null;
    if (bare !== null) starts.push(out.length + p.search(/\p{L}/u));
    out += bare ?? p;
  });
  return { text: out, starts };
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
  /** Poems not in their labelled metre even as typed, and those in another once the marks are off: in neither count. */
  readonly notInMetre: number;
  readonly moved: number;
  /** Lines off as typed in the poems that keep their metre: not counted, as what they lack is not known. */
  readonly offAsTyped: number;
  readonly offAsTypedHinted: number;
  /** Poems in their metre as typed and in none once the marks are off. */
  readonly lost: number;
  readonly lostRight: number;
  readonly lostWrong: number;
  /** Lines hinted in the poems of lostRight, and those whose every word had a mark. */
  readonly lostLines: number;
  /** Lines of those poems in no match of the metre: each could have been hinted. */
  readonly lostLinesOff: number;
  readonly lostLinesRight: number;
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

/** Every word the hint on line `i` names starts where a word with a mark did. */
const allHadMarks = (r: PoemResult, i: number, starts: readonly number[]): boolean =>
  r.missingZer?.lines[i]?.words.every((w) =>
    starts.includes(r.lines[i]?.words[w.word]?.span.start ?? -1),
  ) ?? false;

export function scoreZer(
  engine: Engine,
  poems: readonly LabelledPoem[],
  broken: readonly LineInPoem[],
  seed: string,
): ZerScore {
  const s = {
    off: 0,
    hinted: 0,
    right: 0,
    lost: 0,
    lostRight: 0,
    lostWrong: 0,
    lostLines: 0,
    lostLinesOff: 0,
    notInMetre: 0,
    moved: 0,
    offAsTyped: 0,
    offAsTypedHinted: 0,
    lostLinesRight: 0,
    brokenHinted: 0,
  };
  const bare = poems.map((p) => p.lines.map(unmarkLine));
  poems.forEach((p, k) => {
    const marksOff = bare[k] ?? [];
    const typed = engine.scanPoem(p.lines, { profile: "improved" });
    if (typed.dominant?.family !== p.family) {
      s.notInMetre++;
      return;
    }
    const r = engine.scanPoem(
      marksOff.map((l) => l.text),
      { profile: "improved" },
    );
    if (r.dominant === null && r.free === null) {
      s.lost++;
      if (r.missingZer?.family === p.family) {
        s.lostRight++;
        r.missingZer.lines.forEach((hint, i) => {
          const l = r.lines[i];
          if (l?.level !== "notChecked" && !l?.matches.some((m) => m.family === p.family))
            s.lostLinesOff++;
          if (!hint) return;
          s.lostLines++;
          if (allHadMarks(r, i, marksOff[i]?.starts ?? [])) s.lostLinesRight++;
        });
      } else if (r.missingZer) s.lostWrong++;
    }
    if (r.dominant?.family !== p.family) {
      if (r.dominant !== null || r.free !== null) s.moved++;
      return;
    }
    for (const i of r.outliers) {
      const had = marksOff[i]?.starts ?? [];
      if (had.length === 0 || typed.outliers.includes(i)) {
        s.offAsTyped++;
        if (r.missingZer?.lines[i]) s.offAsTypedHinted++;
        continue;
      }
      s.off++;
      const hint = r.missingZer?.lines[i];
      if (!hint) continue;
      s.hinted++;
      if (allHadMarks(r, i, had)) s.right++;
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
    `Ghalib's ${s.poems} labelled development ghazals with every typed izafat mark taken off, as most typed and web text is written. A hint on a line is *right* when every word it names had a mark; a poem's is right when it names the labelled metre's family.`,
    "",
    "| Case | Hint given | Right |",
    "|---|--:|--:|",
    `| A line off its poem's metre once its marks are off | ${of(s.hinted, s.off)} | ${of(s.right, s.hinted)} |`,
    `| A whole ghazal left with no metre once its marks are off: the metre | ${of(s.lostRight + s.lostWrong, s.lost)} | ${of(s.lostRight, s.lostRight + s.lostWrong)} |`,
    `| The lines hinted in those ghazals: the words | ${of(s.lostLines, s.lostLinesOff)} | ${of(s.lostLinesRight, s.lostLines)} |`,
    `| A line with a broken word, marks as typed, in its poem | ${of(s.brokenHinted, s.broken)} | none |`,
    "",
    `Read as on the site, with the guesser for words the lexicon lacks. Left out: ${s.notInMetre} ghazals that are not in their labelled metre even as typed, ${s.moved} that fall into another metre or free verse once the marks are off, and ${s.offAsTyped} lines already off as typed, ${s.offAsTypedHinted} of which get a hint; what those lines lack is not known.`,
    "",
    "In the last row the marks are as typed and a word was changed, so every hint counts as wrong, by definition: it would send the writer to a zer and not to the broken word. The broken lines are those of the islah section. Lines of different ghazals put together, marks off, have no metre to find; a hint is given for " +
      `${s.mixed.map((m) => `${of(m.hinted, m.groups)} of groups of ${m.size}`).join(", ")}. Some of those groups do share a metre by chance.`,
    "",
  ];
}
