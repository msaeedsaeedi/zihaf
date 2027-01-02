// SPDX-License-Identifier: GPL-2.0-only
// Random Urdu-like text for the stage 1–2 property tests: letters, Arabic
// look-alikes, diacritics, removed characters, ZWNJ, punctuation, digits,
// Latin and spaces, weighted towards letters.

import * as fc from "fast-check";

/** A fixed seed makes every run check the same cases; set FC_SEED to explore others. */
export const SEED = Number(process.env["FC_SEED"] ?? 20261206);

const LETTERS = Array.from("اآبپتٹثجچحخدڈذرڑزژسشصضطظعغفقکگلمنںوہھءیےئؤۂۓ");
const LOOKALIKE = Array.from("يىكهۀةەأإ");
export const DIACRITICS = Array.from("ًٌٍَُِّْٰٕٖٓٔٗ٘");
const REMOVED = Array.from("ـ​‍﻿‎‏؜ؐؑؒؓؔﷺ﷽");
const OTHER = Array.from("‌،؛؟۔؎,.!?-\"'()‘’“”–۱۲١٢129abcXYZé́");

const pick = (xs: string[]): fc.Arbitrary<string> => fc.constantFrom(...xs);

export const urduChar = fc.oneof(
  { arbitrary: pick(LETTERS), weight: 12 },
  { arbitrary: pick(LOOKALIKE), weight: 2 },
  { arbitrary: pick(DIACRITICS), weight: 4 },
  { arbitrary: pick(REMOVED), weight: 1 },
  { arbitrary: pick(OTHER), weight: 2 },
  { arbitrary: fc.constant(" "), weight: 4 },
);

export const urduText = fc.array(urduChar, { maxLength: 40 }).map((cs) => cs.join(""));
