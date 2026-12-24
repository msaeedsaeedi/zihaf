// SPDX-License-Identifier: GPL-2.0-only
// ADR-042, QR-11: the design tokens in both schemes keep WCAG 2.2 AA
// contrast (1.4.3, 1.4.11). axe sees only the scheme and the states a page
// happens to be in; this checks every pair the design uses.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const css = readFileSync(join(import.meta.dir, "../src/styles/tokens.css"), "utf8");
const [light = "", dark = ""] = css.split("@media (prefers-color-scheme: dark)");
const colours = (part: string): Map<string, string> =>
  new Map(
    [...part.matchAll(/--([a-z-]+):\s*(#[0-9a-f]{6});/g)].map((m) => [m[1] ?? "", m[2] ?? ""]),
  );

/** WCAG 2.2, "relative luminance" and "contrast ratio". */
function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [hi = 0, lo = 0] = [luminance(a), luminance(b)].toSorted((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const ON_PAGE = [
  "color-fg",
  "color-muted",
  "color-accent",
  "color-fits",
  "color-broken",
  "color-doubt",
  "color-yours",
];
const PAIRS: readonly (readonly [string, string, number])[] = [
  ...ON_PAGE.flatMap((c) => [[c, "color-surface", 4.5] as const, [c, "color-bg", 4.5] as const]),
  ["color-on-accent", "color-accent", 4.5],
  ["color-fg", "tile-long", 4.5],
  ["color-fg", "tile-short", 4.5],
  ["color-control", "color-surface", 3],
  ["color-focus", "color-surface", 3],
  ["color-focus", "color-bg", 3],
];

describe("ADR-042: contrast of the design tokens", () => {
  test("the formula gives WCAG's own values", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrast("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
  });
  for (const [scheme, part] of [
    ["light", light],
    ["dark", dark],
  ] as const)
    test(`every pair is readable in the ${scheme} scheme`, () => {
      const c = colours(part);
      const low = PAIRS.flatMap(([fg, bg, least]) => {
        const ratio = contrast(c.get(fg) ?? "", c.get(bg) ?? "");
        // A missing token gives NaN, which must fail too.
        return ratio >= least ? [] : [`${fg} on ${bg}: ${ratio.toFixed(2)}`];
      });
      expect(low).toEqual([]);
    });
});
