// SPDX-License-Identifier: GPL-2.0-only
// Shares a word's weights among its letters (WP-ENG-10, §6 "Unknown words"),
// so each letter and the weights it adds make one graphone. Learned by EM
// with the best alignment of each word (hard EM): the score of a letter is
// how often it adds these weights, times how often these weights end a
// stretch of that many letters. The second part is what makes it work:
// with the first alone, a long syllable was often put on its first letter,
// and the model then read بھولا with three syllables. A long syllable has
// two or three letters and a short one has one, so weights settle on the
// letter that ends their syllable: کتاب has - on ک, = on ا and - on ب.

/** Weights one letter may add. Two: a doubled letter's, or a hamza's. */
export const CHUNKS = [
  "",
  "-",
  "=",
  "x",
  "--",
  "-=",
  "-x",
  "=-",
  "==",
  "=x",
  "x-",
  "x=",
  "xx",
] as const;

const CHUNK_INDEX = new Map<string, number>(CHUNKS.map((c, i) => [c, i]));
/** Letters since the last weight are counted up to this. */
const SPANS = 6;
const ROUNDS = 8;
const SMOOTH = 0.05;

export interface AlignInput {
  readonly letters: readonly string[];
  readonly weight: string;
  /** Share of the word's count: one over its number of readings. */
  readonly count: number;
}

export interface Aligner {
  /** The chunk each letter adds, or null when the weights cannot be shared out. */
  align(letters: readonly string[], weight: string): string[] | null;
}

/** ھ and ں are part of the letter or vowel before them; آ is two letters. */
const size = (letter: string): number =>
  letter === "ھ" || letter === "ں" ? 0 : letter === "آ" ? 2 : 1;

// Where EM starts: a short syllable is mostly one letter, a long one two or
// three. The rounds replace these with counts.
const START_SHORT = [0, 0.4, 0.15, 0.02, 0.01, 0.01];
const START_LONG = [0, 0.03, 0.4, 0.3, 0.1, 0.05];
const startSpan = (chunk: string, span: number): number =>
  chunk === ""
    ? 0.5
    : chunk === "-"
      ? (START_SHORT[span] ?? 0)
      : chunk === "=" || chunk === "x"
        ? (START_LONG[span] ?? 0)
        : 0.002;
const startLetter = (chunk: number): number => (chunk === 0 ? 0.4 : chunk < 4 ? 0.15 : 0.02);
/** Letters left over after the last weight: a final consonant cluster at most. */
const LEFT_OVER = [1, 0.3, 0.1, 0.05, 0.02, 0.02];

type Table = ReadonlyMap<string, readonly number[]>;

function best(
  letters: readonly string[],
  weight: string,
  byLetter: Table,
  bySpan: readonly (readonly number[])[],
): number[] | null {
  const n = letters.length;
  const m = weight.length;
  const slot = (i: number, j: number, s: number): number => (i * (m + 1) + j) * SPANS + s;
  const score = new Float64Array((n + 1) * (m + 1) * SPANS);
  const from = new Int32Array(score.length);
  score[slot(0, 0, 0)] = 1;
  for (let i = 0; i < n; i++) {
    const letter = letters[i] ?? "";
    const own = byLetter.get(letter);
    for (let j = 0; j <= m; j++)
      for (let s = 0; s < SPANS; s++) {
        const v = score[slot(i, j, s)] ?? 0;
        if (v === 0) continue;
        const span = Math.min(SPANS - 1, s + size(letter));
        for (let d = 0; d <= 2 && j + d <= m; d++) {
          const c = CHUNK_INDEX.get(weight.slice(j, j + d));
          if (c === undefined) continue;
          const q = v * (own?.[c] ?? startLetter(c)) * (bySpan[span]?.[c] ?? 0);
          const to = slot(i + 1, j + d, d === 0 ? span : 0);
          if (q > (score[to] ?? 0)) {
            score[to] = q;
            from[to] = c * SPANS + s;
          }
        }
      }
  }
  let top = 0;
  let last = -1;
  for (let s = 0; s < SPANS; s++) {
    const v = (score[slot(n, m, s)] ?? 0) * (LEFT_OVER[s] ?? 0);
    if (v > top) {
      top = v;
      last = s;
    }
  }
  if (last < 0) return null;
  const out: number[] = [];
  let j = m;
  for (let i = n; i > 0; i--) {
    const packed = from[slot(i, j, last)] ?? 0;
    const c = Math.floor(packed / SPANS);
    out.unshift(c);
    j -= CHUNKS[c]?.length ?? 0;
    last = packed % SPANS;
  }
  return out;
}

const shares = (row: readonly number[]): number[] => {
  const sum = row.reduce((a, b) => a + b, 0) + SMOOTH * row.length;
  return row.map((x) => (x + SMOOTH) / sum);
};

/** Learns the two tables on `words` and returns the aligner that uses them. */
export function learnAlignment(words: readonly AlignInput[]): Aligner {
  let byLetter: Table = new Map();
  let bySpan: number[][] = Array.from({ length: SPANS }, (_, s) =>
    CHUNKS.map((c) => startSpan(c, s)),
  );
  for (let round = 0; round < ROUNDS; round++) {
    const letterCounts = new Map<string, number[]>();
    const spanCounts = bySpan.map((r) => r.map(() => 0));
    for (const w of words) {
      const a = best(w.letters, w.weight, byLetter, bySpan);
      if (a === null) continue;
      let span = 0;
      a.forEach((c, i) => {
        const letter = w.letters[i] ?? "";
        span = Math.min(SPANS - 1, span + size(letter));
        const row = letterCounts.get(letter) ?? CHUNKS.map(() => 0);
        letterCounts.set(letter, row);
        row[c] = (row[c] ?? 0) + w.count;
        const spans = spanCounts[span];
        if (spans) spans[c] = (spans[c] ?? 0) + w.count;
        if (c > 0) span = 0;
      });
    }
    byLetter = new Map([...letterCounts].map(([l, r]) => [l, shares(r)]));
    bySpan = spanCounts.map(shares);
  }
  return {
    align: (letters, weight) =>
      best(letters, weight, byLetter, bySpan)?.map((c) => CHUNKS[c] ?? "") ?? null,
  };
}
