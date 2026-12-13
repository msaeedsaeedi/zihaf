// SPDX-License-Identifier: GPL-2.0-only
// Reads a returned review sheet's form fields (WP-QA-06): per item code,
// the expert's choice, the corrected answer and the note. An item left
// blank is absent, never a confirmation (C-08). Sheets returned on paper
// or as messages are transcribed to the same shape by hand.
import { PDFDocument, PDFRadioGroup, PDFTextField } from "pdf-lib";
import { CHOICES, type Choice } from "./batch.ts";

export interface Answer {
  readonly code: string;
  readonly choice: Choice;
  /** The expert's answer when they correct the candidate. */
  readonly corrected: string | null;
  readonly note: string | null;
}

export interface Sheet {
  readonly reviewer: string | null;
  readonly date: string | null;
  readonly answers: readonly Answer[];
}

const text = (f: PDFTextField | undefined): string | null => {
  const v = f?.getText()?.trim();
  return v === undefined || v === "" ? null : v;
};

export async function readSheet(bytes: Uint8Array): Promise<Sheet> {
  const form = (await PDFDocument.load(bytes)).getForm();
  const texts = new Map<string, PDFTextField>();
  const radios = new Map<string, PDFRadioGroup>();
  for (const f of form.getFields()) {
    if (f instanceof PDFTextField) texts.set(f.getName(), f);
    else if (f instanceof PDFRadioGroup) radios.set(f.getName(), f);
  }
  const answers: Answer[] = [];
  for (const [name, group] of radios) {
    const code = name.replace(/\.answer$/, "");
    const picked = group.getSelected();
    const corrected = text(texts.get(`${code}.fix`));
    const note = text(texts.get(`${code}.note`));
    // A correction written without ticking "no" still says the candidate is wrong.
    const choice: Choice | undefined = (CHOICES as readonly string[]).includes(picked ?? "")
      ? (picked as Choice)
      : corrected !== null
        ? "correct"
        : undefined;
    if (choice === undefined) continue;
    answers.push({ code, choice, corrected, note });
  }
  return {
    reviewer: text(texts.get("reviewer.name")),
    date: text(texts.get("reviewer.date")),
    answers,
  };
}

/**
 * A returned sheet's answers as TSV, each joined to its row of the batch's
 * list (tools/review/batches/<id>.tsv): the question number the expert saw,
 * the data row it is about and the candidate they answered. A code missing
 * from the list means the sheet belongs to another batch, or the list was
 * rebuilt after the batch was sent: that is an error, not a skipped row.
 */
export function joined(sheet: Sheet, listTsv: string): string {
  const [head, ...rows] = listTsv.split("\n").filter(Boolean);
  if (head !== "code\tnumber\tref\tcandidate") throw new Error("not a batch list");
  const byCode = new Map(rows.map((r) => [r.split("\t")[0] ?? "", r.split("\t")]));
  const out = ["number\tcode\tref\tcandidate\tchoice\tcorrected\tnote"];
  for (const a of sheet.answers) {
    const row = byCode.get(a.code);
    if (!row) throw new Error(`${a.code} is not in this batch's list`);
    const clean = (s: string | null) => (s ?? "").replace(/\s+/g, " ");
    out.push(
      [row[1], a.code, row[2], row[3], a.choice, clean(a.corrected), clean(a.note)].join("\t"),
    );
  }
  return out.join("\n") + "\n";
}
