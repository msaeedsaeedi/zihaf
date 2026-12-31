// SPDX-License-Identifier: GPL-2.0-only
// Islah measured on lines broken on purpose (BM-ACC-05; FR-ISL-01, FR-ISL-04):
// the generated corruptions, and development Ghalib lines with one word
// broken the same way, whose metre is the poem's label (ADR-033). Also how
// often the broken word can be told at all: a line out of metre by one
// syllable can often be mended in more than one word.

import type { Candidate, Engine } from "@zihaf/engine";
import type { Metre } from "../catalogue/model.ts";
import { mulberry32 } from "../corpus/broken.ts";
import { seedOf } from "../eval/stats.ts";
import { acceptedForms, corruptLine, fitsForm, formsOf, type Op, type Word } from "./index.ts";

/** A line broken on purpose, and the truth about it. */
export interface BrokenLine {
  readonly id: string;
  readonly text: string;
  readonly metre: string;
  readonly op: Op;
  /** As Corrupted.word: for a drop, the word after the gap. */
  readonly word: number;
}

/** Whether naming `word` is right: for a drop, either neighbour of the gap counts (eval protocol §4). */
export const isBroken = (l: Pick<BrokenLine, "op" | "word">, word: number): boolean =>
  word === l.word || (l.op === "drop" && word === l.word - 1);

/** Every word a candidate names: its first fix and the ties (R-ISL-030). */
export const namedWords = (c: Candidate): Set<number> =>
  new Set([...c.deviations, ...c.ties.flat()].map((p) => p.word));

export interface IslahScore {
  readonly lines: number;
  /** Against the true metre, as from a poem or a pin. */
  readonly first: number;
  readonly among: number;
  readonly named: number;
  readonly words: number;
  /** With no metre given: the true one first, in the first three, and the lines that fit no metre. */
  readonly metreFirst: number;
  readonly metreTop3: number;
  readonly noFit: number;
  readonly noFitTop3: number;
}

export function scoreIslah(engine: Engine, lines: readonly BrokenLine[]): IslahScore {
  const s = {
    lines: lines.length,
    first: 0,
    among: 0,
    named: 0,
    words: 0,
    metreFirst: 0,
    metreTop3: 0,
    noFit: 0,
    noFitTop3: 0,
  };
  for (const l of lines) {
    const pinned = engine.islah([l.text], 0, { profile: "improved", metre: l.metre });
    const c = pinned.candidates[0];
    s.words += pinned.line.words.length;
    if (c) {
      const named = namedWords(c);
      const first = c.deviations[0]?.word;
      s.named += named.size;
      if (first !== undefined && isBroken(l, first)) s.first++;
      if ([...named].some((w) => isBroken(l, w))) s.among++;
    }
    const free = engine.islah([l.text], 0, { profile: "improved" });
    const at = free.candidates.findIndex((x) => x.metreId === l.metre);
    const top3 = at >= 0 && at < 3;
    if (at === 0) s.metreFirst++;
    if (top3) s.metreTop3++;
    if (free.line.level === "noFit") {
      s.noFit++;
      if (top3) s.noFitTop3++;
    }
  }
  return s;
}

const inTop3 = (xs: readonly Candidate[], metre: string): boolean =>
  xs.slice(0, 3).some((c) => c.metreId === metre);

/** A broken line in its place among its poem's other lines, as written. */
export interface LineInPoem {
  readonly line: BrokenLine;
  readonly lines: readonly string[];
  readonly at: number;
}

export interface PoemScore {
  readonly lines: number;
  /** The poem settles no metre, or only closely, so the result is hedged (R-ISL-020). */
  readonly hedged: number;
  /** Held to a metre of the true one's family. */
  readonly right: number;
  /** FR-ISL-01: the true metre itself in the first three, over all the lines. */
  readonly top3: number;
  /** On the lines held to a metre: the broken word first, and among those named. */
  readonly first: number;
  readonly among: number;
  readonly named: number;
}

