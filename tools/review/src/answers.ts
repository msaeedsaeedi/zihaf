// SPDX-License-Identifier: GPL-2.0-only
// Reads a returned review sheet's form fields (WP-QA-06): per item code,
// the expert's choice, the corrected answer and the note. An item left
// blank is absent, never a confirmation (C-08). Sheets returned on paper
// or as messages are transcribed to the same shape by hand.
import { PDFDocument, PDFRadioGroup, PDFTextField } from "pdf-lib";

export const CHOICES = ["confirm", "correct", "unsure"] as const;
export type Choice = (typeof CHOICES)[number];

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
    const corrected = text(texts.get(`${code}.metre`));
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
