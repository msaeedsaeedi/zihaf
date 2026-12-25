// SPDX-License-Identifier: GPL-2.0-only
// The misras that miss come first (ADR-042): the rail's dashes, where its
// pointer lands, and what folds away.
import { describe, expect, test } from "bun:test";
import {
  aimed,
  dashes,
  endsOf,
  few,
  type Fold,
  foldAway,
  outOfSight,
  reopened,
  sherOf,
} from "../src/taqti/misses.ts";
import type { Kind } from "../src/taqti/Verdict.tsx";

const fits = (n: number): Kind[] => Array.from({ length: n }, () => "fits");
const withMiss = (n: number, ...at: number[]): Kind[] =>
  fits(n).map((k, i) => (at.includes(i) ? "broken" : k));

describe("ADR-042: the rail's dashes", () => {
  test("a dash for each misra while there is room", () => {
    expect(dashes(["fits", "broken", "ok"], 100)).toEqual([
      { from: 0, to: 1, kind: "fits", missing: 0 },
      { from: 1, to: 2, kind: "broken", missing: 1 },
      { from: 2, to: 3, kind: "ok", missing: 0 },
    ]);
  });
  test("never more than there is room for, and every misra is in one dash", () => {
    for (const [n, most] of [
      [1000, 134.9],
      [1000, 1],
      [135, 134],
      [2, 0],
    ] as const) {
      const ds = dashes(fits(n), most);
      expect(ds.length).toBe(Math.max(1, Math.floor(most)));
      expect(
        ds.flatMap((d) => Array.from({ length: d.to - d.from }, (_, k) => d.from + k)),
      ).toEqual(Array.from({ length: n }, (_, i) => i));
    }
    expect(dashes([], 10)).toEqual([]);
  });
  test("one miss among many still shows, with how many there are", () => {
    expect(dashes(withMiss(1000, 503), 100).filter((d) => d.kind === "broken")).toEqual([
      { from: 500, to: 510, kind: "broken", missing: 0.1 },
    ]);
    expect(dashes(["fits", "notSure", "ok", "pending"], 1)[0]?.kind).toBe("notSure");
  });
});

describe("ADR-042: the pointer goes to a miss near it", () => {
  test("a miss in reach wins over the misra under the pointer; the nearer of two wins", () => {
    const poem = withMiss(100, 20, 24);
    expect(aimed(0.185, poem, 3)).toBe(20);
    expect(aimed(0.235, poem, 3)).toBe(24);
    expect(aimed(0.5, poem, 3)).toBe(50);
    expect(aimed(0.165, poem, 3)).toBe(16);
  });
  test("the ends, past the ends, and no misras", () => {
    expect([aimed(0, fits(5), 1), aimed(1, fits(5), 1)]).toEqual([0, 4]);
    expect([aimed(-3, fits(5), 1), aimed(9, fits(5), 1)]).toEqual([0, 4]);
    expect(aimed(0.5, [], 1)).toBe(-1);
  });
  test("a misra beside a miss can still be reached when the dashes are apart", () => {
    // 12 px a misra and a reach of 7 px.
    expect(aimed(1.5 / 3, withMiss(3, 0), 7 / 12)).toBe(1);
    // Just past the edge between the two, the miss still wins.
    expect(aimed(1.05 / 3, withMiss(3, 0), 7 / 12)).toBe(0);
    expect(aimed(1.05 / 3, withMiss(3, 0), 0)).toBe(1);
  });
});

/** `x` misses; a space is a blank line. */
const poem = (marks: string): Fold[] =>
  Array.from(marks, (m, id) => ({ id, text: m === " " ? "" : `misra ${id}`, miss: m === "x" }));
const seen = (lines: readonly Fold[], away: readonly boolean[]): number[] =>
  lines.flatMap((l, i) => (away[i] ? [] : [l.id]));

