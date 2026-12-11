// SPDX-License-Identifier: GPL-2.0-only
// The matching model of architecture document §6 ("Model", "Stage 4",
// "Stage 5"), reduced to what the matcher needs: a lattice of readings with
// carry states, and metre patterns.

/** Syllable weight: long, short, or flexible (matches either). */
export type Weight = "=" | "-" | "x";

/**
 * Carry state at a word boundary (§6, Stage 4): plain, a consonant carried
 * into the next word (alif-wasl), or a vowel carried (izafat, ataf).
 */
export type Carry = 0 | 1 | 2;
export const PLAIN: Carry = 0;
export const CONSONANT_CARRIED: Carry = 1;
export const VOWEL_CARRIED: Carry = 2;

/**
 * One reading of one word, as a lattice edge. It leaves the boundary before
 * the word in carry state `from` and reaches the boundary after it in `to`.
 */
export interface Edge {
  readonly from: Carry;
  readonly to: Carry;
  readonly weights: readonly Weight[];
  /** Integer cost (§6, Stage 6); 0 in the parity profile. */
  readonly cost: number;
}

/**
 * `lattice[i]` holds the readings of word i: edges from boundary i to i + 1.
 * Paths start at boundary 0 in the plain state and must end plain.
 */
export type Lattice = readonly (readonly Edge[])[];

/**
 * A pattern token: a long, a short, or (Hindi and zamzama metres, R-MTR-020)
 * a long that may be replaced by two shorts. Two more serve the parity
 * profile's legacy matching (catalogue/parity.ts): `S`, a short that only
 * `-` fills (R-MTR-002), and `X`, a syllable that only `x` fills (R-MTR-003).
 */
export type Token = "=" | "-" | "S" | "X" | "L";

export interface Pattern {
  readonly tokens: readonly Token[];
  /**
   * Caesuras, as token counts: `c` puts a caesura after the first c tokens.
   * Each needs a plain word boundary there (R-MTR-010). Only patterns
   * without `L` tokens may have caesuras in this prototype.
   */
  readonly caesuras: readonly number[];
  /**
   * Caesuras checked the legacy way (R-MTR-010, parity profile), as token
   * counts: a word of two or more syllables may not end one syllable after
   * the caesura unless its last weight is `-`. Nothing else is checked.
   */
  readonly legacyCaesuras?: readonly number[];
  /**
   * The pattern's own cost, added to every match of it: a metre licence such
   * as the extra final short (R-MTR-002..004, improved profile). Default 0.
   */
  readonly cost?: number;
  /**
   * Cost of each `L` read as two shorts (`licence.hindi_split`, R-MTR-020,
   * improved profile), added along the path. Default 0.
   */
  readonly splitCost?: number;
}

/** An exact match and the cheapest path that produces it. */
export interface Match {
  readonly pattern: number;
  readonly cost: number;
  /** Index of the chosen edge for each word. */
  readonly path: readonly number[];
}

/**
 * Order of paths with equal cost: lexicographic by edge index, so earlier
 * readings (lexicon order, R-RNK-050) win ties.
 */
export function comparePaths(
  aCost: number,
  a: readonly number[],
  bCost: number,
  b: readonly number[],
): number {
  if (aCost !== bCost) return aCost - bCost;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    if (d !== 0) return d;
  }
  return a.length - b.length;
}
