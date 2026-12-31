// SPDX-License-Identifier: GPL-2.0-only
// A word's guessed readings with their costs (R-G2P-001), and the rules that
// act on words weighed from their letters: typed shadda (R-WGT-070), the
// quiet و (R-WGT-080) and the other marks typed (R-LEX-010).

import type { Mark } from "../text/tokenise.ts";
import type { G2pModel, GuessedWeight, LetterRule } from "./model.ts";

/** Readings kept of a guessed word (§6 "Unknown words"). */
export const MAX_GUESSES = 5;
/** Most a guess's probability adds to its cost. */
export const MAX_GUESS_COST = 7;

export interface Guess {
  readonly weight: string;
  readonly cost: number;
  readonly rules: readonly string[];
}

/** 2^-0.5, 2^-1.5, …: the bounds where round(-log2 p) goes up by one. */
const BOUNDS = [
  0.7071067811865476, 0.3535533905932738, 0.1767766952966369, 0.08838834764831845,
  0.04419417382415922, 0.02209708691207961, 0.011048543456039806,
];

/** -log2 p, in bits as every learned cost is, to the nearest whole number; at most MAX_GUESS_COST. */
export function guessCost(p: number): number {
  const k = BOUNDS.findIndex((b) => p >= b);
  return k < 0 ? MAX_GUESS_COST : k;
}

/**
 * Where R-WGT-080 reads a و with no weight, as what the و and the letter
 * before it must do. After خ before ا or ی the و is silent, and خ opens the
 * syllable of the vowel after it (خواب `=-`, خویش). Before a ئ that glides
 * into another vowel, the letter before the و is a short syllable (ہوئی `-x`).
 */
export function quietVav(letters: readonly string[]): ReadonlyMap<number, LetterRule>[] {
  const out: ReadonlyMap<number, LetterRule>[] = [];
  letters.forEach((l, i) => {
    if (l !== "و" || i === 0) return;
    const next = letters[i + 1] ?? "";
    if (letters[i - 1] === "خ" && (next === "ا" || next === "ی"))
      out.push(
        new Map([
          [i - 1, "silent"],
          [i, "silent"],
        ]),
      );
    else if (next === "ئ" && ["ی", "ے", "و"].includes(letters[i + 2] ?? ""))
      out.push(
        new Map([
          [i - 1, "short"],
          [i, "silent"],
        ]),
      );
  });
  return out;
}

function readings(
  model: G2pModel,
  letters: readonly string[],
  rules: ReadonlyMap<number, LetterRule>,
  base: readonly string[],
  extra: number,
): Guess[] {
  const all = model.read(letters, rules);
  const z = all.reduce((n, r) => n + r.p, 0);
  if (z === 0) return [];
  const price = (r: GuessedWeight): number => guessCost(r.p / z) + extra;
  const out: Guess[] = all
    .slice(0, MAX_GUESSES)
    .map((r) => ({ weight: r.weight, cost: price(r), rules: base }));
  // R-WGT-080: the reading with the و quiet is among them, at the cost the
  // model gives it, even when the model alone ranks it lower.
  for (const quiet of quietVav(letters)) {
    // A letter typed with a shadda ends a long syllable whatever follows (R-WGT-070).
    if ([...quiet.keys()].some((i) => rules.has(i))) continue;
    const best = model.read(letters, new Map([...rules, ...quiet]))[0];
    if (best === undefined) continue;
    const marked: Guess = { weight: best.weight, cost: price(best), rules: [...base, "R-WGT-080"] };
    const k = out.findIndex((r) => r.weight === best.weight);
    if (k >= 0) out[k] = { ...marked, cost: Math.min(marked.cost, out[k]?.cost ?? marked.cost) };
    else if (out.length < MAX_GUESSES) out.push(marked);
    else out[out.findLastIndex((r) => !r.rules.includes("R-WGT-080"))] = marked;
  }
  return out;
}

