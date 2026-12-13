// SPDX-License-Identifier: GPL-2.0-only
// Reading a returned sheet (WP-QA-06): a stand-in sheet with the sample's
// fields, filled as an expert would, read back by the importer.
import { describe, expect, test } from "bun:test";
import { PDFDocument, PDFHexString } from "pdf-lib";
import { joined, readSheet } from "../src/answers.ts";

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
      .createTextField(`${code}.fix`)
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
      type(doc, "G-002.fix", "ہزج مثمن سالم");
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
      type(doc, "G-001.fix", "رمل مثمن مخبون");
    });
    expect((await readSheet(bytes)).answers).toEqual([
      { code: "G-001", choice: "correct", corrected: "رمل مثمن مخبون", note: null },
    ]);
  });
});

describe("WP-QA-06: answers joined to the batch's list", () => {
  const list = "code\tnumber\tref\tcandidate\nW-001\t1\tn:1 n:2\t12\nW-002\t2\tn:4\t22\n";

  test("each answer carries its question number, data row and candidate", () => {
    const sheet = {
      reviewer: null,
      date: null,
      answers: [
        { code: "W-002", choice: "correct" as const, corrected: "۲۱", note: "دو\nسطریں" },
        { code: "W-001", choice: "confirm" as const, corrected: null, note: null },
      ],
    };
    expect(joined(sheet, list)).toBe(
      "number\tcode\tref\tcandidate\tchoice\tcorrected\tnote\n" +
        "2\tW-002\tn:4\t22\tcorrect\t21\tدو سطریں\n" +
        "1\tW-001\tn:1 n:2\t12\tconfirm\t\t\n",
    );
  });

  test("an answer from another batch is an error, not a dropped row", () => {
    const sheet = {
      reviewer: null,
      date: null,
      answers: [{ code: "G-001", choice: "confirm" as const, corrected: null, note: null }],
    };
    expect(() => joined(sheet, list)).toThrow("G-001 is not in this batch's list");
    expect(() => joined(sheet, "id\tx\n")).toThrow("not a batch list");
  });
});

describe("WP-QA-06: what a returned sheet says beyond a tick (C-08)", () => {
  test("a note with no tick is kept, with no choice: it is not a confirmation", async () => {
    const bytes = await sheet(["W-001"], (doc) => type(doc, "W-001.note", "یہ لفظ دو طرح آتا ہے"));
    const { answers } = await readSheet(bytes);
    expect(answers).toEqual([
      { code: "W-001", choice: null, corrected: null, note: "یہ لفظ دو طرح آتا ہے" },
    ]);
  });

  test("Urdu digits in a correction become ASCII, as the candidates are written", () => {
    const list = "code\tnumber\tref\tcandidate\nW-001\t1\tn:4\t22\n";
    const sheet = {
      reviewer: null,
      date: null,
      answers: [{ code: "W-001", choice: "correct" as const, corrected: "۲۱۲", note: null }],
    };
    expect(joined(sheet, list).split("\n")[1]).toBe("1\tW-001\tn:4\t22\tcorrect\t212\t");
  });
});
