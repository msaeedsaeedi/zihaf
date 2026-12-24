// SPDX-License-Identifier: GPL-2.0-only
// The poem at a glance (#142): which dash the pointer is at, and the keys of its list.
import { describe, expect, test } from "bun:test";
import { nearest, rowAfter } from "../src/taqti/Rail.tsx";

describe("#142: the rail", () => {
  test("the dash nearest to the pointer, whichever way the dashes run", () => {
    expect(nearest([10, 20, 30], 24)).toBe(1);
    // Right to left on a phone.
    expect(nearest([300, 200, 100], 110)).toBe(2);
    expect(nearest([10, 20, 30], -500)).toBe(0);
    expect(nearest([10, 20, 30], 500)).toBe(2);
    expect(nearest([], 5)).toBe(-1);
    // A misra that is not on the page has no place.
    expect(nearest([Infinity, 40], 0)).toBe(1);
  });
  test("the keys stop at both ends, and others are left alone", () => {
    expect(rowAfter("ArrowDown", 0, 3)).toBe(1);
    expect(rowAfter("ArrowDown", 2, 3)).toBe(2);
    expect(rowAfter("ArrowUp", 0, 3)).toBe(0);
    expect(rowAfter("Home", 2, 3)).toBe(0);
    expect(rowAfter("End", 0, 3)).toBe(2);
    expect(rowAfter("a", 0, 3)).toBeNull();
    expect(rowAfter("ArrowDown", 0, 0)).toBeNull();
  });
});