/** The letters with each of `shadda` read twice, the first copy closing its syllable (R-WGT-070). */
function twice(
  letters: readonly string[],
  shadda: readonly number[],
): {
  readonly doubled: readonly string[];
  readonly closes: ReadonlyMap<number, LetterRule>;
  /** Where each letter went, a doubled one to its second copy. */
  readonly to: readonly number[];
} {
  const doubled: string[] = [];
  const closes = new Map<number, LetterRule>();
  const to = letters.map((l, i) => {
    if (shadda.includes(i)) {
      closes.set(doubled.length, "long");
      doubled.push(l);
    }
    return doubled.push(l) - 1;
  });
  return { doubled, closes, to };
}

/**
 * Guessed readings of a word, the cheapest first, one per weight and at most
 * MAX_GUESSES. `shadda` holds the indices of letters with a typed shadda: each is
 * read twice, closing its syllable and opening the next (R-WGT-070), and the
 * readings without the doubling follow at `tashdidDropped`.
 */
export function guess(
  model: G2pModel,
  key: string,
  shadda: readonly number[],
  tashdidDropped: number,
): Guess[] {
  const letters = Array.from(key);
  const plain = new Map<number, LetterRule>();
  if (shadda.length === 0) return readings(model, letters, plain, ["R-G2P-001"], 0);
  const { doubled, closes } = twice(letters, shadda);
  const both = [
    ...readings(model, doubled, closes, ["R-G2P-001", "R-WGT-070"], 0),
    ...readings(model, letters, plain, ["R-G2P-001"], tashdidDropped),
  ];
  const out: Guess[] = [];
  for (const r of both.sort((a, b) => a.cost - b.cost))
    if (!out.some((x) => x.weight === r.weight)) out.push(r);
  return out.slice(0, MAX_GUESSES);
}

/**
 * What the typed vowels and jazms say of their letters. The last letter's say
 * nothing of the word, as in the lexicon's (../lexicon/typed-marks.ts).
 */
function markRules(
  letters: readonly string[],
  marks: readonly Mark[],
): ReadonlyMap<number, LetterRule> {
  const out = new Map<number, LetterRule>();
  for (const { at, mark } of marks) {
    const rule = /[\u064E\u064F\u0650]/u.test(mark) ? "vowel" : mark === "\u0652" ? "jazm" : null;
    const i = letters[at + 1] === "ھ" ? at + 1 : at;
    if (rule !== null && i < letters.length - 1) out.set(i, rule);
  }
  return out;
}

/**
 * The guesses that agree with the marks typed inside the word (R-LEX-010),
 * the likeliest at the cost the likeliest had without them. Marks only
 * remove (FR-TAQ-05), so a reading beyond MAX_GUESSES is not brought in for
 * them. `unfit` when none agrees: then all are kept (R-NRM-041).
 */
export function markedGuesses(
  model: G2pModel,
  key: string,
  shadda: readonly number[],
  tashdidDropped: number,
  marks: readonly Mark[],
): { readonly guesses: readonly Guess[]; readonly unfit: boolean } {
  const all = guess(model, key, shadda, tashdidDropped);
  const letters = Array.from(key);
  const typed = markRules(letters, marks);
  if (typed.size === 0 || all.length === 0) return { guesses: all, unfit: false };
  const fits = new Set<string>();
  const read = (word: readonly string[], rules: ReadonlyMap<number, LetterRule>): void => {
    for (const quiet of [new Map<number, LetterRule>(), ...quietVav(word)])
      // What the word's letters say outranks a mark on the same letter: خوَاب is still خواب.
      for (const r of model.read(word, new Map([...rules, ...quiet]))) fits.add(r.weight);
  };
  read(letters, typed);
  if (shadda.length > 0) {
    const { doubled, closes, to } = twice(letters, shadda);
    read(doubled, new Map([...[...typed].map(([i, r]) => [to[i] ?? i, r] as const), ...closes]));
  }
  const left = all.filter((g) => fits.has(g.weight));
  if (left.length === 0) return { guesses: all, unfit: true };
  const saved = Math.min(...left.map((g) => g.cost)) - Math.min(...all.map((g) => g.cost));
  return { guesses: left.map((g) => ({ ...g, cost: g.cost - saved })), unfit: false };
}
