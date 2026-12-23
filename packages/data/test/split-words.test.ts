// SPDX-License-Identifier: GPL-2.0-only
// The measurement of R-LEX-030, on an engine made up for it: what is counted
// is known by hand.
import { expect, test } from "bun:test";
import type { Engine } from "@zihaf/engine";
import { scoreSplits, splitsReport } from "../src/generated/split-words.ts";

const words = new Set(["دل", "کس", "مشت", "اک", "مشتاق"]);
const has = (k: string): boolean => words.has(k);
/** Matches family f first on a line with دلکس, second on one with مشتاک, never else. */
const seen: string[] = [];
const engine = {
  scanLine: (text: string) => {
    seen.push(text);
    const families = text.includes("دلکس") ? ["f", "g"] : text.includes("مشتاک") ? ["g", "f"] : [];
    return { matches: families.map((family) => ({ family })) };
  },
} as unknown as Engine;

test("R-LEX-030: two words run together, and slips that can be cut, are made and counted", () => {
  const s = scoreSplits(
    engine,
    has,
    [
      { text: "دل کس", family: "f" },
      { text: "مشتاق", family: "f" },
      { text: "و", family: "f" },
    ],
    "t",
  );
  expect(s.joined).toEqual({ lines: 1, fits: 1, first: 1 });
  // Of مشتاق only ق to ک leaves a word with a cut.
  expect(s.sounds).toEqual({ lines: 1, fits: 1, first: 0 });
  expect(s.dots).toEqual({ lines: 0, fits: 0, first: 0 });
  expect(seen).toEqual(["دلکس", "مشتاک"]);
  const report = splitsReport(s).join("\n");
  expect(report).toContain("| Two words typed as one | 1 | 100.0% | 100.0% |");
  expect(report).toContain("| A letter of the same sound | 1 | 100.0% | 0.0% |");
  expect(report).toContain("| A letter with the wrong dots | 0 | – | – |");
});
