// SPDX-License-Identifier: GPL-2.0-only
// The lookup key of a word or lexicon entry: normalised text without
// diacritics or ZWNJ, ۓ folded to ئے (R-NRM-017, R-NRM-040). The lexicon
// build (WP-DAT-01) and the tokeniser must agree on it; a property test in
// test/tokenise.test.ts checks that they do.

import { normalise } from "./normalise.ts";

/** Lookup key; runs of white space inside a multi-word entry become one space. */
export function lexiconKey(word: string): string {
  let key = "";
  for (const ch of normalise(word).text) {
    if (/\p{M}/u.test(ch) || ch === "\u200C") continue;
    key += ch === "ۓ" ? "ئے" : ch;
  }
  return key.replace(/\p{White_Space}+/gu, " ").trim();
}
