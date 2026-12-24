// SPDX-License-Identifier: GPL-2.0-only
// #142: the parts of the writing view's measures that need no browser.
import { describe, expect, test } from "bun:test";
import { changes, counted, smaller } from "../perf/ui.ts";

const seen = (...texts: string[]) => texts.map((text, at) => ({ at, text }));

describe("#142: the writing view's measures", () => {
  test("the state it starts in is no change; going empty and coming back are two", () => {
    expect(changes([])).toBe(0);
    expect(changes(seen("fits"))).toBe(0);
    expect(changes(seen("", "fits", "", "fits"))).toBe(3);
    expect(changes(seen("fits", "fits", "broken"))).toBe(1);
  });

  test("changes are split at the pause; a watch that saw no result is an error, not 0", () => {
    const all = seen("", "guessed", "fits", "broken");
    expect(counted(all.slice(0, 3), all)).toEqual({ whileTyping: 2, afterPause: 1 });
    expect(() => counted(seen(""), seen(""))).toThrow("never showed a result");
    expect(() => counted([], [])).toThrow("never showed a result");
  });

  test("a control is too small by either side, and not at the limit itself", () => {
    const box = (width: number, height: number) => ({ name: `${width}x${height}`, width, height });
    const names = (least: number) =>
      smaller([box(24, 24), box(23, 60), box(60, 23), box(44, 44)], least).map((b) => b.name);
    expect(names(24)).toEqual(["23x60", "60x23"]);
    expect(names(44)).toEqual(["24x24", "23x60", "60x23"]);
  });
});
