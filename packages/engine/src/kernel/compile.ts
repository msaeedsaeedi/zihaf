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
 * 2t + 1 "after the first short of an `L` at token t"; 2n is final. A step
 * is three shifts and masks, so all states of one pattern move together.
 */
export interface Automaton {
  readonly index: number;
  /** States that move to the next token on a long. */
  readonly onLong: number;
  /** States at a short token, or halfway through an `L`: next token on a short. */
  readonly onShort: number;
  /** States at an `L` token: halfway on a short. */
  readonly toMid: number;
  readonly final: number;
}

export interface Catalogue {
  readonly size: number;
  readonly fixed: FixedTrack;
  readonly automata: readonly Automaton[];
}

/** Longest automaton pattern: 2n + 1 states must fit in 32 bits. */
export const MAX_AUTOMATON_TOKENS = 15;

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
  let onLong = 0;
  let onShort = 0;
  let toMid = 0;
  p.tokens.forEach((t, k) => {
    const at = 1 << (2 * k);
    const mid = 1 << (2 * k + 1);
    if (t === "=") onLong |= at;
    if (t === "-") onShort |= at;
    if (t === "L") {
      onLong |= at;
      toMid |= at;
      onShort |= mid;
    }
  });
  return {
    index,
    onLong: onLong >>> 0,
    onShort: onShort >>> 0,
    toMid: toMid >>> 0,
    final: (1 << (2 * p.tokens.length)) >>> 0,
  };
}

/** One automaton step on a syllable weight; `x` takes both branches. */
export function step(a: Automaton, s: number, w: "=" | "-" | "x"): number {
  let next = 0;
  if (w !== "-") next |= (s & a.onLong) << 2;
  if (w !== "=") {
    // From the start of a short token: two states on. Halfway through an L: one.
    const atShort = s & a.onShort & 0x55555555;
    const midShort = s & a.onShort & 0xaaaaaaaa;
    next |= (atShort << 2) | (midShort << 1) | ((s & a.toMid) << 1);
  }
  return next >>> 0;
}
