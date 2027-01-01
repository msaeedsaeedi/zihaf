// SPDX-License-Identifier: GPL-2.0-only
// The improved lookup, remembering the words it has read (#202). Verse repeats
// its common words, and a line being written is scanned again at each change
// with all but one of its words as they were. A lookup depends on the word, the
// switches and the costs alone, so an answer kept is the answer it would give.

import type { G2pModel } from "../g2p/model.ts";
import {
  type ImprovedLookup,
  lookupImproved,
  type LookupCosts,
  type LookupSwitches,
  type WordToLookUp,
} from "./improved-lookup.ts";
import type { Lexicon } from "./read.ts";

/**
 * Words kept, together about 1.4 MB: more than a long poem has. When it is full
 * it starts again, so memory is bounded in a Worker or a server that lives long.
 */
export const REMEMBERED_WORDS = 2_000;

export type Lookup = (word: WordToLookUp, sw: LookupSwitches, costs: LookupCosts) => ImprovedLookup;

/** Everything of the word that the lookup reads. */
const nameOf = ({ key, joins, followed, marks, hehs }: WordToLookUp): string =>
  `${key} ${joins.join()} ${followed ? 1 : 0} ${(marks ?? []).map((m) => `${m.at}${m.mark}`).join()} ${(hehs ?? []).join()}`;

/** A lookup in one lexicon with one model. The answers are shared: they are read, never changed. */
export function rememberingLookup(
  lexicon: Lexicon,
  model: G2pModel | null,
  limit = REMEMBERED_WORDS,
): Lookup {
  const words = new Map<string, ImprovedLookup>();
  // One configuration at a time: a caller seldom changes it. Compared by
  // value, since the caller owns the objects and may change them in place.
  let of = "";
  return (word, sw, costs) => {
    const now = JSON.stringify([sw, costs]);
    if (now !== of) words.clear();
    of = now;
    const name = nameOf(word);
    const known = words.get(name);
    if (known !== undefined) return known;
    const found = lookupImproved(lexicon, word, sw, costs, model);
    if (words.size >= limit) words.clear();
    words.set(name, found);
    return found;
  };
}
