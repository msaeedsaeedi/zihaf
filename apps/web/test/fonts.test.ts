// SPDX-License-Identifier: GPL-2.0-only
// QR-06 (BM-SIZ-03): the committed Urdu fonts fit 350 KB, are WOFF2 (brotli
// inside) and ship with their licences (§10, SIL Open Font License).
import { expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { FONT_BUDGET } from "../integrations/check-site.ts";
import { codepoints } from "./woff2.ts";

const dir = join(import.meta.dir, "../src/fonts");
const fonts = readdirSync(dir).filter((f) => f.endsWith(".woff2"));

test("QR-06 the site's fonts are the three subset WOFF2 files, within 350 KB", () => {
  expect(fonts.sort()).toEqual([
    "HankenGrotesk-latin-wght.woff2",
    "NotoNaskhArabic-digits-400.woff2",
    "NotoNastaliqUrdu-wght.woff2",
  ]);
  let total = 0;
  for (const f of fonts) {
    const bytes = readFileSync(join(dir, f));
    expect(bytes.subarray(0, 4).toString("latin1")).toBe("wOF2");
    total += statSync(join(dir, f)).size;
  }
  expect(total).toBeLessThanOrEqual(FONT_BUDGET);
});

test("QR-06 each font family ships its OFL licence", () => {
  for (const family of ["NotoNastaliqUrdu", "NotoNaskhArabic", "HankenGrotesk"]) {
    expect(readFileSync(join(dir, `OFL-${family}.txt`), "utf8")).toContain(
      "SIL OPEN FONT LICENSE Version 1.1",
    );
  }
});

// The Urdu alphabet (with the aspirate ھ and both ye forms), the marks the
// engine reads (zabar, zer, pesh, tanwin, jazm, tashdid, khari zabar, the
// hamza above), Urdu digits and punctuation, ZWNJ and the Latin letters.
const URDU = Array.from("ءآأؤئابپتٹثجچحخدڈذرڑزژسشصضطظعغفقکگلمنںوہھۂیےۓ");
const MARKS = Array.from("\u064B\u064E\u064F\u0650\u0651\u0652\u0654\u0670");
const OTHER = Array.from("۰۱۲۳۴۵۶۷۸۹،۔؟؛\u200CAZaz09");

test("QR-06 the text font maps the Urdu letters, marks, digits and punctuation", () => {
  const have = codepoints(readFileSync(join(dir, "NotoNastaliqUrdu-wght.woff2")));
  const missing = [...URDU, ...MARKS, ...OTHER].filter((ch) => !have.has(ch.codePointAt(0) ?? 0));
  expect(missing).toEqual([]);
});

test("ADR-042 the digit font has the Urdu digits and no letters, so it is never used for text", () => {
  const have = codepoints(readFileSync(join(dir, "NotoNaskhArabic-digits-400.woff2")));
  expect(Array.from("۰۱۲۳۴۵۶۷۸۹").filter((d) => !have.has(d.codePointAt(0) ?? 0))).toEqual([]);
  expect(URDU.filter((ch) => have.has(ch.codePointAt(0) ?? 0))).toEqual([]);
});

test("ADR-042 the English font has the Latin letters and digits, and no Urdu", () => {
  const have = codepoints(readFileSync(join(dir, "HankenGrotesk-latin-wght.woff2")));
  const latin = Array.from("AZaz09.,:;?!()–’“”·…");
  expect(latin.filter((ch) => !have.has(ch.codePointAt(0) ?? 0))).toEqual([]);
  expect(URDU.filter((ch) => have.has(ch.codePointAt(0) ?? 0))).toEqual([]);
});

test("the cmap reader sees the subset's limits: no Devanagari, no CJK", () => {
  const have = codepoints(readFileSync(join(dir, "NotoNastaliqUrdu-wght.woff2")));
  expect(have.has(0x0915)).toBe(false);
  expect(have.has(0x4e00)).toBe(false);
  expect(have.size).toBeGreaterThan(200);
});
