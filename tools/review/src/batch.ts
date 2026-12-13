// SPDX-License-Identifier: GPL-2.0-only
// A review batch (WP-QA-06, ADR-029): what one PDF asks the prosody
// expert. Every item has a code that names its form fields and its row in
// the batch's list (tools/review/batches/<id>.tsv), and a number the
// expert sees and quotes in a message. What the expert reads is Urdu only,
// and only what they need to answer: no rule IDs, corpus names or
// lexicon details.

/** The three answers every item offers. */
export const CHOICES = ["confirm", "correct", "unsure"] as const;
export type Choice = (typeof CHOICES)[number];

export interface Item {
  /** Stable code, e.g. G-014: names the form fields; never shown. */
  readonly code: string;
  /** What the item is about in the data: a poem ID, lexicon row or broken line ID. */
  readonly ref: string;
  /** The engine's or the data's candidate answer, as stored (a metre ID, weights, a verdict). */
  readonly candidate: string;
  /** The item's body, HTML: the text under review and the candidate, in Urdu. */
  readonly body: string;
  /** The question, and the label of each answer; `correct` is followed by a line to write on. */
  readonly ask: string;
  readonly labels: Readonly<Record<Choice, string>>;
}

export interface Batch {
  /** File name and list name, e.g. ghalib-1. */
  readonly id: string;
  /** Shown on every page, Urdu. */
  readonly title: string;
  /** The overview page's paragraphs on what this batch asks, HTML in Urdu. */
  readonly about: readonly string[];
  /** How many items fit a page. */
  readonly perPage: number;
  /** Width of the line for a correction, in mm: short for a weight, long for a metre's name. */
  readonly fixWidth: number;
  readonly items: readonly Item[];
}

/** Urdu (Extended Arabic-Indic) digits, set in Naskh: Nastaliq's ۱ reads as alif. */
export const ur = (n: number | string): string =>
  `<span class="num">${String(n).replace(/\d/g, (d) => String.fromCharCode(0x06f0 + Number(d)))}</span>`;

export const esc = (s: string): string =>
  s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c);

/** The batch's list: what each code refers to, for the import. */
export function list(batch: Batch): string {
  const rows = batch.items.map((it, i) =>
    [it.code, String(i + 1), it.ref, it.candidate].join("\t"),
  );
  return ["code\tnumber\tref\tcandidate", ...rows].join("\n") + "\n";
}
