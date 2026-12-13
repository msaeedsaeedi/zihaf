// SPDX-License-Identifier: GPL-2.0-only
// Prints a batch's pages to PDF and adds its form fields (WP-QA-06).
// Headless Chrome lays out and shapes the Nastaliq; pdf-lib then puts a
// field on each answer box, where Chrome measured it. A field is a
// convenience: every box also works on paper.
import { launch } from "@zihaf/web/perf/cdp";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PDFBool, PDFDocument, PDFName, rgb } from "pdf-lib";

/** A4 in CSS pixels (96 per inch); PDF points are 72 per inch. */
const PAGE_PX = { width: (210 / 25.4) * 96, height: (297 / 25.4) * 96 };
const PX_TO_PT = 72 / 96;

interface Box {
  field: string;
  kind: "text" | "multiline" | "radio";
  value: string | null;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Lays out and prints the page; throws if any page's content overflows it. */
async function chrome(html: string): Promise<{ pdf: Uint8Array; boxes: Box[] }> {
  const dir = await mkdtemp(join(tmpdir(), "zihaf-review-"));
  const file = join(dir, "sheet.html");
  await writeFile(file, html);
  const cdp = await launch();
  try {
    const { targetId } = (await cdp.send("Target.createTarget", { url: "about:blank" })) as {
      targetId: string;
    };
    const { sessionId } = (await cdp.send("Target.attachToTarget", {
      targetId,
      flatten: true,
    })) as { sessionId: string };
    // Measure in the print layout: A4's width, print media, and no
    // scrollbar, which would narrow the layout and, right to left, shift
    // every box.
    await cdp.send(
      "Emulation.setDeviceMetricsOverride",
      {
        width: Math.round(PAGE_PX.width),
        height: Math.round(PAGE_PX.height),
        deviceScaleFactor: 1,
        mobile: false,
      },
      sessionId,
    );
    await cdp.send("Emulation.setEmulatedMedia", { media: "print" }, sessionId);
    await cdp.send("Emulation.setScrollbarsHidden", { hidden: true }, sessionId);
    await cdp.send("Page.enable", {}, sessionId);
    const loaded = new Promise<void>((ok) => cdp.on("Page.loadEventFired", () => ok()));
    await cdp.send("Page.navigate", { url: `file://${file}` }, sessionId);
    await loaded;
    const measured = (await cdp.send(
      "Runtime.evaluate",
      {
        expression: `document.fonts.ready.then(() => JSON.stringify({
          // A page overflows when its footer is pushed past the bottom
          // margin; scrollHeight would count Nastaliq's tall glyphs too.
          overflow: [...document.querySelectorAll(".page")].flatMap((p, i) => {
            const f = p.querySelector("footer");
            const bottom = p.getBoundingClientRect().bottom - parseFloat(getComputedStyle(p).paddingBottom);
            return f && f.getBoundingClientRect().bottom > bottom + 1 ? [i + 1] : [];
          }),
          boxes: [...document.querySelectorAll("[data-field]")].map((e) => {
            const r = e.getBoundingClientRect();
            return { field: e.dataset.field, kind: e.dataset.kind, value: e.dataset.value ?? null,
              x: r.left, y: r.top + scrollY, width: r.width, height: r.height };
          }),
        }))`,
        awaitPromise: true,
        returnByValue: true,
      },
      sessionId,
    )) as { result: { value: string } };
    const { overflow, boxes } = JSON.parse(measured.result.value) as {
      overflow: number[];
      boxes: Box[];
    };
    if (overflow.length > 0) {
      const message = `content overflows page ${overflow.join(", ")}`;
      // REVIEW_DRAFT=1 prints anyway, to see what overflows while laying out.
      if (process.env["REVIEW_DRAFT"] !== "1") throw new Error(message);
      console.warn(message);
    }
    const printed = (await cdp.send(
      "Page.printToPDF",
      {
        preferCSSPageSize: true,
        printBackground: true,
        marginTop: 0,
        marginBottom: 0,
        marginLeft: 0,
        marginRight: 0,
      },
      sessionId,
    )) as { data: string };
    return { pdf: Uint8Array.from(atob(printed.data), (c) => c.charCodeAt(0)), boxes };
  } finally {
    await cdp.close();
    await rm(dir, { recursive: true, force: true });
  }
}

/** The batch's PDF, with a form field on every answer box. */
export async function print(html: string, title: string): Promise<Uint8Array> {
  const { pdf, boxes } = await chrome(html);
  const doc = await PDFDocument.load(pdf);
  doc.setTitle(title, { showInWindowTitleBar: true });
  doc.setLanguage("ur");
  const form = doc.getForm();
  /** A measured box on its page, in PDF points from the page's bottom left. */
  const place = (b: Box, pad = 0) => {
    const index = Math.floor((b.y + b.height / 2) / PAGE_PX.height);
    const page = doc.getPage(index);
    const top = b.y - index * PAGE_PX.height;
    return {
      page,
      rect: {
        x: (b.x + pad) * PX_TO_PT,
        y: page.getHeight() - (top + b.height - pad) * PX_TO_PT,
        width: (b.width - 2 * pad) * PX_TO_PT,
        height: (b.height - 2 * pad) * PX_TO_PT,
      },
    };
  };
  const radios = new Map<string, ReturnType<typeof form.createRadioGroup>>();
  for (const b of boxes) {
    if (b.kind === "radio") {
      const group = radios.get(b.field) ?? form.createRadioGroup(b.field);
      radios.set(b.field, group);
      // pdf-lib paints a radio's square white: keep it inside the printed
      // ring (1 pt), so the ring still shows on screen and on paper.
      const side = (b.width - 2 * 1.4) / Math.SQRT2;
      const c = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
      const at = place({ ...b, x: c.x - side / 2, y: c.y - side / 2, width: side, height: side });
      group.addOptionToPage(b.value ?? "", at.page, {
        ...at.rect,
        borderWidth: 0,
        textColor: rgb(0.11, 0.11, 0.1),
      });
    } else {
      const f = form.createTextField(b.field);
      if (b.kind === "multiline") f.enableMultiline();
      // A text field is painted white too: keep it above an underline, and
      // inside a box's border.
      const at = b.kind === "multiline" ? place(b, 2) : place({ ...b, height: b.height - 3 });
      f.addToPage(at.page, { ...at.rect, borderWidth: 0 });
      f.setFontSize(b.kind === "multiline" ? 10 : 11);
    }
  }
  // Viewers draw typed text themselves, with a font that has the reader's
  // script: pdf-lib's own appearances cannot shape Urdu.
  form.acroForm.dict.set(PDFName.of("NeedAppearances"), PDFBool.True);
  return doc.save();
}
