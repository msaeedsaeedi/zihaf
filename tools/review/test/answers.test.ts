// SPDX-License-Identifier: GPL-2.0-only
// Reading a returned sheet (WP-QA-06): a stand-in sheet with the sample's
// fields, filled as an expert would, read back by the importer.
import { describe, expect, test } from "bun:test";
import { PDFDocument, PDFHexString } from "pdf-lib";
import { readSheet } from "../src/answers.ts";

/**
 * Types text into a field as a viewer stores it (UTF-16), without
 * pdf-lib's own appearance, which cannot draw Urdu.
 */
const type = (doc: PDFDocument, name: string, value: string) =>
  doc.getForm().getTextField(name).acroField.setValue(PDFHexString.fromText(value));

/** A sheet with the sample's fields for these item codes, filled by `fill`. */
async function sheet(codes: string[], fill: (doc: PDFDocument) => void): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage();
  const form = doc.getForm();
  let y = 700;
  for (const name of ["reviewer.name", "reviewer.date"])
    form.createTextField(name).addToPage(page, { x: 50, y: (y -= 30), width: 200, height: 20 });
  for (const code of codes) {
    const group = form.createRadioGroup(`${code}.answer`);
    for (const [i, v] of ["confirm", "correct", "unsure"].entries())
      group.addOptionToPage(v, page, { x: 50 + i * 30, y: (y -= 0) - 30, width: 12, height: 12 });
    form
      .createTextField(`${code}.metre`)
      .addToPage(page, { x: 150, y: (y -= 30), width: 150, height: 20 });
    const note = form.createTextField(`${code}.note`);
    note.enableMultiline();
    note.addToPage(page, { x: 320, y, width: 200, height: 20 });
  }
  fill(doc);
  return doc.save({ updateFieldAppearances: false });
}

describe("WP-QA-06: answers read back from a returned sheet", () => {
  test("each choice, a correction and an Urdu note come back as written", async () => {
    const bytes = await sheet(["G-001", "G-002", "G-003"], (doc) => {
      const f = doc.getForm();
      f.getTextField("reviewer.name").setText("A. Reviewer");
      f.getTextField("reviewer.date").setText("2026-12-20");
      f.getRadioGroup("G-001.answer").select("confirm");
      f.getRadioGroup("G-002.answer").select("correct");
      type(doc, "G-002.metre", "ہزج مثمن سالم");
      f.getRadioGroup("G-003.answer").select("unsure");
      type(doc, "G-003.note", "مطلع میں   تقطیع\nمشکوک ہے");
    });
    expect(await readSheet(bytes)).toEqual({
      reviewer: "A. Reviewer",
      date: "2026-12-20",
      answers: [
        { code: "G-001", choice: "confirm", corrected: null, note: null },
        { code: "G-002", choice: "correct", corrected: "ہزج مثمن سالم", note: null },
        { code: "G-003", choice: "unsure", corrected: null, note: "مطلع میں   تقطیع\nمشکوک ہے" },
      ],
    });
  });

  test("C-08: an item left blank is not an answer, so never a confirmation", async () => {
    const bytes = await sheet(["G-001", "G-002"], (doc) => {
      doc.getForm().getTextField("G-002.note").setText("   ");
    });
    expect((await readSheet(bytes)).answers).toEqual([]);
  });

  test("a correction written without ticking 'no' still counts as a correction", async () => {
    const bytes = await sheet(["G-001"], (doc) => {
      type(doc, "G-001.metre", "رمل مثمن مخبون");
    });
    expect((await readSheet(bytes)).answers).toEqual([
      { code: "G-001", choice: "correct", corrected: "رمل مثمن مخبون", note: null },
    ]);
  });
});
