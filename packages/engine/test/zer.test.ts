// SPDX-License-Identifier: GPL-2.0-only
// R-ISL-050 on results made by hand: which lines get a hint, and how a word
// is spelt with its mark. The rule on real verse: packages/data/test/missing-zer.test.ts.
import { describe, expect, test } from "bun:test";
import { improvedLattice } from "../src/lattice/improved.ts";
import { type ImpliedMatch, marked, mayLackZer, missingZer } from "../src/api/zer.ts";
import type { PoemResult } from "../src/api/result.ts";

type Line = PoemResult["lines"][number];
const ORDER = new Map([
  ["a", 0],
  ["b", 1],
]);
const fit = (id: string, cost = 0) => ({ metreId: id, family: id, cost });
const line = (input: string, matches: ReturnType<typeof fit>[], level = "noFit"): Line =>
  ({
    input,
    level: matches.length > 0 ? "fits" : level,
    matches,
    words: [{ surface: input, span: { start: 0, end: input.length } }],
  }) as unknown as Line;
const poem = (lines: Line[], dominant: PoemResult["dominant"], outliers: number[]): PoemResult => ({
  lines,
  dominant,
  free: null,
  outliers,
  missingZer: null,
});
const marks = (id: string, n: number, cost = 8): ImpliedMatch => ({
  ...fit(id, cost),
  missing: n === 0 ? [] : [{ word: 0, spelling: "دلِ" }],
});

describe("R-ISL-050: which lines get a hint", () => {
  test("R-ISL-050: with a metre, only its outliers are read, and only for its family", () => {
    const p = poem(
      [line("دل", [fit("a")]), line("دل", []), line("دل", [])],
      { metreId: "a", family: "a", margin: "clear" },
      [1, 2],
    );
    const asked: number[] = [];
    const r = missingZer(
      p,
      (i) => {
        asked.push(i);
        return i === 1 ? [marks("b", 1), marks("a", 1, 9)] : [marks("b", 1)];
      },
      ORDER,
    );
    expect(asked).toEqual([1, 2]);
    expect(r).toEqual({
      metreId: "a",
      family: "a",
      lines: [null, { words: [{ word: 0, spelling: "دلِ" }], text: "دلِ" }, null],
    });
  });

  test("R-ISL-050: a line in the metre with no mark needs none", () => {
    const p = poem([line("دل", [])], { metreId: "a", family: "a", margin: "clear" }, [0]);
    expect(missingZer(p, () => [marks("a", 0)], ORDER)).toBeNull();
  });

  test("R-ISL-050: without a metre, the one the marks give must be clear", () => {
    const bare = poem([line("دل", []), line("دل", []), line("دل", [], "notChecked")], null, []);
    const asked: number[] = [];
    const clear = missingZer(
      bare,
      (i) => {
        asked.push(i);
        return [marks("a", 1)];
      },
      ORDER,
    );
    expect(clear?.metreId).toBe("a");
    expect(clear?.lines.map((l) => l !== null)).toEqual([true, true, false]);
    // A line not checked is not read, and each other one once.
    expect(asked).toEqual([0, 1]);
    // Two metres as good as each other: nothing is said.
    expect(missingZer(bare, () => [marks("a", 1), marks("b", 1)], ORDER)).toBeNull();
    expect(missingZer(bare, () => [], ORDER)).toBeNull();
  });

  test("R-ISL-050: without a metre, a line that fits as typed gets no hint", () => {
    const p = poem([line("دل", [fit("a")]), line("دل", [])], null, []);
    // Even if a mark would make the line cheaper to read.
    const r = missingZer(p, () => [marks("a", 1)], ORDER);
    expect(r?.lines.map((l) => l !== null)).toEqual([false, true]);
  });
});

describe("R-ISL-050: a word with its mark", () => {
  test("R-ISL-050: hamza on a silent ہ, zer on any other letter", () => {
    expect(marked("قطرہ", "قطرہ", "=x")).toBe("قطرۂ");
    expect(marked("شوخی", "شوخی", "=x")).toBe("شوخیِ");
    expect(marked("دل", "دل", "=")).toBe("دلِ");
    // Sounded: by the weight, after ا in either reading, and in two letters.
    expect(marked("شکوہ", "شکوہ", "-=-")).toBe("شکوہِ");
    expect(marked("راہ", "راہ", "=-")).toBe("راہِ");
    expect(marked("راہ", "راہ", "x")).toBe("راہِ");
    expect(marked("تہ", "تہ", "x")).toBe("تہِ");
    // An Arabic keyboard's ه, U+0647, is the same letter.
    expect(marked("\u0633\u06CC\u0646\u0647", "سینہ", "=x")).toBe("سینۂ");
    // A typed vowel is not a letter.
    expect(marked("دَہ", "دہ", "x")).toBe("دَہِ");
  });
});

describe("R-ISL-050: which words may lack a mark", () => {
  test("R-ISL-050: by the last letter as typed", () => {
    // Every word is Persian here, so only the letter decides.
    const lex = { readings: () => [{ languages: ["persian"] }] } as unknown as Parameters<
      typeof mayLackZer
    >[0];
    const takes = (word: string): boolean | undefined =>
      mayLackZer(lex, {
        input: `${word} وطن`,
        words: [
          { surface: word, key: word, span: { start: 0, end: word.length } },
          { surface: "وطن", key: "وطن", span: { start: word.length + 1, end: word.length + 4 } },
        ] as unknown as Line["words"],
      })[0];
    for (const c of "بپتثجحخدرزسشصضطظعغفقکگلمنہھیء")
      expect([c, takes(`حب${c}`)]).toEqual([c, true]);
    for (const c of [...Array.from("اآوےۓںؤئۂ"), "بِ", "ۂ", "بّ"])
      expect([c, takes(`حب${c}`)]).toEqual([c, false]);
  });
});

describe("R-ISL-050: the added edges", () => {
  const words = ["دل", "ناداں"].map((word) => ({
    word,
    readings: [{ code: "=", cost: 3, rules: [] }],
  })) as unknown as Parameters<typeof improvedLattice>[0];
  const cost = (edges: ReturnType<typeof improvedLattice>[number]) =>
    edges.filter((e) => e.rules.includes("R-ISL-050")).map((e) => e.cost);

  test("R-ISL-050: only where asked, never on the last word, on top of the reading's cost", () => {
    const off = improvedLattice(words);
    expect(off.flatMap(cost)).toEqual([]);
    const on = improvedLattice(words, undefined, [true, true]);
    expect(cost(on[0] ?? []).length).toBeGreaterThan(0);
    // The short zer, and the long one a licence dearer (R-CRW-010).
    expect(cost(on[0] ?? [])).toEqual([11, 12]);
    expect(cost(on[1] ?? [])).toEqual([]);
    // The plain reading stays, as it was.
    expect(on[0]?.filter((e) => !e.rules.includes("R-ISL-050"))).toEqual(off[0] ?? []);
  });
});