/** Islah with the poem as context and no metre given (FR-ISL-04; R-ISL-020). */
export function scoreInPoem(
  engine: Engine,
  xs: readonly LineInPoem[],
  metres: readonly Metre[],
): PoemScore {
  const family = new Map(metres.map((m) => [m.id, m.family]));
  const s = { lines: xs.length, hedged: 0, right: 0, top3: 0, first: 0, among: 0, named: 0 };
  for (const { line, lines, at } of xs) {
    const put = lines.map((l, i) => (i === at ? line.text : l));
    const r = engine.islah(put, at, { profile: "improved" });
    if (inTop3(r.candidates, line.metre)) s.top3++;
    if (r.poemMetre === null) {
      s.hedged++;
      continue;
    }
    if (family.get(r.poemMetre) === family.get(line.metre)) s.right++;
    const c = r.candidates[0];
    if (!c) continue;
    const named = namedWords(c);
    const first = c.deviations[0]?.word;
    s.named += named.size;
    if (first !== undefined && isBroken(line, first)) s.first++;
    if ([...named].some((w) => isBroken(line, w))) s.among++;
  }
  return s;
}

export interface SherScore {
  readonly lines: number;
  /** The first metre listed is of the true one's family: with the other misra, and alone. */
  readonly right: number;
  readonly alone: number;
  /** The true metre itself is in the first three, with the other misra. */
  readonly top3: number;
  /** The broken word is among those the first metre's fixes name: likewise. */
  readonly among: number;
  readonly amongAlone: number;
}

/**
 * Islah of a sher with one misra broken and no metre given (R-ISL-020): each
 * broken line with the misra it is written beside, against the line alone.
 */
export function scoreInSher(
  engine: Engine,
  xs: readonly LineInPoem[],
  metres: readonly Metre[],
): SherScore {
  const family = new Map(metres.map((m) => [m.id, m.family]));
  const s = { lines: 0, right: 0, alone: 0, top3: 0, among: 0, amongAlone: 0 };
  for (const { line, lines, at } of xs) {
    const misra = at % 2;
    const other = lines[misra === 0 ? at + 1 : at - 1];
    if (other === undefined) continue;
    s.lines++;
    const sher = misra === 0 ? [line.text, other] : [other, line.text];
    const told = (c: Candidate | undefined): readonly [number, number] => [
      c && family.get(c.metreId) === family.get(line.metre) ? 1 : 0,
      c && [...namedWords(c)].some((w) => isBroken(line, w)) ? 1 : 0,
    ];
    const beside = engine.islah(sher, misra, { profile: "improved" }).candidates;
    if (inTop3(beside, line.metre)) s.top3++;
    const both = told(beside[0]);
    const one = told(engine.islah([line.text], 0, { profile: "improved" }).candidates[0]);
    s.right += both[0];
    s.among += both[1];
    s.alone += one[0];
    s.amongAlone += one[1];
  }
  return s;
}

/**
 * Development lines that fit their poem's metre, each broken in one word with
 * a word of `vocab`, so that the engine finds no reading of it in that metre.
 * A line that cannot be broken in a few tries is left out.
 */
export function breakVerse(
  engine: Engine,
  lines: readonly { readonly id: string; readonly text: string; readonly metre: string }[],
  metres: readonly Metre[],
  vocab: readonly Word[],
  seed: string,
): BrokenLine[] {
  const rng = mulberry32(seedOf(`${seed}-verse`));
  const byId = new Map(metres.map((m) => [m.id, m]));
  const out: BrokenLine[] = [];
  for (const l of lines) {
    const m = byId.get(l.metre);
    const r = engine.scanLine(l.text, { profile: "improved", metre: l.metre });
    // A pin takes the metre's other forms too (R-RNK-060); the label is one of them.
    const match = r.matches.find((x) => x.metreId === l.metre);
    if (!m || !match?.weights || !match.spans) continue;
    const { weights, spans } = match;
    const words = r.words.map((w, i): Word => ({
      text: w.surface,
      weights: weights.slice(spans[i]?.start, spans[i]?.end),
    }));
    const forms = acceptedForms(m, "improved");
    for (let t = 0; t < 5; t++) {
      const c = corruptLine(words, forms, vocab, rng);
      if (c === null) break;
      const text = c.words.map((w) => w.text).join(" ");
      // Its words have other readings, so the engine has the last say.
      if (engine.scanLine(text, { profile: "improved", metre: l.metre }).level !== "noFit")
        continue;
      out.push({ id: `${l.id}:${c.op}`, text, metre: l.metre, op: c.op, word: c.word });
      break;
    }
  }
  return out;
}

