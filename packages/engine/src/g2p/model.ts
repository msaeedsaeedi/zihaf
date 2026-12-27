// SPDX-License-Identifier: GPL-2.0-only
// Weights of a word from its letters alone (R-G2P-001, ADR-009): a
// joint-sequence model over graphones, letter and weights together. The
// probability of a graphone after the two before it is interpolated with
// the shorter histories (Witten and Bell: a history seen with many different
// successors trusts its own counts less). A beam search keeps the likeliest
// partial words; paths with the same weights are added up, since a reading
// is its weights, not how the letters share them.
//
// Only counts are stored and only + - * / are used, so every runtime gives
// the same readings (QR-07).

import {
  END,
  FIRST_GRAPHONE,
  G2P_FORMAT,
  G2P_HEADER_WORDS,
  G2P_MAGIC,
  type G2pCounts,
  g2pBytes,
  g2pSections,
  MAX_CHUNKS,
  START,
  unpackChunk,
} from "./format.ts";

/** Partial words kept at each letter; more did not help on validation words. */
export const BEAM = 16;
/** Longest word read: the longest the lexicon has is 14 letters. */
export const MAX_LETTERS = 20;

/**
 * What a letter must do: end a long syllable or a short one, or add no weight;
 * or, by its typed mark (R-LEX-010), have a short vowel or none. A weight is
 * on the letter that ends its syllable (packages/data/src/g2p/align.ts), so
 * these two also depend on the letter before.
 */
export type LetterRule = "long" | "short" | "silent" | "vowel" | "jazm";

export interface GuessedWeight {
  readonly weight: string;
  /** Probability of the letters with these weights, not normalised. */
  readonly p: number;
}

export interface G2pModel {
  readonly graphones: number;
  /**
   * Every reading the beam kept, the likeliest first, equal ones by weight.
   * Empty for a word with a letter the model has not seen, or a longer one
   * than MAX_LETTERS. `rules` limits letters by index.
   */
  read(letters: readonly string[], rules?: ReadonlyMap<number, LetterRule>): GuessedWeight[];
}

interface State {
  readonly a: number;
  readonly b: number;
  readonly weight: string;
  p: number;
}

