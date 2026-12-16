// SPDX-License-Identifier: GPL-2.0-only
// Ghazal metre accuracy (BM-ACC-02): counts worked out by hand. A scan here
// is just a metre ID, and a poem's choice is its first line's.

import { describe, expect, test } from "bun:test";
import { mixedPairs, poemAccuracy, type Truth } from "../src/eval/index.ts";

const families = new Map([
  ["r1", "r"],
  ["r2", "r"],
  ["h1", "h"],
]);
const choose = (ls: readonly string[]) =>
  ls[0] === "-" || ls[0] === undefined
    ? null
    : ({
        metreId: ls[0].replace("?", ""),
        family: "",
        margin: ls[0].endsWith("?") ? "close" : "clear",
      } as const);
/** Poems as `unit: scans`, every line labelled `metre`. */
const score = (poems: Record<string, string[]>, metre = "r1") => {
  const truth: Truth[] = [];
  const scans = new Map<string, string>();
  for (const [unit, ls] of Object.entries(poems))
    ls.forEach((s, i) => {
      truth.push({ id: `${unit}:${i}`, unit, metre });
      scans.set(`${unit}:${i}`, s);
    });
  return poemAccuracy(truth, scans, choose, families);
};

describe("BM-ACC-02: the metre chosen for a poem", () => {
  test("right is by family; close, wrong and none are counted apart", () => {
    const [whole] = score({ a: ["r1"], b: ["r2"], c: ["r2?"], d: ["h1?"], e: ["h1"], f: ["-"] });
    expect(whole).toEqual({
      size: null,
      poems: 6,
      right: 3,
      clearRight: 2,
      wrong: 2,
      none: 1,
      close: 2,
    });
  });

  test("excerpts are whole runs of lines within one poem", () => {
    const t = score({ a: ["r1", "x", "h1", "x", "r1"], b: ["r1"] });
    // a: r1 x | h1 x, its fifth line left out; b is too short.
    expect(t.find((x) => x.size === 2)).toMatchObject({ poems: 2, right: 1, wrong: 1 });
    expect(t.find((x) => x.size === 4)).toMatchObject({ poems: 1, right: 1 });
    expect(t.find((x) => x.size === 6)).toMatchObject({ poems: 0 });
  });

  test("mixed pairs: first lines of poems in different families, given a metre or not", () => {
    const truth: Truth[] = [
      { id: "a1", unit: "a", metre: "r1" },
      { id: "a2", unit: "a", metre: "r1" },
      { id: "b1", unit: "b", metre: "r2" },
      { id: "c1", unit: "c", metre: "h1" },
    ];
    const scans = new Map([
      ["a1", "r1"],
      ["a2", "h1"],
      ["b1", "-"],
      ["c1", "h1"],
    ]);
    // a with b is one family; a with c is given r1; b with c is given none.
    expect(mixedPairs(truth, scans, choose, families)).toEqual({ pairs: 2, given: 1 });
  });

  test("a missing scan, an unknown metre and a poem with two labels are errors", () => {
    const line = (id: string, metre: string): Truth => ({ id, unit: "p", metre });
    const run = (truth: Truth[], scans: [string, string][]) => () =>
      poemAccuracy(truth, new Map(scans), choose, families);
    expect(run([line("a", "r1")], [])).toThrow("no scan of line a");
    expect(run([line("a", "zz")], [["a", "r1"]])).toThrow("metre zz is not in the catalogue");
    expect(
      run(
        [line("a", "r1"), line("b", "h1")],
        [
          ["a", "r1"],
          ["b", "r1"],
        ],
      ),
    ).toThrow("poem p has two labels");
  });
});
