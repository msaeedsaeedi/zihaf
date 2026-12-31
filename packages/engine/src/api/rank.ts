// SPDX-License-Identifier: GPL-2.0-only
// The order of a line's matches (R-RNK-050).

import type { ReadingResult } from "./result.ts";

export interface Rankable {
  readonly cost: number;
  readonly family: string;
  /** The matcher's search order. */
  readonly order: number;
  /** The reading each word takes, -1 for none. */
  readonly readings: readonly number[];
}

/**
 * How many words a match reads by another row although the lexicon has an
 * exception row for them. That row was written by hand to say how the word is
 * read (R-LEX-001), so کیا is "what", one long, before it is a verb form.
 */
function setAside(
  words: readonly { readonly readings: readonly ReadingResult[] }[],
  path: readonly number[],
): number {
  return path.reduce((n, k, w) => {
    const all = words[w]?.readings ?? [];
    const taken = all[k];
    if (!taken || taken.source === "exception") return n;
    return all.some((r) => r.source === "exception") ? n + 1 : n;
  }, 0);
}

/**
 * Matches by cost, then search order. Those of one family at one cost share
 * their places by `setAside` first: which ending a line takes is then said by
 * its words, not by which metre the catalogue lists first. Families keep their
 * places, so this never changes which bahr a line is given.
 * `words` are the scanned ones, in the order of `readings`.
 */
export function rankMatches<T extends Rankable>(
  matches: readonly T[],
  words: readonly { readonly readings: readonly ReadingResult[] }[],
): T[] {
  const ranked = [...matches].sort((a, b) => a.cost - b.cost || a.order - b.order);
  const ties = new Map<string, number[]>();
  ranked.forEach((m, i) => {
    const key = `${m.cost} ${m.family}`;
    const at = ties.get(key);
    if (at) at.push(i);
    else ties.set(key, [i]);
  });
  const out = [...ranked];
  for (const at of ties.values()) {
    if (at.length < 2) continue;
    const tied = at.flatMap((i) => {
      const m = ranked[i];
      return m ? [{ m, aside: setAside(words, m.readings) }] : [];
    });
    // Array.prototype.sort is stable, so equals keep the search order.
    tied.sort((a, b) => a.aside - b.aside);
    tied.forEach(({ m }, n) => {
      const i = at[n];
      if (i !== undefined) out[i] = m;
    });
  }
  return out;
}
