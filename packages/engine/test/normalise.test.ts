// SPDX-License-Identifier: GPL-2.0-only
// WP-ENG-01: normalisation (R-NRM-*). Test names carry the rule ID.

import { describe, expect, test } from "bun:test";
import * as fc from "fast-check";
import { normalise } from "../src/internal.ts";
import { SEED, urduText } from "./text-arbitraries.ts";

const RUNS = 10_000;
const n = (s: string): string => normalise(s).text;

describe("normalise: letter forms (App. C)", () => {
  test("R-NRM-010: Arabic yeh becomes Farsi yeh", () => {
    expect(n("علي")).toBe("علی");
  });
  test("R-NRM-011: alef maksura becomes Farsi yeh", () => {
    expect(n("ى")).toBe("ی");
  });
  test("R-NRM-012: Arabic kaf becomes keheh", () => {
    expect(n("كيا")).toBe("کیا");
  });
  test("R-NRM-013: heh becomes heh goal; after an aspirable letter it is reported", () => {
    expect(n("كه")).toBe("کہ");
    const r = normalise("پهر"); // پهر
    expect(r.text).toBe("پہر");
    expect(r.diagnostics).toEqual([
      { code: "nrm.heh_aspirate", rule: "R-NRM-013", from: 1, to: 2 },
    ]);
    expect(normalise("اه").diagnostics).toEqual([]);
  });
  test("R-NRM-013: heh with hamza above composes after mapping (idempotence)", () => {
    expect(n("هٔ")).toBe("ۂ");
  });
  test("R-NRM-014: heh with yeh above becomes heh goal with hamza", () => {
    expect(n("ـۀ")).toBe("ۂ");
    expect(n("ۀ")).toBe("ۂ");
  });
  test("R-NRM-015: teh marbuta becomes teh marbuta goal", () => {
    expect(n("ة")).toBe("ۃ");
  });
  test("R-NRM-016: Farsi yeh with hamza above becomes yeh with hamza", () => {
    expect(n("آیٔیے")).toBe("آئیے");
    // A zer typed between the letter and the hamza stays on the letter.
    expect(n("یِٔ")).toBe("ئِ");
    expect(n("ئ")).toBe("ئ");
  });
  test("R-NRM-018: alif with combining madda becomes alif madda", () => {
    expect(n("آج")).toBe("آج");
    expect(n("آ")).toBe("آ");
  });
  test("R-NRM-020: Arabic-Indic digits become Urdu digits", () => {
    expect(n("٠٣٩")).toBe("۰۳۹");
  });
});

describe("normalise: removed characters (App. C)", () => {
  test("R-NRM-030: tatweel is removed and a mark after it joins the letter", () => {
    expect(n("دلــ")).toBe("دل");
    expect(n("دـِل")).toBe("دِل");
  });
  test("R-NRM-031: zero-width space, joiner and BOM are removed; ZWNJ is kept", () => {
    expect(n("﻿دل​ن‍")).toBe("دلن");
    expect(n("دل‌ن")).toBe("دل‌ن");
  });
  test("R-NRM-032: direction marks are removed", () => {
    expect(n("‏دل‎؜")).toBe("دل");
  });
  test("R-NRM-033: honorific signs are removed", () => {
    expect(n("غالبؔ")).toBe("غالب");
    expect(n("علیؐؑؒؓ")).toBe("علی");
  });
  test("R-NRM-034: honorific ligatures are removed", () => {
    expect(n("محمد ﷺ﷽")).toBe("محمد ");
  });
});