export interface Bound {
  readonly lines: number;
  /** Expected share right for a judge who knows how the lines were broken. */
  readonly best: number;
  /** Share of lines that only one word can explain. */
  readonly single: number;
}

/**
 * The most any method can score on *word named first* over generated
 * corruptions: for each line, every way corruptLine could have made it
 * (an added word, a replaced one, a dropped one), weighed by how likely the
 * vocabulary makes it, and the word that is right most often. Every word of
 * the broken line was drawn from the vocabulary, tiled or put in, so those
 * draws weigh the same in each case and cancel; what is left is the place,
 * and for a word no longer there, its weights. That takes words as drawn
 * evenly, which tiling only nearly does, so the figure is close, not exact.
 */
export function wordBound(
  lines: readonly BrokenLine[],
  metres: readonly Metre[],
  vocab: readonly Word[],
): Bound {
  const byId = new Map(metres.map((m) => [m.id, m]));
  const weightOf = new Map(vocab.map((w) => [w.text, w.weights]));
  const share = new Map<string, number>();
  for (const w of vocab) share.set(w.weights, (share.get(w.weights) ?? 0) + 1 / vocab.length);
  let best = 0;
  let single = 0;
  for (const l of lines) {
    const m = byId.get(l.metre);
    const ws = l.text.split(" ").map((t) => weightOf.get(t));
    const segments = m && formsOf(m)[0]?.segments;
    if (!segments || ws.some((w) => w === undefined)) throw new Error(`bound: ${l.id}`);
    const words = ws as string[];
    const n = words.length;
    const causes: { op: Op; word: number; p: number }[] = [];
    const likely = (make: (w: string) => readonly string[], except?: string): number => {
      let p = 0;
      for (const [w, s] of share) if (w !== except && tiles(make(w), segments)) p += s;
      return p;
    };
    for (let k = 0; k <= n; k++) {
      const [before, after] = [words.slice(0, k), words.slice(k + 1)];
      causes.push({
        op: "drop",
        word: k,
        p: likely((w) => [...before, w, ...words.slice(k)]) / (n + 1),
      });
      if (k === n) break;
      if (tiles([...before, ...after], segments)) causes.push({ op: "add", word: k, p: 1 / n });
      const p = likely((w) => [...before, w, ...after], words[k]) / n;
      causes.push({ op: "replace", word: k, p });
    }
    const total = causes.reduce((s, c) => s + c.p, 0);
    if (total === 0) throw new Error(`bound: nothing explains ${l.id}`);
    const right = words.map((_, w) => causes.reduce((s, c) => s + (isBroken(c, w) ? c.p : 0), 0));
    best += Math.max(...right) / total;
    if (right.filter((p) => p > 0).length === 1) single++;
  }
  return { lines: lines.length, best: best / lines.length, single: single / lines.length };
}

const pct = (x: number): string => `${(100 * x).toFixed(1)}%`;

