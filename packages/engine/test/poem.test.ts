// SPDX-License-Identifier: GPL-2.0-only
// R-POEM-010: the poem's metre from line results made by hand, so each rule
// of the choice is seen alone. Real poems: packages/data/test/poem.test.ts.

import { describe, expect, test } from "bun:test";
import { MAX_CANDIDATES, othersFirst } from "../src/api/islah.ts";
import { familiesOfMost } from "../src/api/poem.ts";
import {
  type Candidate,
  dominantMetre,
  type Level,
  type LineResult,
  type MetreMatchResult,
  poemResult,
} from "../src/index.ts";

const ORDER = new Map(["a1", "a2", "b1", "c1"].map((id, i) => [id, i]));

/** A line from `metre:cost` matches, cheapest first; a metre's family is its letter's first metre. */
const line = (matches: string, level?: Level): LineResult => ({
  input: matches,
  level: level ?? (matches === "" ? "noFit" : "fits"),
  margin: null,
  words: [],
  matches: matches
    .split(" ")
    .filter((m) => m !== "")
    .map((m): MetreMatchResult => {
      const [id = "", cost] = m.split(":");
      return {
        metreId: id,
        family: `${id[0]}1`,
        frequency: "common",
        variant: "base",
        path: null,
        weights: null,
        feet: null,
        spans: null,
        impliedIzafat: null,
        cost: Number(cost),
      };
    }),
  diagnostics: [],
  versions: { engine: "", lexicon: "", catalogue: "", g2p: null, config: "" },
  work: { states: 0, edges: 0, ops: 0 },
});
const choose = (...ls: LineResult[]) => dominantMetre(ls, ORDER);

describe("R-POEM-010: the metre of a poem", () => {
  test("the family most lines fit wins, even where another is cheaper on a line", () => {
    expect(choose(line("b1:0 a1:5"), line("a1:5"), line("a1:5"))).toEqual({
      metreId: "a1",
      family: "a1",
      margin: "clear",
    });
  });

  test("lines in different metres of one family count together", () => {
    const d = choose(line("a1:0"), line("a2:0"), line("a2:0"), line("b1:0"));
    // The poem is named by the metre most of its lines are in.
    expect(d).toEqual({ metreId: "a2", family: "a1", margin: "clear" });
    // Equal counts: the earlier in search order.
    expect(choose(line("a2:0"), line("a1:0"))?.metreId).toBe("a1");
    // A line that fits two metres of the family is one line, at its cheaper cost.
    const both = line("a1:0 a2:9 b1:5");
    expect(choose(both, both)).toEqual({ metreId: "a1", family: "a1", margin: "clear" });
    expect(choose(line("a1:0 a2:0 b1:0"), line("b1:0"), line("b1:0"), line("a1:0"))?.family).toBe(
      "b1",
    );
  });

  test("equal lines are settled by total cost, then search order; a small lead is close", () => {
    const pair = (b: number) => choose(line(`a1:0 b1:${b}`), line("a1:0 b1:0"));
    expect(pair(3)).toMatchObject({ family: "a1", margin: "close" });
    expect(pair(4)).toMatchObject({ family: "a1", margin: "clear" });
    expect(choose(line("b1:0 a1:1"), line("b1:0 a1:0"))?.family).toBe("b1");
    expect(choose(line("b1:0 a1:0"), line("b1:0 a1:0"))).toMatchObject({
      family: "a1",
      margin: "close",
    });
    // One line more is a clear lead at any cost.
    expect(choose(line("a1:9 b1:0"), line("a1:9 b1:0"), line("a1:9"))?.margin).toBe("clear");
  });

  test("two lines are not given a metre that both only fit at a strain", () => {
    // Each has its own metre; c1 would cost 3 more than the two apart.
    expect(choose(line("a1:0 c1:1"), line("b1:0 c1:2"))).toBeNull();
    expect(choose(line("a1:0 c1:1"), line("b1:0 c1:1"))?.family).toBe("c1");
    // The strain is over the lines' own cheapest, not the cost itself.
    expect(choose(line("c1:8"), line("c1:8"))?.family).toBe("c1");
    // A line that fits nothing or was not checked does not make it three.
    expect(choose(line("a1:0 c1:1"), line("b1:0 c1:2"), line(""))).toBeNull();
    expect(choose(line("a1:0 c1:1"), line("b1:0 c1:2"), line("", "notChecked"))).toBeNull();
    // A strained family does not stand in the way of one that two lines fit as they are.
    expect(choose(line("a1:0 c1:1"), line("b1:0 c1:2"), line("b1:9"))).toMatchObject({
      family: "b1",
      margin: "clear",
    });
    // Three lines that agree are evidence enough.
    expect(choose(line("a1:0 c1:4"), line("b1:0 c1:4"), line("c1:0"))?.family).toBe("c1");
  });

  test("more than half of the checked lines must fit it, and at least two", () => {
    expect(choose()).toBeNull();
    expect(choose(line("a1:0"))).toBeNull();
    expect(choose(line("a1:0"), line(""))).toBeNull();
    expect(choose(line("a1:0"), line("a1:0"), line(""), line(""))).toBeNull();
    expect(choose(line("a1:0"), line("a1:0"), line(""))?.family).toBe("a1");
    expect(choose(line(""), line(""))).toBeNull();
    // A line that was not checked says nothing either way.
    const not = line("", "notChecked");
    expect(choose(line("a1:0"), line("a1:0"), not, not, not)?.family).toBe("a1");
    expect(choose(line("a1:0"), not)).toBeNull();
    // One that is not sure has matches, and they count.
    expect(choose(line("a1:0", "notSure"), line("a1:0", "notSure"))?.family).toBe("a1");
  });

  test("outliers are the checked lines with no match in the family", () => {
    const ls = [
      line("a1:0"),
      line(""),
      line("", "notChecked"),
      line("b1:0 a2:7"),
      line("b1:0"),
      line("a1:0"),
    ];
    const r = poemResult(ls, ORDER, null);
    expect(r.dominant?.family).toBe("a1");
    expect(r.outliers).toEqual([1, 4]);
    expect(r.lines).toEqual(ls);
    expect(poemResult([line("a1:0"), line("b1:0")], ORDER, null)).toMatchObject({
      dominant: null,
      outliers: [],
    });
  });

  test("R-RNK-060: a pinned metre is the poem's, whatever its lines fit", () => {
    const r = poemResult([line(""), line("a1:0"), line("", "notChecked")], ORDER, {
      id: "a2",
      family: "a1",
    });
    expect(r.dominant).toEqual({ metreId: "a2", family: "a1", margin: "clear" });
    expect(r.outliers).toEqual([0]);
  });
});

