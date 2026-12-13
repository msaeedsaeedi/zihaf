// SPDX-License-Identifier: GPL-2.0-only
// Printing a batch (WP-QA-06): fields land on the page and spot where the
// page shows their box, and a page whose content does not fit fails the
// build. Needs Chrome, as `apps/web perf` does; skipped where there is none.
import { describe, expect, test } from "bun:test";
import { PDFDocument, PDFRadioGroup, PDFTextField } from "pdf-lib";
import { print } from "../src/print.ts";

const chrome = Bun.which(process.env["CHROME"] ?? "google-chrome") !== null;

const PAGE = `width: 210mm; height: 297mm; padding: 20mm; box-sizing: border-box; display: flex;
  flex-direction: column; overflow: hidden; break-after: page;`;
const doc = (second: string) => `<!doctype html><html><head><style>
  @page { size: A4; margin: 0; } html, body { margin: 0; } .page { ${PAGE} }
  footer { margin-top: auto; height: 10mm; }
</style></head><body>
<section class="page"><p>one</p><footer>1</footer></section>
<section class="page">${second}<footer>2</footer></section>
</body></html>`;

/** mm from the page's top left, to PDF points from its bottom left. */
const pt = (mm: number) => (mm / 25.4) * 72;

describe.skipIf(!chrome)("WP-QA-06: printing a sheet", () => {
  test("a field lands on its own page, over its box", async () => {
    const html =
      doc(`<div style="position: absolute; top: calc(297mm + 100mm); left: 50mm; width: 60mm; height: 10mm"
      data-field="X-001.fix" data-kind="text"></div>
      <div style="position: absolute; top: calc(297mm + 150mm); left: 30mm; width: 6mm; height: 6mm"
      data-field="X-001.answer" data-kind="radio" data-value="confirm"></div>`);
    const pdf = await PDFDocument.load(await print(html, "test"));
    expect(pdf.getPageCount()).toBe(2);
    const form = pdf.getForm();
    const fix = form.getField("X-001.fix");
    expect(fix).toBeInstanceOf(PDFTextField);
    const [w] = fix.acroField.getWidgets();
    const pages = pdf.getPages().map((p) => p.ref);
    expect(pages.indexOf(w!.P()!)).toBe(1);
    const r = w!.getRectangle();
    // The text field sits on its box, 3 px short so an underline shows.
    expect(r.x).toBeCloseTo(pt(50), 0);
    expect(r.width).toBeCloseTo(pt(60), 0);
    expect(r.y + r.height).toBeCloseTo(841.89 - pt(100), 0);
    const radio = form.getField("X-001.answer");
    expect(radio).toBeInstanceOf(PDFRadioGroup);
    const [rw] = radio.acroField.getWidgets();
    expect(pages.indexOf(rw!.P()!)).toBe(1);
    const rr = rw!.getRectangle();
    // Inside the ring: centred on the box.
    expect(rr.x + rr.width / 2).toBeCloseTo(pt(33), 0);
    expect(rr.y + rr.height / 2).toBeCloseTo(841.89 - pt(153), 0);
  }, 60_000);

  test("a page whose content does not fit fails, naming the page", async () => {
    const html = doc(`<div style="height: 280mm; flex: none"></div>`);
    const failed = await print(html, "test").then(
      () => null,
      (e: unknown) => String(e),
    );
    expect(failed).toContain("content overflows page 2");
  }, 60_000);

  test("REVIEW_DRAFT=1 prints it anyway, to see what overflows", async () => {
    const html = doc(`<div style="height: 280mm; flex: none"></div>`);
    process.env["REVIEW_DRAFT"] = "1";
    try {
      expect((await PDFDocument.load(await print(html, "test"))).getPageCount()).toBe(2);
    } finally {
      delete process.env["REVIEW_DRAFT"];
    }
  }, 60_000);
});