/** The islah section of docs/evidence/generated-corpora.md. */
export function islahReport(
  generated: IslahScore,
  verse: IslahScore,
  guessed: IslahScore,
  bound: Bound,
  poem: PoemScore,
  sher: SherScore,
): string[] {
  const row = (name: string, s: IslahScore): string => {
    const of = (n: number, d = s.lines): string => (d === 0 ? "–" : pct(n / d));
    return `| ${name} | ${s.lines} | ${of(s.first)} | ${of(s.among)} | ${(s.named / s.lines).toFixed(1)} of ${(s.words / s.lines).toFixed(1)} | ${of(s.metreFirst)} | ${of(s.metreTop3)} | ${of(s.noFitTop3, s.noFit)} (${s.noFit}) |`;
  };
  return [
    "## Islah (BM-ACC-05)",
    "",
    "The improved profile's islah (R-ISL-010, WP-ENG-08) on lines with one word broken. *Ghalib* is development lines that fit their poem's metre (Pritchett's, ADR-033), each broken the same way. The word columns are against the true metre's family, as when the user pins it (R-RNK-060), so a break that moves a line to another form of it is not seen; for a dropped word, either neighbour of the gap is right. *Word first* is the first word of the first fix; *word named* counts the words of every tied fix (R-ISL-030). The metre columns are with no metre given. The guesser weighs words the lexicon lacks (R-G2P-001), as on the site; the rest of this section is without it.",
    "",
    "| Lines | Count | Word first | Word named | Words named | Metre first | Metre in top 3 | Metre in top 3, lines that fit no metre |",
    "|---|--:|--:|--:|--:|--:|--:|--:|",
    row("Generated", generated),
    row("Ghalib", verse),
    row("Ghalib, with the guesser", guessed),
    "",
    `**In the poem.** The same ${poem.lines} Ghalib lines, each in its place in its ghazal with the other lines as written and no metre given (R-ISL-020). The poem's metre is clear and of the true family for ${pct(poem.right / poem.lines)} of them, clear and of another for ${poem.lines - poem.hedged - poem.right}, and not settled for ${poem.hedged}, where the result is hedged. The true metre is in the first three listed on ${pct(poem.top3 / poem.lines)} of all ${poem.lines} (FR-ISL-01 asks for 95%). Over all ${poem.lines}, a hedged line counting as a miss, the broken word is among the words named on ${pct(poem.among / poem.lines)} and first on ${pct(poem.first / poem.lines)}; ${(poem.named / (poem.lines - poem.hedged)).toFixed(1)} words are named on a line that is held to a metre. A line may be held to any metre of the family, so a break that moves it to another metre of the family is not seen.`,
    "",
    `**In a sher.** ${sher.lines} of the same lines, each with only the misra it is written beside and no metre given (R-ISL-020). The true metre is in the first three listed on ${pct(sher.top3 / sher.lines)} of them. The first metre listed is of the true family on ${pct(sher.right / sher.lines)}, and the words its fixes name include the broken one on ${pct(sher.among / sher.lines)}. Without the other misra the figures are ${pct(sher.alone / sher.lines)} and ${pct(sher.amongAlone / sher.lines)}.`,
    "",
    `**What can be known.** A line out of its metre can often be mended in more than one word, and then nothing in the weights says which was broken. Only one word can explain ${pct(bound.single)} of the generated lines. A judge who knew exactly how the lines were broken, and chose the likeliest word each time, would be right on about ${pct(bound.best)} of them (\`wordBound\`, \`packages/data/src/generated/islah.ts\`). So FR-ISL-04 asks that the broken word be among the words named on 90% of lines, and the number of words named is given beside it.`,
    "",
  ];
}

/** Whether `words` fill the segments in order, a word boundary at each caesura (R-MTR-010). */
function tiles(words: readonly string[], segments: readonly string[]): boolean {
  if (segments.length === 1) return fitsForm(words.join(""), segments[0] ?? "");
  // A metre with a caesura has no `L`, so each segment's length is fixed.
  let at = 0;
  for (const s of segments) {
    let half = "";
    while (half.length < s.length && at < words.length) half += words[at++] ?? "";
    if (!fitsForm(half, s)) return false;
  }
  return at === words.length;
}