describe("normalise: properties (§6, stage 1)", () => {
  const check = (s: string): void => {
    const r = normalise(s);
    expect(r.from.length).toBe(r.text.length);
    expect(r.to.length).toBe(r.text.length);
    for (let i = 0; i < r.text.length; i++) {
      const a = r.from[i] ?? -1;
      const b = r.to[i] ?? -1;
      expect(0 <= a && a < b && b <= s.length).toBe(true);
      if (i > 0) expect(a >= (r.from[i - 1] ?? 0)).toBe(true);
    }
    expect(normalise(r.text).text).toBe(r.text);
  };
  test(`total, idempotent, map monotone: ${RUNS} Urdu-like strings`, async () => {
    await fc.assert(fc.property(urduText, check), { numRuns: RUNS, seed: SEED });
  });
  test(`total, idempotent, map monotone: ${RUNS} arbitrary strings`, async () => {
    await fc.assert(fc.property(fc.string({ unit: "binary", maxLength: 40 }), check), {
      numRuns: RUNS,
      seed: SEED,
    });
  });
  test("agrees with whole-string NFC on Arabic text", async () => {
    await fc.assert(
      fc.property(urduText, (s) => {
        const once = normalise(s).text;
        expect(normalise(once.normalize("NFC")).text).toBe(once);
      }),
      { numRuns: RUNS, seed: SEED },
    );
  });
});

// Added after the MS-1 test review: exact values from the rule text.
describe("normalise: every character of the BMP", () => {
  const chars = Array.from({ length: 0x10000 }, (_, c) => String.fromCharCode(c));
  // App. C again: removed characters, letter forms.
  const REMOVED = new Set(
    "\u0640\u200b\u200d\ufeff\u200e\u200f\u061c\u0610\u0611\u0612\u0613\u0614\ufdfa\ufdfd".split(
      "",
    ),
  );
  const FORMS: Record<string, string> = { ي: "ی", ى: "ی", ك: "ک", ه: "ہ", ۀ: "ۂ", ة: "ۃ" };

  test("R-NRM-010..020: alone it becomes its NFC in the letter forms, or is removed", () => {
    const wrong = chars.filter((ch) => {
      const expected = REMOVED.has(ch)
        ? ""
        : Array.from(ch.normalize("NFC"), (x) =>
            x >= "٠" && x <= "٩" ? String.fromCharCode(x.charCodeAt(0) + 0x90) : (FORMS[x] ?? x),
          ).join("");
      return n(ch) !== expected;
    });
    expect(wrong).toEqual([]);
  });

  test("after a letter, a mark joins it and nothing else does", () => {
    const wrong = chars.filter((ch) => {
      if (REMOVED.has(ch)) return false;
      return normalise(`ا${ch}`).to[0] !== (/\p{M}/u.test(ch) ? 2 : 1);
    });
    expect(wrong).toEqual([]);
  });
});

describe("normalise: exact values (MS-1 review)", () => {
  // The 15 consonants that form an aspirate with ھ in Urdu (R-NRM-013).
  const ASPIRABLE = Array.from("بپتٹجچدڈرڑکگلمن");
  test("R-NRM-013: ه after each of the 15 aspirable consonants is reported at its own position", () => {
    expect(ASPIRABLE).toHaveLength(15);
    for (const c of ASPIRABLE)
      expect(normalise(`${c}ه`).diagnostics).toEqual([
        { code: "nrm.heh_aspirate", rule: "R-NRM-013", from: 1, to: 2 },
      ]);
  });
  test("R-NRM-013: not after other letters, and not across a space", () => {
    for (const c of Array.from("اسشعفقوی")) expect(normalise(`${c}ه`).diagnostics).toEqual([]);
    expect(normalise("پ ه").diagnostics).toEqual([]);
  });
  test("R-NRM-013: the reported range covers the marks on ه", () => {
    // ه + hamza above composes to ۀ, then ۂ; the cluster is input [1, 3).
    const r = normalise("پهٔ");
    expect(r.text).toBe("پۂ");
    expect(r.diagnostics).toEqual([
      { code: "nrm.heh_aspirate", rule: "R-NRM-013", from: 1, to: 3 },
    ]);
  });
  test("the offset map points each output unit at its input cluster", () => {
    // Tatweel at 1 is removed; ي at 2 becomes ی; the zer at 3 stays in that cluster.
    const r = normalise("دـيِ");
    expect(r.text).toBe("دیِ");
    expect([r.from, r.to]).toEqual([
      [0, 2, 2],
      [1, 4, 4],
    ]);
  });
});
