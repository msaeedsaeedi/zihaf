// SPDX-License-Identifier: GPL-2.0-only
// The spot-check scorer (WP-ORC-02) gives the verdicts r4_score.py gave.
import { describe, expect, test } from "bun:test";
import { roundHalfEven, sameFamily, scoreReport, verdict, type TestLine } from "../src/score.ts";

const line = (cat: string, meter = "رمل مثمن محذوف"): TestLine => ({
  id: "X1",
  cat,
  text: "",
  meter,
});

describe("WP-ORC-02 spot-check scorer", () => {
  test("a longer name of the same family counts; tashdid is ignored; any Hindi metre counts for Hindi", () => {
    expect(sameFamily("رمل مثمن محذوف", "رمل مثمن محذوف مقطوع")).toBe(true);
    expect(sameFamily("رمل مثمن محذوف", "رمل مثمن سالم")).toBe(false);
    expect(sameFamily("ہزج مثمن", "ہزج مثمّن سالم")).toBe(true);
    expect(sameFamily("بحرِ ہندی", "بحرِ ہندی/ متقارب مسدس مضاعف")).toBe(true);
    expect(sameFamily("بحرِ ہندی", "متقارب مثمن")).toBe(false);
  });

  test("verse lines: exact, wrong metre, nearest with a tie, missed", () => {
    expect(verdict(line("clean"), { exact: ["رمل مثمن محذوف"], fuzzy: [] })).toBe("exact-correct");
    expect(verdict(line("tricky-x"), { exact: ["ہزج مثمن سالم"], fuzzy: [] })).toBe(
      "wrong-metre-accepted",
    );
    const fuzzy = [
      { meter: "رمل مثمن محذوف", score: 1 },
      { meter: "ہزج مثمن سالم", score: 1 },
      { meter: "رجز", score: 3 },
    ];
    expect(verdict(line("noise-y"), { exact: [], fuzzy })).toBe("nearest-correct tie=2");
    expect(verdict(line("clean"), { exact: [], fuzzy: [{ meter: "رجز", score: 1 }] })).toBe(
      "missed",
    );
  });

  test("broken lines and non-verse", () => {
    expect(verdict(line("broken-drop"), { exact: ["رمل مثمن محذوف"], fuzzy: [] })).toBe(
      "accepted (same metre)",
    );
    expect(verdict(line("broken-drop"), { exact: ["رجز"], fuzzy: [] })).toBe(
      "accepted (other metre)",
    );
    expect(verdict(line("broken-add"), { exact: [], fuzzy: [{ meter: "رجز", score: 2 }] })).toBe(
      "nearest-wrong",
    );
    expect(verdict(line("prose"), { exact: [], fuzzy: [] })).toBe("rejected");
    expect(verdict(line("numbers"), { exact: ["رجز"], fuzzy: [] })).toBe("accepted-non-verse");
  });

  test("the report groups by category in first-seen order, counting verdicts without the tie", () => {
    const lines = [
      { ...line("clean"), id: "C01" },
      { ...line("noise-a"), id: "N01" },
      { ...line("clean"), id: "C02" },
    ];
    const tie = [
      { meter: "رمل مثمن محذوف", score: 1 },
      { meter: "رجز", score: 1 },
    ];
    const scans = [
      { exact: ["رمل مثمن محذوف"], fuzzy: [] },
      { exact: [], fuzzy: tie },
      { exact: [], fuzzy: [] },
    ];
    expect(scoreReport(lines, scans)).toBe(
      [
        "clean {'exact-correct': 1, 'missed': 1}",
        "   C01 exact-correct (0 ms)",
        "   C02 missed (0 ms)",
        "noise {'nearest-correct': 1}",
        "   N01 nearest-correct tie=2 (0 ms)",
      ].join("\n"),
    );
  });
});

test("times round half to even, as Python's round() did", () => {
  expect([0.5, 1.5, 2.5, 2.4, 2.6, 3.5].map(roundHalfEven)).toEqual([0, 2, 2, 2, 3, 4]);
});
