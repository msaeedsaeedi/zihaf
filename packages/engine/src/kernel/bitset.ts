// SPDX-License-Identifier: GPL-2.0-only
// Fixed-width bitsets over 32-bit words: one bit per pattern (§6.9).

export type Bitset = Uint32Array;

export const words = (bits: number): number => Math.max(1, Math.ceil(bits / 32));

export function full(bits: number): Bitset {
  const b = new Uint32Array(words(bits));
  for (let i = 0; i < bits; i++) set(b, i);
  return b;
}

export function set(b: Bitset, i: number): void {
  b[i >>> 5] = ((b[i >>> 5] ?? 0) | (1 << (i & 31))) >>> 0;
}

export function has(b: Bitset, i: number): boolean {
  return (((b[i >>> 5] ?? 0) >>> (i & 31)) & 1) === 1;
}

/** a &= m; returns whether any bit is left. */
export function andInPlace(a: Bitset, m: Bitset): boolean {
  let any = 0;
  for (let i = 0; i < a.length; i++) {
    a[i] = ((a[i] ?? 0) & (m[i] ?? 0)) >>> 0;
    any |= a[i] ?? 0;
  }
  return any !== 0;
}

/** a &= ~m; returns whether any bit is left. */
export function andNotInPlace(a: Bitset, m: Bitset): boolean {
  let any = 0;
  for (let i = 0; i < a.length; i++) {
    a[i] = ((a[i] ?? 0) & ~(m[i] ?? 0)) >>> 0;
    any |= a[i] ?? 0;
  }
  return any !== 0;
}

/** a |= m. */
export function orInPlace(a: Bitset, m: Bitset): void {
  for (let i = 0; i < a.length; i++) a[i] = ((a[i] ?? 0) | (m[i] ?? 0)) >>> 0;
}

export function isEmpty(a: Bitset): boolean {
  for (let i = 0; i < a.length; i++) if (a[i] !== 0) return false;
  return true;
}
