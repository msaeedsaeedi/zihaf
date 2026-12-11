// SPDX-License-Identifier: GPL-2.0-only
// QR-06 (BM-SIZ-03): the committed Urdu fonts fit 350 KB, are WOFF2 (brotli
// inside) and ship with their licences (§10, SIL Open Font License).
import { expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { FONT_BUDGET } from "../scripts/check-site.ts";

const dir = join(import.meta.dir, "../src/fonts");
const fonts = readdirSync(dir).filter((f) => f.endsWith(".woff2"));

test("QR-06 the site's fonts are the three subset WOFF2 files, within 350 KB", () => {
  expect(fonts.sort()).toEqual([
    "NotoNaskhArabic-400.woff2",
    "NotoNaskhArabic-700.woff2",
    "NotoNastaliqUrdu-400.woff2",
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
  for (const family of ["NotoNastaliqUrdu", "NotoNaskhArabic"]) {
    expect(readFileSync(join(dir, `OFL-${family}.txt`), "utf8")).toContain(
      "SIL OPEN FONT LICENSE Version 1.1",
    );
  }
});
