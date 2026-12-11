// SPDX-License-Identifier: GPL-2.0-only
import { describe, expect, test } from "bun:test";
import { applyCorrections, readCorrections, type Row } from "../src/corpus/index.ts";

const rows: Row<"ghalib">[] = [
  { poem: "ghalib:37:132", n: "1", text: "نہیں ہے رخم کوئی", source: "ws:37" },
  { poem: "ghalib:37:132", n: "2", text: "کفِ سیلاب باقی ہے", source: "ws:37" },
];
const fix = (over: Partial<Row<"corrections">> = {}): Row<"corrections"> => ({
  line: "ghalib:37:132:1",
  kind: "letter",
  wikisource: "نہیں ہے رخم کوئی",
  corrected: "نہیں ہے زخم کوئی",
  source: "https://franpritchett.com/00ghalib/113/index_113.html",
  checked: "",
  ...over,
});

describe("corpus corrections (#119)", () => {
  test("a correction replaces its line's text and nothing else", () => {
    const out = applyCorrections(rows, [fix()]);
    expect(out.map((r) => r.text)).toEqual(["نہیں ہے زخم کوئی", "کفِ سیلاب باقی ہے"]);
    expect(out[0]?.source).toBe("ws:37");
    expect(rows[0]?.text).toBe("نہیں ہے رخم کوئی");
  });

  test("no corrections, no change", () => {
    expect(applyCorrections(rows, [])).toEqual(rows);
  });

  test("a stale correction fails: the page's text is not the one it replaces", () => {
    expect(() => applyCorrections(rows, [fix({ wikisource: "نہیں ہے رخم کوئی بھی" })])).toThrow(
      "no longer the text",
    );
  });

  test("a correction for a missing line, a repeated line, a no-op or an unknown kind fails", () => {
    expect(() => applyCorrections(rows, [fix({ line: "ghalib:37:132:9" })])).toThrow(
      "no line ghalib:37:132:9",
    );
    expect(() => applyCorrections(rows, [fix(), fix()])).toThrow("twice");
    expect(() => applyCorrections(rows, [fix({ corrected: "نہیں ہے رخم کوئی" })])).toThrow(
      "changes nothing",
    );
    expect(() => applyCorrections(rows, [fix({ kind: "variant" })])).toThrow("kind variant");
  });

  test("the table needs every cell but checked", () => {
    const head = "line\tkind\twikisource\tcorrected\tsource\tchecked\n";
    expect(readCorrections(`${head}a\tletter\tx\ty\tu\t\n`, "c")).toHaveLength(1);
    expect(() => readCorrections(`${head}a\tletter\tx\ty\t\t\n`, "c")).toThrow("empty source");
  });
});