describe("ADR-042: only the shers with a miss", () => {
  test("a miss keeps its whole sher, whichever misra it is", () => {
    const lines = poem("..x....x");
    expect(seen(lines, outOfSight(lines, foldAway(lines), -1))).toEqual([2, 3, 6, 7]);
  });
  test("shers are counted anew after a blank line, and a lone misra is one", () => {
    const lines = poem("... x. ..");
    expect(seen(lines, outOfSight(lines, foldAway(lines), -1))).toEqual([4, 5]);
    expect(sherOf(lines, 2)).toEqual([2]);
    expect(sherOf(lines, 4)).toEqual([4, 5]);
    expect(sherOf(lines, 3)).toEqual([]);
  });
  test("a mended misra stays; a folded one comes back when it changes or its sher misses", () => {
    const before = poem("x.......");
    const folded = foldAway(before);
    const mended = before.map((l) => ({ ...l, miss: false }));
    expect(seen(mended, outOfSight(mended, folded, -1))).toEqual([0, 1]);
    const changed = mended.map((l) => (l.id === 4 ? { ...l, text: "other" } : l));
    expect(seen(changed, outOfSight(changed, folded, -1))).toEqual([0, 1, 4]);
    const missed = mended.map((l) => (l.id === 7 ? { ...l, miss: true } : l));
    expect(seen(missed, outOfSight(missed, folded, -1))).toEqual([0, 1, 6, 7]);
  });
  test("a new misra is never out of sight, nor a blank line that is written in or last", () => {
    const lines = poem(".. .. ");
    const folded = foldAway(lines);
    expect(seen(lines, outOfSight(lines, folded, -1))).toEqual([5]);
    expect(seen(lines, outOfSight(lines, folded, 2))).toEqual([2, 5]);
    const more = [...lines, { id: 9, text: "new", miss: false }];
    expect(seen(more, outOfSight(more, folded, -1))).toEqual([9]);
  });
  test("a sher that is opened stays open, and the others stay folded", () => {
    const lines = poem("x.....");
    const folded = reopened(foldAway(lines), sherOf(lines, 3));
    expect(seen(lines, outOfSight(lines, folded, -1))).toEqual([0, 1, 2, 3]);
  });
  test("a fold opens two shers from either end, each whole", () => {
    const lines = poem("x............x");
    expect(few(lines, 2, 12, "start")).toEqual([2, 3, 4, 5]);
    expect(few(lines, 2, 12, "end")).toEqual([8, 9, 10, 11]);
    // A lone misra before a blank line: the sher that the fourth begins comes whole.
    const uneven = poem("... ....... ");
    expect(few(uneven, 0, 11, "start")).toEqual([0, 1, 2, 4, 5]);
    expect(few(uneven, 0, 11, "end")).toEqual([6, 7, 8, 9, 10]);
  });
  test("a fold opens from the ends that have a sher beside them, and always from one", () => {
    const lines = poem("..............");
    expect(endsOf(lines, 2, 12)).toEqual(["start", "end"]);
    expect(endsOf(lines, 0, 12)).toEqual(["end"]);
    expect(endsOf(lines, 2, 14)).toEqual(["start"]);
    // All of it opens with one press.
    expect(endsOf(lines, 2, 6)).toEqual(["start"]);
    expect(endsOf(lines, 0, 14)).toEqual(["start"]);
  });
  test("a fold of five misras or fewer opens at once", () => {
    const lines = poem("x.. ...x");
    expect(few(lines, 2, 6, "start")).toEqual([2, 4, 5]);
    expect(few(poem("....."), 0, 5, "end")).toEqual([0, 1, 2, 3, 4]);
    expect(few(poem("......"), 0, 6, "end")).toEqual([2, 3, 4, 5]);
  });
  test("nothing is folded: all is in sight", () => {
    const lines = poem("x. ..");
    expect(outOfSight(lines, null, -1)).toEqual([false, false, false, false, false]);
  });
});
