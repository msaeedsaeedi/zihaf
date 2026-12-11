// SPDX-License-Identifier: GPL-2.0-only
// Catalogue compilation (§6.9, "Catalogue compilation"). Fixed-length
// patterns become per-position bitsets; patterns with substitutable longs
// (Hindi, zamzama) become small automata simulated with one machine word each.

import { type Bitset, full, isEmpty, set, words } from "./bitset.ts";
import type { Pattern } from "./model.ts";

/** Fixed-length track: bit p of each mask refers to fixed pattern p. */
export interface FixedTrack {
  /** Original catalogue index of each fixed pattern. */
  readonly index: readonly number[];
  readonly all: Bitset;
  /** Per syllable position k: patterns that a long / a short fills at k. */
  readonly long: readonly Bitset[];
  readonly short: readonly Bitset[];
  /** Per syllable position k: patterns whose token at k a flexible `x` fills. */
  readonly flexible: readonly Bitset[];
  /**
   * Per syllable count k: patterns with a caesura after k syllables;
   * undefined where no pattern has one, so the matcher skips the step.
   */
  readonly caesuraAt: readonly (Bitset | undefined)[];
  /** Per syllable count k: patterns of length exactly k. */
  readonly endsAt: readonly Bitset[];
  /**
   * Per syllable count k: patterns with a legacy caesura after k - 1
   * syllables, so a word ending at k is checked (R-MTR-010, parity);
   * undefined where there is none.
   */
  readonly legacyCheckAt: readonly (Bitset | undefined)[];
}

/**
 * Automaton track. Automaton state 2t means "at the start of token t",
 * 2t + 1 "after the first short of an `L` at token t"; 2n is final. The
 * states are bits over `width` machine words; a step is three masks and two
 * shifts per word, so all states of one pattern move together.
 */
export interface Automaton {
  readonly index: number;
  /** Machine words per state set: enough for 2n + 1 bits. */
  readonly width: number;
  /** States that move to the next token on a long. */
  readonly onLong: Uint32Array;
  /** States at a short token, or halfway through an `L`: next token on a short. */
  readonly onShort: Uint32Array;
  /** States at an `L` token: halfway on a short. */
  readonly toMid: Uint32Array;
  readonly final: Uint32Array;
}

export interface Catalogue {
  readonly size: number;
  readonly fixed: FixedTrack;
  readonly automata: readonly Automaton[];
}

/**
 * Longest automaton pattern. The catalogue's longest, a Hindi metre with its
 * extra final short, has 17 tokens; the limit only bounds the state words.
 */
export const MAX_AUTOMATON_TOKENS = 63;

/**
 * Throws unless pattern `i` is one the kernel can match: at least one token,
 * every token `=`, `-` or `L`, and caesuras in increasing order strictly
 * inside the pattern. A pattern with an `L` has no caesuras and at most
 * MAX_AUTOMATON_TOKENS tokens. Nothing is silently dropped or reinterpreted.
 */
export function checkPattern(p: Pattern, i: number): void {
  const n = p.tokens.length;
  if (n === 0) throw new Error(`pattern ${i}: no tokens`);
  for (const t of p.tokens as readonly unknown[])
    if (t !== "=" && t !== "-" && t !== "S" && t !== "X" && t !== "L")
      throw new Error(`pattern ${i}: token ${JSON.stringify(t)} is not =, -, S, X or L`);
  const increasing = (cs: readonly number[], what: string): void => {
    let prev = 0;
    for (const c of cs) {
      if (!Number.isInteger(c) || c <= prev || c >= n)
        throw new Error(
          `pattern ${i}: ${what} must be increasing integers from 1 to ${n - 1}, got ${JSON.stringify(cs)}`,
        );
      prev = c;
    }
  };
  if (p.cost !== undefined && !(Number.isSafeInteger(p.cost) && p.cost >= 0))
    throw new Error(`pattern ${i}: cost must be a whole number from 0, got ${p.cost}`);
  if (p.splitCost !== undefined && !(Number.isSafeInteger(p.splitCost) && p.splitCost >= 0))
    throw new Error(`pattern ${i}: split cost must be a whole number from 0, got ${p.splitCost}`);
  increasing(p.caesuras, "caesuras");
  increasing(p.legacyCaesuras ?? [], "legacy caesuras");
  if (p.tokens.includes("L")) {
    if (p.caesuras.length > 0 || (p.legacyCaesuras?.length ?? 0) > 0)
      throw new Error(`pattern ${i}: caesuras with substitutable longs are not supported`);
    if (p.tokens.includes("S") || p.tokens.includes("X"))
      throw new Error(`pattern ${i}: S or X with substitutable longs is not supported`);
    if (n > MAX_AUTOMATON_TOKENS) throw new Error(`pattern ${i}: too long for the automaton track`);
  }
}

