// SPDX-License-Identifier: GPL-2.0-only
// WP-ENG-01: parity line cleaning (R-NRM-900) must give exactly the words the
// 2015 engine scans. The fixture is oracle output (tools/oracle, fuzzy 99)
// for the spot-check set and hand-written edge cases.

import { describe, expect, test } from "bun:test";
import { removeLegacyMarks, tokeniseParity } from "../src/internal.ts";
import fixture from "./fixtures/parity-oracle.json" with { type: "json" };

const words = (s: string): string[] => tokeniseParity(s).map((t) => t.text);

describe("R-NRM-900: legacy line cleaning", () => {
  test("R-NRM-900: punctuation is deleted, not a separator", () => {
    expect(words("دل،جان")).toEqual(["دلجان"]);
    expect(words("دل، جان!")).toEqual(["دل", "جان"]);
  });
  test("R-NRM-900: a tab does not split a word; .NET Trim strips the ends", () => {
    expect(words("دل\tجان \tہے\u0085")).toEqual(["دل\tجان", "ہے"]);
  });
  test("R-NRM-900: final ئ becomes ی + hamza; madda and ۂ are rewritten", () => {
    expect(words("شوخئ")).toEqual(["شوخیٔ"]);
    expect(words("آج")).toEqual(["آج"]);
    expect(words("خانۂ")).toEqual(["خانۂ"]);
    // One-character words skip the two regex rewrites, as in legacy.
    expect(words("ۂ")).toEqual(["ۂ"]);
  });
  test("R-NRM-900: a word with no letters after removing the 11 marks is dropped", () => {
    expect(words("ِ دل")).toEqual(["دل"]);
    expect(removeLegacyMarks("دِلٗ")).toBe("دلٗ"); // not one of legacy's 11 marks
  });
  test("R-NRM-900: offsets point at the original input", () => {
    const input = "  دل، جان";
    expect(tokeniseParity(input).map((t) => input.slice(t.from, t.to))).toEqual(["دل", "جان"]);
  });
  test(`R-NRM-900: agrees with the oracle on ${fixture.lines.length} lines (${fixture.oracle})`, () => {
    for (const line of fixture.lines) expect(words(line.text)).toEqual(line.words);
  });
});

describe("R-NRM-900: lookup keys (MS-1 review)", () => {
  test("R-NRM-900: each of the 11 legacy marks leaves the key (HelperClasses.cs:520)", () => {
    // The oracle confirms the set: a word of only one of these marks is dropped (fixture).
    const marks = Array.from("ًٍَُِّْٰٖ٘ٔ");
    for (const m of marks) expect(tokeniseParity(`د${m}ل`)[0]?.key).toBe("دل");
    // U+0657 and U+064C are not in the set and stay in the key.
    for (const m of ["ٗ", "ٌ"]) expect(tokeniseParity(`د${m}ل`)[0]?.key).toBe(`د${m}ل`);
  });
});