/** Opens a model artefact; throws on a corrupt one, never while reading a word. */
export function openG2p(bytes: Uint8Array): G2pModel {
  const bad = (what: string): never => {
    throw new Error(`g2p: ${what}`);
  };
  const buf =
    bytes.byteOffset % 4 === 0 ? bytes : new Uint8Array(bytes.slice().buffer, 0, bytes.length);
  if (buf.length < 4 * G2P_HEADER_WORDS) bad("truncated header");
  const h = new Uint32Array(buf.buffer, buf.byteOffset, G2P_HEADER_WORDS);
  if (h[0] !== G2P_MAGIC) bad("not an unknown-word model");
  if (h[1] !== G2P_FORMAT) bad(`format ${h[1]}, expected ${G2P_FORMAT}`);
  const counts: G2pCounts = {
    letters: h[2] ?? 0,
    chunks: h[3] ?? 0,
    graphones: h[4] ?? 0,
    bigrams: h[5] ?? 0,
    histories: h[6] ?? 0,
    trigrams: h[7] ?? 0,
  };
  const size = g2pBytes(counts);
  if (size !== buf.length) bad(`${buf.length} bytes, expected ${size}`);
  let at = buf.byteOffset + 4 * G2P_HEADER_WORDS;
  const s = g2pSections(counts);
  const take32 = (n: number): Uint32Array => {
    const v = new Uint32Array(buf.buffer, at, n);
    at += 4 * n;
    return v;
  };
  const take16 = (n: number): Uint16Array => {
    const v = new Uint16Array(buf.buffer, at, n);
    at += 2 * n;
    return v;
  };
  const [unigram, biFirst, biCount, history, triFirst, triCount] = s.u32.map(take32) as [
    Uint32Array,
    Uint32Array,
    Uint32Array,
    Uint32Array,
    Uint32Array,
    Uint32Array,
  ];
  const [letters, chunkCodes, graphone, biNext, triNext] = s.u16.map(take16) as [
    Uint16Array,
    Uint16Array,
    Uint16Array,
    Uint16Array,
    Uint16Array,
  ];
  const ids = counts.graphones + FIRST_GRAPHONE;

  const ascending = (xs: Uint32Array | Uint16Array, from: number, to: number): boolean => {
    for (let i = from + 1; i < to; i++) if ((xs[i] ?? 0) <= (xs[i - 1] ?? 0)) return false;
    return true;
  };
  if (counts.graphones === 0) bad("no graphones");
  if (!ascending(letters, 0, letters.length)) bad("letter order");
  if (!ascending(graphone, 0, graphone.length)) bad("graphone order");
  if (!ascending(history, 0, history.length)) bad("history order");
  if (counts.chunks > MAX_CHUNKS) bad("chunk count");
  const chunks = Array.from(chunkCodes, (n) => unpackChunk(n) ?? bad("chunk"));
  /** Graphones of each letter: its ID and the weights it adds. */
  const byLetter = new Map<string, { readonly id: number; readonly chunk: string }[]>();
  graphone.forEach((g, i) => {
    const letter = letters[Math.floor(g / MAX_CHUNKS)];
    const chunk = chunks[g % MAX_CHUNKS];
    if (letter === undefined || chunk === undefined) return bad("graphone");
    const ch = String.fromCharCode(letter);
    const list = byLetter.get(ch) ?? [];
    list.push({ id: i + FIRST_GRAPHONE, chunk });
    byLetter.set(ch, list);
  });
  if (unigram[START] !== 0 || unigram.subarray(END).some((n) => n === 0)) bad("unigram count");
  const total = unigram.reduce((a, b) => a + b, 0);
  for (const x of history) if (x >>> 16 >= ids || (x & 0xffff) >= ids) bad("history");

  /** Checks one table of successors and returns each history's total. */
  const rowTotals = (
    first: Uint32Array,
    next: Uint16Array,
    count: Uint32Array,
    what: string,
  ): Float64Array => {
    const rows = first.length - 1;
    if (first[0] !== 0 || first[rows] !== next.length) bad(`${what} offsets`);
    const out = new Float64Array(rows);
    for (let r = 0; r < rows; r++) {
      const from = first[r] ?? 0;
      const to = first[r + 1] ?? 0;
      if (to < from || to > next.length) bad(`${what} offsets`);
      if (!ascending(next, from, to)) bad(`${what} order`);
      let n = 0;
      for (let i = from; i < to; i++) {
        if ((next[i] ?? 0) >= ids || next[i] === START || count[i] === 0) bad(what);
        n += count[i] ?? 0;
      }
      out[r] = n;
    }
    return out;
  };
  const biTotal = rowTotals(biFirst, biNext, biCount, "bigram");
  const triTotal = rowTotals(triFirst, triNext, triCount, "trigram");

  const search = (xs: Uint32Array | Uint16Array, from: number, to: number, v: number): number => {
    let lo = from;
    let hi = to - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >>> 1;
      const x = xs[mid] ?? 0;
      if (x === v) return mid;
      if (x < v) lo = mid + 1;
      else hi = mid - 1;
    }
    return -1;
  };
  /** Witten-Bell: the row's own count, and `back` for as many as it has successors. */
  const mix = (
    row: number,
    g: number,
    back: number,
    first: Uint32Array,
    next: Uint16Array,
    count: Uint32Array,
    totals: Float64Array,
  ): number => {
    const from = first[row] ?? 0;
    const to = first[row + 1] ?? 0;
    const types = to - from;
    if (types === 0) return back;
    const i = search(next, from, to, g);
    return ((i < 0 ? 0 : (count[i] ?? 0)) + types * back) / ((totals[row] ?? 0) + types);
  };
  // The end and every graphone are successors; the start never is.
  const successors = ids - 1;
  /** P(g after a, b); `a` is -1 for the first letter. */
  const probability = (a: number, b: number, g: number): number => {
    const one = ((unigram[g] ?? 0) + 1) / (total + successors);
    const two = mix(b, g, one, biFirst, biNext, biCount, biTotal);
    if (a < 0) return two;
    const row = search(history, 0, history.length, a * 65536 + b);
    return row < 0 ? two : mix(row, g, two, triFirst, triNext, triCount, triTotal);
  };

  const order = (x: { p: number; weight: string }, y: { p: number; weight: string }): number =>
    y.p - x.p || (x.weight < y.weight ? -1 : x.weight > y.weight ? 1 : 0);
  const chunkOf = (id: number): string =>
    chunks[(graphone[id - FIRST_GRAPHONE] ?? 0) % MAX_CHUNKS] ?? "";
  /** Whether a letter with this chunk obeys its rule, after the partial word `s`. */
  const allowed = (
    rule: LetterRule | undefined,
    chunk: string,
    letter: string,
    s: State,
  ): boolean => {
    if (rule === undefined) return true;
    if (rule === "silent") return chunk === "";
    if (rule === "long") return chunk.endsWith("=");
    if (rule === "short") return chunk.endsWith("-");
    // An aspirate and its ھ are one letter.
    const aspirate = letter === "ھ" && s.b >= FIRST_GRAPHONE;
    const own = aspirate ? chunkOf(s.b) + chunk : chunk;
    const before = aspirate ? s.a : s.b;
    const starts = before < FIRST_GRAPHONE;
    const last = starts ? "" : chunkOf(before).slice(-1);
    // A vowel begins a syllable: the one before is over, and this one ends
    // here only if it is short.
    if (rule === "vowel") return (starts || last !== "") && (own === "" || own === "-");
    // No vowel: the letter closes a long syllable, or is one more consonant
    // after it (دوسْت), or the second such (چونْچْلا).
    const extra = own === "" || own === "-";
    if (last !== "") return last !== "-" && extra;
    if (starts) return false;
    const earlier = aspirate ? START : s.a;
    return (
      own.startsWith("=") || (extra && earlier >= FIRST_GRAPHONE && chunkOf(earlier).endsWith("="))
    );
  };

  return {
    graphones: counts.graphones,
    read(word, rules = new Map()) {
      if (word.length === 0 || word.length > MAX_LETTERS) return [];
      let beam: State[] = [{ a: -1, b: START, weight: "", p: 1 }];
      for (const [i, letter] of word.entries()) {
        const options = byLetter.get(letter);
        if (options === undefined) return [];
        const next = new Map<string, State>();
        for (const s of beam)
          for (const o of options) {
            if (!allowed(rules.get(i), o.chunk, letter, s)) continue;
            const p = s.p * probability(s.a, s.b, o.id);
            const weight = s.weight + o.chunk;
            const key = `${s.b},${o.id},${weight}`;
            const same = next.get(key);
            if (same) same.p += p;
            else next.set(key, { a: s.b, b: o.id, weight, p });
          }
        beam = [...next.values()]
          .sort((x, y) => order(x, y) || x.a - y.a || x.b - y.b)
          .slice(0, BEAM);
      }
      const byWeight = new Map<string, number>();
      for (const s of beam)
        if (s.weight !== "")
          byWeight.set(s.weight, (byWeight.get(s.weight) ?? 0) + s.p * probability(s.a, s.b, END));
      return [...byWeight].map(([weight, p]) => ({ weight, p })).sort(order);
    },
  };
}