export function compile(patterns: readonly Pattern[]): Catalogue {
  const fixedIndex: number[] = [];
  const automata: Automaton[] = [];
  patterns.forEach((p, i) => {
    checkPattern(p, i);
    if (p.tokens.includes("L")) automata.push(automaton(i, p));
    else fixedIndex.push(i);
  });

  const n = fixedIndex.length;
  const maxLen = Math.max(0, ...fixedIndex.map((i) => patterns[i]?.tokens.length ?? 0));
  const blank = (): Bitset => new Uint32Array(words(n));
  const long = Array.from({ length: maxLen }, blank);
  const short = Array.from({ length: maxLen }, blank);
  const flexible = Array.from({ length: maxLen }, blank);
  const caesuraAt = Array.from({ length: maxLen + 1 }, blank);
  const endsAt = Array.from({ length: maxLen + 1 }, blank);
  const legacyCheckAt = Array.from({ length: maxLen + 1 }, blank);
  fixedIndex.forEach((orig, bit) => {
    const p = patterns[orig];
    if (!p) return;
    p.tokens.forEach((t, k) => {
      if (t === "=") set(long[k] as Bitset, bit);
      if (t === "-" || t === "S") set(short[k] as Bitset, bit);
      if (t !== "S") set(flexible[k] as Bitset, bit);
    });
    for (const c of p.caesuras) set(caesuraAt[c] as Bitset, bit);
    for (const c of p.legacyCaesuras ?? []) set(legacyCheckAt[c + 1] as Bitset, bit);
    set(endsAt[p.tokens.length] as Bitset, bit);
  });
  return {
    size: patterns.length,
    fixed: {
      index: fixedIndex,
      all: full(n),
      long,
      short,
      flexible,
      caesuraAt: caesuraAt.map((b) => (isEmpty(b) ? undefined : b)),
      endsAt,
      legacyCheckAt: legacyCheckAt.map((b) => (isEmpty(b) ? undefined : b)),
    },
    automata,
  };
}

function automaton(index: number, p: Pattern): Automaton {
  const n = p.tokens.length;
  const width = Math.floor((2 * n) / 32) + 1;
  const onLong = new Uint32Array(width);
  const onShort = new Uint32Array(width);
  const toMid = new Uint32Array(width);
  const final = new Uint32Array(width);
  const put = (m: Uint32Array, state: number): void => {
    const w = state >>> 5;
    m[w] = ((m[w] ?? 0) | (1 << (state & 31))) >>> 0;
  };
  p.tokens.forEach((t, k) => {
    if (t === "=") put(onLong, 2 * k);
    if (t === "-") put(onShort, 2 * k);
    if (t === "L") {
      put(onLong, 2 * k);
      put(toMid, 2 * k);
      put(onShort, 2 * k + 1);
    }
  });
  put(final, 2 * n);
  return { index, width, onLong, onShort, toMid, final };
}

const EVEN = 0x55555555;
const ODD = 0xaaaaaaaa;

/**
 * One automaton step on a syllable weight; `x` takes both branches. Reads
 * `width` words of `s` from `from` and writes the next states into `out` at
 * `to`; returns whether any state is left.
 */
export function step(
  a: Automaton,
  s: Uint32Array,
  from: number,
  out: Uint32Array,
  to: number,
  w: "=" | "-" | "x",
): boolean {
  // Words move up by two states (to the next token) or by one (into or out
  // of the middle of an `L`); a shift carries the top bits into the next word.
  let carry2 = 0;
  let carry1 = 0;
  let alive = 0;
  for (let j = 0; j < a.width; j++) {
    const x = s[from + j] ?? 0;
    let by2 = 0;
    let by1 = 0;
    if (w !== "-") by2 |= x & (a.onLong[j] ?? 0);
    if (w !== "=") {
      const sh = x & (a.onShort[j] ?? 0);
      // From the start of a short token: the next token. Halfway through an
      // L: its end, one state on. At an L: its middle, one state on.
      by2 |= sh & EVEN;
      by1 |= (sh & ODD) | (x & (a.toMid[j] ?? 0));
    }
    const next = ((by2 << 2) | carry2 | (by1 << 1) | carry1) >>> 0;
    carry2 = by2 >>> 30;
    carry1 = by1 >>> 31;
    out[to + j] = next;
    alive |= next;
  }
  return alive !== 0;
}

/** Whether the state words of `a` at `from` include its final state. */
export function isFinal(a: Automaton, s: Uint32Array, from: number): boolean {
  for (let j = 0; j < a.width; j++) if (((s[from + j] ?? 0) & (a.final[j] ?? 0)) !== 0) return true;
  return false;
}
