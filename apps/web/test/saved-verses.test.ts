// SPDX-License-Identifier: GPL-2.0-only
// The verses put away on the start screen (#142): the newest twenty are kept,
// and a damaged store is dropped, not shown.
import { describe, expect, test } from "bun:test";
import { putAway, type Saved, savedVerses } from "../src/taqti/useEditor.ts";

const NONE = { fixes: [], everywhere: [] };
const verse = (...lines: string[]): Saved => ({ lines, pin: null, accepted: [], weights: NONE });

describe("#142: earlier work", () => {
  test("the last one put away is first, and a text is kept once", () => {
    const [a, b] = [verse("الف", "ب"), verse("ج")];
    expect(putAway([a], b)).toEqual([b, a]);
    // The same text again, with a bahr chosen since: the newer one.
    const pinned = { ...a, pin: "x" };
    expect(putAway([b, a], pinned)).toEqual([pinned, b]);
  });

  test("an empty verse is not kept", () => {
    const a = verse("الف");
    expect(putAway([a], verse("", "  "))).toEqual([a]);
  });

  test("twenty are kept, the oldest goes", () => {
    let all: Saved[] = [];
    for (let i = 0; i < 21; i++) all = putAway(all, verse(`مصرع ${i}`));
    expect(all).toHaveLength(20);
    expect(all[0]).toEqual(verse("مصرع 20"));
    expect(all.at(-1)).toEqual(verse("مصرع 1"));
  });

  test("what is stored comes back, without what is damaged", () => {
    const weights = { fixes: [["ب", [[0, "="]]]], everywhere: [["الف", "-="]] };
    const a = { lines: ["الف", "", "ب"], pin: "x", accepted: ["ب"], weights };
    expect(savedVerses(JSON.stringify([a])) as unknown).toEqual([a]);
    // Work put away before weights were kept.
    const { weights: _, ...old } = a;
    expect(savedVerses(JSON.stringify([old])) as unknown).toEqual([{ ...a, weights: NONE }]);
    expect(
      savedVerses(JSON.stringify([null, 3, {}, { lines: [1] }, { lines: [""] }, a])) as unknown,
    ).toEqual([a]);
    expect(savedVerses(JSON.stringify([{ lines: ["الف"], pin: 4, accepted: "x" }]))).toEqual([
      verse("الف"),
    ]);
    for (const bad of [null, "", "{", "{}", "3"]) expect(savedVerses(bad)).toEqual([]);
  });
});
