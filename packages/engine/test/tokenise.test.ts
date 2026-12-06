// SPDX-License-Identifier: GPL-2.0-only
// WP-ENG-01: tokenisation (R-TOK-*, R-NRM-017, R-NRM-040). Test names carry
// the rule ID.

import { describe, expect, test } from "bun:test";
import fc from "fast-check";
import { lexiconKey, MAX_WORDS, normalise, tokenise } from "../src/index.ts";
import { urduText } from "./text-arbitraries.ts";

// Vowel marks only: hamza above or below and madda can form a new letter
// under NFC (\u0626, \u0622, \u06C2, \u0624), which is a different key.
const VOWEL_MARKS = Array.from(
  "\u064B\u064C\u064D\u064E\u064F\u0650\u0651\u0652\u0656\u0657\u0658\u0670",
);

const RUNS = 10_000;
const keys = (s: string): string[] =>
  tokenise(s)
    .tokens.filter((t) => t.scan)
    .map((t) => t.key);
const codes = (s: string): string[] => tokenise(s).diagnostics.map((d) => `${d.rule} ${d.code}`);

const DIL = "دل"; // دل
const JAN = "جان"; // جان

describe("tokenise: separators", () => {
  test("R-TOK-020: Urdu punctuation separates tokens", () => {
    expect(keys(`${DIL}،${JAN}`)).toEqual([DIL, JAN]);
    expect(keys(`${DIL}؟ ${JAN}۔`)).toEqual([DIL, JAN]);
    expect(keys(`${DIL}؛${JAN}`)).toEqual([DIL, JAN]);
  });
  test("R-TOK-021: ASCII punctuation, quotes and dashes separate tokens", () => {
    expect(keys(`${DIL}-${JAN}`)).toEqual([DIL, JAN]);
    expect(keys(`“${DIL}”–${JAN}!`)).toEqual([DIL, JAN]);
    expect(keys(`"${DIL}",(${JAN})`)).toEqual([DIL, JAN]);
  });
  test("R-TOK-010: ZWNJ joins a token and marks a boundary in its key", () => {
    const t = tokenise(`${DIL}‌نشیں`).tokens;
    expect(t).toHaveLength(1);
    expect(t[0]?.key).toBe(`${DIL}نشیں`);
    expect(t[0]?.joins).toEqual([2]);
    expect(tokenise(`${DIL}‌`).tokens[0]?.joins).toEqual([]);
  });
});

describe("tokenise: what is scanned", () => {
  test("R-TOK-030: digits and Latin text are kept but not scanned", () => {
    const r = tokenise(`۲${DIL} abc 12`);
    expect(r.tokens.map((t) => [t.text, t.scan])).toEqual([
      ["۲", false],
      [DIL, true],
      ["abc", false],
      ["12", false],
    ]);
    expect(codes(`۲${DIL}`)).toEqual(["R-TOK-030 tok.not_scanned"]);
  });
  test("R-TOK-031: a lone ھ, ں or ق is dropped and reported", () => {
    expect(keys(`${DIL} ں ق ھ`)).toEqual([DIL]);
    expect(codes(`${DIL} ں ق ھ`)).toEqual([
      "R-TOK-031 tok.stray_dropped",
      "R-TOK-031 tok.stray_dropped",
      "R-TOK-031 tok.stray_dropped",
    ]);
  });
  test("R-NRM-034: a token of honorific ligatures vanishes", () => {
    expect(keys("محمد ﷺ")).toEqual(["محمد"]);
  });
  test("R-TOK-040: a line over the word budget is reported and not scanned", () => {
    const long = Array.from({ length: MAX_WORDS + 1 }, () => DIL).join(" ");
    expect(tokenise(long).scan).toBe(false);
    expect(codes(long)).toEqual(["R-TOK-040 tok.line_too_long"]);
    expect(tokenise(Array.from({ length: MAX_WORDS }, () => DIL).join(" ")).scan).toBe(true);
  });
});