describe("R-ISL-020: the metres the other lines fit", () => {
  test("every family the most lines fit, with what those lines cost in it", () => {
    // a2 is a's dearer form on the first line: a family costs its cheapest.
    expect(familiesOfMost([line("a1:1 a2:5 b1:3"), line("b1:2 a1:4 c1:6")])).toEqual([
      { family: "a1", cost: 5 },
      { family: "b1", cost: 5 },
    ]);
    expect(familiesOfMost([line("a1:1"), line("a1:1 b1:2"), line("b1:1 a1:2")])).toEqual([
      { family: "a1", cost: 4 },
    ]);
  });
  test("half the lines are not most of them, and a line not checked has no say", () => {
    expect(familiesOfMost([line("a1:1"), line("b1:1")])).toEqual([]);
    expect(familiesOfMost([line("a1:1"), line("")])).toEqual([]);
    expect(familiesOfMost([line("a1:1"), line("", "notChecked")])).toEqual([
      { family: "a1", cost: 1 },
    ]);
    expect(familiesOfMost([])).toEqual([]);
  });

  const near = (metreId: string, cost: number): Candidate => ({
    metreId,
    cost,
    edits: 1,
    variant: "base",
    path: [],
    weights: "",
    spans: [],
    impliedIzafat: null,
    alignment: [],
    read: "",
    feet: null,
    deviations: [],
    ties: [],
    typo: null,
    suggestions: [],
  });
  const ids = (cs: readonly Candidate[]): string[] => cs.map((c) => c.metreId);
  test("they go by the line's cost and the others' together, then the line's own nearest", () => {
    const own = [near("c1", 1), near("b1", 16), near("a1", 17)];
    const a = { others: 0, candidates: [near("a1", 17)] };
    const b = { others: 6, candidates: [near("b1", 16)] };
    // b is nearer to the line, a to the two lines.
    expect(ids(othersFirst([b, a], own))).toEqual(["a1", "b1", "c1"]);
    expect(ids(othersFirst([], own))).toEqual(["c1", "b1", "a1"]);
  });
  test("the list stays at its most, and the line's own nearest give way", () => {
    const own = Array.from({ length: MAX_CANDIDATES }, (_, i) => near(`c${i}`, i));
    const got = ids(othersFirst([{ others: 0, candidates: [near("a1", 99)] }], own));
    expect(got).toEqual(["a1", ...ids(own).slice(0, -1)]);
  });
});
