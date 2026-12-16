// SPDX-License-Identifier: GPL-2.0-only
// A word's guessed readings with their costs (R-G2P-001), and the two rules
// that act on words weighed from their letters: typed shadda (R-WGT-070) and
// the quiet و (R-WGT-080).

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
  const doubled: string[] = [];
  const closes = new Map<number, LetterRule>();
  letters.forEach((l, i) => {
    if (shadda.includes(i)) {
      closes.set(doubled.length, "long");
      doubled.push(l);
    }
    doubled.push(l);
  });
  const both = [
    ...readings(model, doubled, closes, ["R-G2P-001", "R-WGT-070"], 0),
    ...readings(model, letters, plain, ["R-G2P-001"], tashdidDropped),
  ];
  const out: Guess[] = [];
  for (const r of both.sort((a, b) => a.cost - b.cost))
    if (!out.some((x) => x.weight === r.weight)) out.push(r);
  return out.slice(0, MAX_GUESSES);
}