describe("tokenise: keys and marks", () => {
  test("R-NRM-040: diacritics leave the key and become constraints at their letter", () => {
    const t = tokenise("دِل").tokens[0];
    expect(t?.key).toBe(DIL);
    expect(t?.marks).toEqual([{ at: 0, mark: "ِ" }]);
    expect(t?.text).toBe("دِل");
  });
  test("R-NRM-040: a mark with no letter before it is reported", () => {
    expect(codes(`ِ${DIL}`)).toEqual(["R-NRM-040 nrm.orphan_mark"]);
    expect(keys(`ِ${DIL}`)).toEqual([DIL]);
  });
  test("R-NRM-040: a combining mark outside the diacritic range is ignored and reported", () => {
    expect(codes(`${DIL}ۡ`)).toEqual(["R-NRM-040 nrm.mark_ignored"]);
  });
  test("R-NRM-017: ۓ folds to ئے in the key only", () => {
    const t = tokenise("جاۓ").tokens[0];
    expect(t?.key).toBe("جائے");
    expect(t?.text).toBe("جاۓ");
    expect(keys("جاۓ")).toEqual(["جائے"]);
  });
  test("offsets point at the original input", () => {
    const input = `‏${DIL}ـ،  ${JAN}`;
    const t = tokenise(input).tokens;
    expect(t.map((x) => input.slice(x.from, x.to))).toEqual([DIL, JAN]);
  });
});

describe("tokenise: properties", () => {
  test(`FR-TAQ-05 / R-NRM-040: adding vowel marks after letters never changes the keys (${RUNS} runs)`, () => {
    fc.assert(
      fc.property(
        urduText,
        fc.array(fc.tuple(fc.nat(), fc.constantFrom(...VOWEL_MARKS))),
        (raw, adds) => {
          // Start from normalised text: in raw text a removed tatweel can sit
          // between a letter and its madda, and an inserted mark would then
          // block their composition into a new letter.
          const s = normalise(raw).text;
          const before = keys(s);
          let t = s;
          for (const [pos, mark] of adds) {
            const cps = Array.from(t);
            const i = cps.length === 0 ? 0 : pos % cps.length;
            if (!/[\p{Script=Arabic}&&\p{L}]/v.test(cps[i] ?? "")) continue;
            // After the letter's own marks: a mark inserted between ا and a
            // hamza below would block their NFC composition into a new letter.
            let j = i + 1;
            while (j < cps.length && /\p{M}/u.test(cps[j] ?? "")) j++;
            cps.splice(j, 0, mark);
            t = cps.join("");
          }
          expect(keys(t)).toEqual(before);
        },
      ),
      { numRuns: RUNS },
    );
  });
  test(`tokens are ordered, disjoint and inside the input; keys have no marks (${RUNS} runs)`, () => {
    fc.assert(
      fc.property(urduText, (s) => {
        const r = tokenise(s);
        let last = 0;
        for (const t of r.tokens) {
          expect(last <= t.from && t.from < t.to && t.to <= s.length).toBe(true);
          last = t.to;
          expect(/[\p{M}‌]/u.test(t.key)).toBe(false);
          for (const m of t.marks) expect(m.at >= 0 && m.at < t.key.length).toBe(true);
        }
      }),
      { numRuns: RUNS },
    );
  });
  test("tokenising normalised text gives the same keys", () => {
    fc.assert(
      fc.property(urduText, (s) => {
        expect(tokenise(s).tokens.map((t) => t.key)).toEqual(
          tokenise(
            tokenise(s)
              .tokens.map((t) => t.text)
              .join(" "),
          ).tokens.map((t) => t.key),
        );
      }),
      { numRuns: RUNS },
    );
  });
  test(`lexiconKey agrees with the tokeniser on single words (${RUNS} runs)`, () => {
    fc.assert(
      fc.property(urduText, (s) => {
        const words = tokenise(s).tokens.filter((t) => t.scan);
        for (const w of words) expect(lexiconKey(w.text)).toBe(w.key);
      }),
      { numRuns: RUNS },
    );
  });
});
