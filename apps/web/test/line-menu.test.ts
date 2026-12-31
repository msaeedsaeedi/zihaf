// SPDX-License-Identifier: GPL-2.0-only
// Misras put in where the user asks, and a sher of two at the end (#142).
import { describe, expect, test } from "bun:test";
import { withLine, withSher } from "../src/taqti/model.ts";

const doc = (lines: string[]) => ({ lines, ids: lines.map((_, i) => i) });
const line = (lines: string[], i: number, where: "above" | "below") => {
  const { doc: d, line: at } = withLine(doc(lines), i, where);
  return { lines: d.lines, line: at, ids: d.ids };
};
const sher = (lines: string[]) => {
  const { doc: d, line: at } = withSher(doc(lines));
  expect(new Set(d.ids).size).toBe(d.lines.length);
  return { lines: d.lines, line: at };
};

describe("#142: a misra is put in above or below another", () => {
  test("in its place, and the caret goes to it", () => {
    expect(line(["a", "b"], 1, "above")).toEqual({
      lines: ["a", "", "b"],
      line: 1,
      ids: [0, 2, 1],
    });
    expect(line(["a", "b"], 1, "below").lines).toEqual(["a", "b", ""]);
    expect(line(["a", "b"], 0, "above").lines).toEqual(["", "a", "b"]);
  });
  test("the space between two shers stays on the far side of it", () => {
    // And keeps its row, 1: only the new one is held open for writing.
    const lines = ["a", "", "", "b"];
    expect(line(["a", "", "b"], 0, "below")).toEqual({ lines, line: 1, ids: [0, 3, 1, 2] });
    expect(line(["a", "", "b"], 2, "above")).toEqual({ lines, line: 2, ids: [0, 1, 3, 2] });
  });
});

describe("#142: a new sher is two misras at the end", () => {
  test("after whole shers it needs no space: the page sets two and two apart", () => {
    expect(sher(["a", "b"])).toEqual({ lines: ["a", "b", "", ""], line: 2 });
  });
  test("after half a sher, or in a verse that has spaces, a space comes before it", () => {
    expect(sher(["a", "b", "c"])).toEqual({ lines: ["a", "b", "c", "", "", ""], line: 4 });
    expect(sher(["a", "b", "", "c", "d"])).toEqual({
      lines: ["a", "b", "", "c", "d", "", "", ""],
      line: 6,
    });
  });
  test("empty misras at the end are used, not added to, and an empty verse becomes one sher", () => {
    expect(sher(["a", "b", "", ""])).toEqual({ lines: ["a", "b", "", ""], line: 2 });
    expect(sher([""])).toEqual({ lines: ["", ""], line: 0 });
  });
});
