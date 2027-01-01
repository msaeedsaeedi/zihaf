// SPDX-License-Identifier: GPL-2.0-only
// #202: the lookup that remembers words gives what the lookup gives (R-LEX-001),
// whatever was asked before, and keeps no more words than its limit.

import { describe, expect, test } from "bun:test";
import {
  lookupImproved,
  type LookupSwitches,
  PROVISIONAL_LOOKUP_COSTS,
  rememberingLookup,
  type WordToLookUp,
} from "@zihaf/engine/internal";
import { built } from "./dictionaries.ts";

const SW: LookupSwitches = {
  derived: true,
  compound: true,
  noonVariant: true,
  model: false,
  lists: true,
  loanShort: true,
  finalCluster: true,
  spelling: true,
  hehAspirate: true,
  typedMarks: true,
};
const COSTS = PROVISIONAL_LOOKUP_COSTS;
const ZER = "\u0650";
const ZABAR = "\u064E";

/** Words that differ in one thing the lookup reads, in pairs with different answers. */
const PAIRS: Readonly<Record<string, readonly [WordToLookUp, WordToLookUp]>> = {
  key: [
    { key: "دل", joins: [] },
    { key: "دنیا", joins: [] },
  ],
  "another word follows": [
    { key: "زندگئ", joins: [], followed: false },
    { key: "زندگئ", joins: [], followed: true },
  ],
  "a mark": [
    { key: "عالم", joins: [], marks: [{ at: 2, mark: ZER }] },
    { key: "عالم", joins: [], marks: [{ at: 2, mark: ZABAR }] },
  ],
  "a mark's place": [
    { key: "ملک", joins: [], marks: [{ at: 0, mark: ZABAR }] },
    { key: "ملک", joins: [], marks: [{ at: 1, mark: ZABAR }] },
  ],
  "a typed ه": [
    { key: "پہل", joins: [], hehs: [] },
    { key: "پہل", joins: [], hehs: [1] },
  ],
};

describe("R-LEX-001: a remembered word", () => {
  for (const [what, [a, b]] of Object.entries(PAIRS))
    test(`${what} tells two words apart`, () => {
      const [first, second] = [a, b].map((w) => lookupImproved(built, w, SW, COSTS));
      // Without this the pair would show nothing.
      expect(first).not.toEqual(second);
      const look = rememberingLookup(built, null);
      for (const [w, plain] of [
        [a, first],
        [b, second],
        [a, first],
      ] as const)
        expect(look(w, SW, COSTS)).toEqual(plain!);
    });

  test("a place where two words were typed as one is part of the word", () => {
    const joined = { key: "دلربا", joins: [3] };
    const look = rememberingLookup(built, null);
    const alone = look({ ...joined, joins: [] }, SW, COSTS);
    // The answers may be equal, but one must not stand for the other.
    expect(look(joined, SW, COSTS)).not.toBe(alone);
  });

  // Each pair is asked in turn, with the plain lookup's answers proved to differ.
  const marked = { key: "عالم", joins: [], marks: [{ at: 2, mark: ZER }] };
  const derived = { key: "کرنے", joins: [] };
  const now = { sw: SW, costs: COSTS };
  for (const [what, word, other] of [
    ["switches", marked, { ...now, sw: { ...SW, typedMarks: false } }],
    ["costs", derived, { ...now, costs: { ...COSTS, derived: 7 } }],
  ] as const)
    test(`other ${what} are another answer`, () => {
      const plain = (c: typeof now) => lookupImproved(built, word, c.sw, c.costs);
      expect(plain(now)).not.toEqual(plain(other));
      const look = rememberingLookup(built, null);
      for (const c of [now, other, now]) expect(look(word, c.sw, c.costs)).toEqual(plain(c));
    });

  test("costs changed in place are other costs", () => {
    const look = rememberingLookup(built, null);
    const costs = { ...COSTS };
    look(derived, SW, costs);
    costs.derived = 7;
    expect(look(derived, SW, costs)).toEqual(lookupImproved(built, derived, SW, costs));
  });

  test("a word asked again is not looked up again, until more than the limit are kept", () => {
    const look = rememberingLookup(built, null, 2);
    const ask = (key: string) => look({ key, joins: [] }, { ...SW }, COSTS);
    const dil = ask("دل");
    expect(ask("دل")).toBe(dil);
    ask("دنیا");
    expect(ask("دل")).toBe(dil);
    ask("عالم");
    const again = ask("دل");
    expect(again).not.toBe(dil);
    expect(again).toEqual(dil);
  });
});
