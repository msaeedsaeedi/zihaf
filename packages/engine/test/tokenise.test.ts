// SPDX-License-Identifier: GPL-2.0-only
// WP-ENG-01: tokenisation (R-TOK-*, R-NRM-017, R-NRM-040). Test names carry
// the rule ID.

import { describe, expect, test } from "bun:test";
import * as fc from "fast-check";
import { lexiconKey, MAX_WORDS, normalise, tokenise } from "../src/internal.ts";
import { SEED, urduText } from "./text-arbitraries.ts";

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
  test(`FR-TAQ-05 / R-NRM-040: adding vowel marks after letters never changes the keys (${RUNS} runs)`, async () => {
    await fc.assert(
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
      { numRuns: RUNS, seed: SEED },
    );
  });
  test(`tokens are ordered, disjoint and inside the input; keys have no marks (${RUNS} runs)`, async () => {
    await fc.assert(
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
      { numRuns: RUNS, seed: SEED },
    );
  });
  test("tokenising normalised text gives the same keys", async () => {
    await fc.assert(
      fc.property(urduText, (s) => {
        expect(tokenise(s).tokens.map((t) => t.key)).toEqual(
          tokenise(
            tokenise(s)
              .tokens.map((t) => t.text)
              .join(" "),
          ).tokens.map((t) => t.key),
        );
      }),
      { numRuns: RUNS, seed: SEED },
    );
  });
  test(`lexiconKey agrees with the tokeniser on single words (${RUNS} runs)`, async () => {
    await fc.assert(
      fc.property(urduText, (s) => {
        const words = tokenise(s).tokens.filter((t) => t.scan);
        for (const w of words) expect(lexiconKey(w.text)).toBe(w.key);
      }),
      { numRuns: RUNS, seed: SEED },
    );
  });
});

// Added after the MS-1 test review: exact values, each derived from the
// rule text, App. C or Unicode, not from the implementation.
describe("tokenise: exact values (MS-1 review)", () => {
  test("R-TOK-031: only ھ, ں and ق are stray; و and other one-letter words are kept", () => {
    expect(keys("دل و جان")).toEqual(["دل", "و", "جان"]);
    expect(keys("ک ہ ے ی ا")).toEqual(["ک", "ہ", "ے", "ی", "ا"]);
  });
  test("R-TOK-040: digits and Latin text do not count towards the word budget", () => {
    const line = `${Array(MAX_WORDS).fill(DIL).join(" ")} 12 abc`;
    const r = tokenise(line);
    expect(r.scan).toBe(true);
    expect(codes(line).filter((c) => c.endsWith("tok.line_too_long"))).toEqual([]);
  });
  test("R-NRM-040: superscript alef and tanwin are kept as constraints (App. C: U+064B–U+065F, U+0670)", () => {
    // موسیٰ: م و س ی + U+0670 on the fourth letter.
    expect(tokenise("موسیٰ").tokens[0]).toMatchObject({ key: "موسی", marks: [{ at: 3, mark: "ٰ" }] });
    // فوراً: tanwin fathatan U+064B, the lower end of the range, on the alef.
    expect(tokenise("فوراً").tokens[0]).toMatchObject({ key: "فورا", marks: [{ at: 3, mark: "ً" }] });
    // U+065F, the upper end of the range.
    expect(tokenise("دٟل").tokens[0]).toMatchObject({ key: "دل", marks: [{ at: 0, mark: "ٟ" }] });
    for (const s of ["موسیٰ", "فوراً", "دٟل"]) expect(tokenise(s).diagnostics).toEqual([]);
  });
  test("R-NRM-040: a mark just outside the range is ignored and reported", () => {
    // U+06E1 is a combining mark (Mn) outside U+064B–U+065F and U+0670.
    const r = tokenise("دلۡ");
    expect(r.tokens[0]?.marks).toEqual([]);
    // The cluster ل + mark is input [1, 3) (normalise maps a cluster as a whole).
    expect(r.diagnostics).toEqual([
      { code: "nrm.mark_ignored", rule: "R-NRM-040", from: 1, to: 3 },
    ]);
  });
  test("R-TOK-010: a doubled ZWNJ marks one boundary; a leading or trailing one joins nothing", () => {
    expect(tokenise("دل‌‌نشیں").tokens[0]).toMatchObject({ key: "دلنشیں", joins: [2] });
    expect(tokenise("‌دل").tokens[0]).toMatchObject({ key: "دل", joins: [] });
    expect(tokenise("دل‌").tokens[0]).toMatchObject({ key: "دل", joins: [] });
  });
  test("diagnostics carry the exact input range (UTF-16 offsets)", () => {
    expect(tokenise("۲دل").diagnostics).toEqual([
      { code: "tok.not_scanned", rule: "R-TOK-030", from: 0, to: 1 },
    ]);
    expect(tokenise("دل abc").diagnostics).toEqual([
      { code: "tok.not_scanned", rule: "R-TOK-030", from: 3, to: 6 },
    ]);
    // 121 words of 2 letters and 120 spaces: 362 code units.
    const long = Array(MAX_WORDS + 1)
      .fill(DIL)
      .join(" ");
    expect(long.length).toBe(362);
    expect(tokenise(long).diagnostics).toEqual([
      { code: "tok.line_too_long", rule: "R-TOK-040", from: 0, to: 362 },
    ]);
    expect(tokenise("دل ں").diagnostics).toEqual([
      { code: "tok.stray_dropped", rule: "R-TOK-031", from: 3, to: 4 },
    ]);
    expect(tokenise("َدل").diagnostics).toEqual([
      { code: "nrm.orphan_mark", rule: "R-NRM-040", from: 0, to: 1 },
    ]);
  });
  test("diagnostics from both stages are ordered by position", () => {
    // tok.not_scanned at [0, 3) comes before the normaliser's ه at [5, 6).
    expect(tokenise("abc پهر").diagnostics).toEqual([
      { code: "tok.not_scanned", rule: "R-TOK-030", from: 0, to: 3 },
      { code: "nrm.heh_aspirate", rule: "R-NRM-013", from: 5, to: 6 },
    ]);
  });
});
