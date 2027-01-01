// SPDX-License-Identifier: GPL-2.0-only
// The regression corpus (WP-QA-08, #199; L-38): lines that a fault once broke,
// each with what a source other than the engine says of it. A reported fault is
// shown by a public-domain line with the same fault, never by the reporter's
// text (ADR-050, C-05), so every line is a line of the corpora or cites a book.

import type { Row } from "./model.ts";
import { lineHash } from "./split.ts";

export type RegressionLine = Row<"regression">;
export const REGRESSION_OPTIONAL = ["words", "words_source"] as const;

export interface RegressionContext {
  /** The development and differential lines, by ID (`poem:n`). */
  readonly corpus: ReadonlyMap<string, { readonly poet: string; readonly text: string }>;
  readonly heldOut: ReadonlySet<string>;
  /** The held-out lines as `bareLine`s, where the caller may read them (the data lint). */
  readonly heldOutBare?: ReadonlySet<string>;
  readonly metres: ReadonlySet<string>;
  readonly ruleIds: ReadonlySet<string>;
  /** Pritchett's ghazals by number: the poem each is, and its metre (ADR-033). */
  readonly pritchett: ReadonlyMap<string, { readonly poem: string; readonly metre: string }>;
}

/**
 * The books a line, a metre or a weight may be cited from. A new one is added
 * here by a reviewed pull request, once someone has opened it (C-08).
 */
const BOOKS: readonly string[] = ["bahr-ul-fasahat-1927", "dars-e-balaghat-1981"];
const isBook = (source: string): boolean => {
  const [, book = ""] = /^([a-z0-9-]+) p\. \d+$/u.exec(source) ?? [];
  return BOOKS.includes(book);
};

/** A line without marks, punctuation or spaces, so that a held-out one is known however it is typed. */
export const bareLine = (text: string): string =>
  text.normalize("NFD").replace(/[\p{M}\p{P}\s]+/gu, "");

/** The words of `words`, with the weights each must have. */
export const expectedWords = (r: Pick<RegressionLine, "words">): (readonly [string, string])[] =>
  r.words === ""
    ? []
    : r.words.split(";").map((w) => {
        const at = w.lastIndexOf(":");
        return [w.slice(0, Math.max(at, 0)), w.slice(at + 1)] as const;
      });

/** A line's words as a reader sees them, without the punctuation at their ends. */
export const wordsOf = (text: string): string[] =>
  text.split(/\s+/u).map((w) => w.replace(/^\p{P}+|\p{P}+$/gu, ""));

/** What is wrong with the rows, each finding after its row's ID; empty when nothing is. */
export function checkRegression(rows: readonly RegressionLine[], c: RegressionContext): string[] {
  const out: string[] = [];
  const ids = new Set<string>();
  const texts = new Set<string>();
  for (const r of rows) {
    const err = (message: string): void => {
      out.push(`${r.id}: ${message}`);
    };
    if (!/^reg:\d+$/u.test(r.id)) err("the ID is not reg:<number>");
    if (ids.has(r.id)) err("listed twice");
    ids.add(r.id);
    if (texts.has(lineHash(r.text))) err("its text is listed twice");
    texts.add(lineHash(r.text));
    if (c.heldOut.has(lineHash(r.text)) || c.heldOutBare?.has(bareLine(r.text)))
      err("is a held-out line");

    const line = c.corpus.get(r.source);
    if (line === undefined) {
      if (!isBook(r.source)) err(`${r.source} is no corpus line and no "<known book> p. <page>"`);
    } else {
      if (line.text !== r.text) err(`the text is not that of ${r.source}`);
      if (line.poet !== r.poet) err(`${r.source} is by ${line.poet}`);
    }

    if (!c.metres.has(r.metre)) err(`${r.metre} is not in the catalogue`);
    const ghazal = /^pritchett (\d+)$/u.exec(r.metre_source)?.[1];
    if (ghazal === undefined) {
      if (!isBook(r.metre_source))
        err(`${r.metre_source} is no "pritchett <ghazal>" and no "<known book> p. <page>"`);
    } else {
      const g = c.pritchett.get(ghazal);
      if (g === undefined || g.poem === "" || !r.source.startsWith(`${g.poem}:`))
        err(`${r.source} is not in Pritchett's ghazal ${ghazal}`);
      else if (g.metre !== r.metre)
        err(`Pritchett's metre is ${g.metre || "not in the catalogue"}`);
    }

    if ((r.words === "") !== (r.words_source === "")) err("words and words_source go together");
    if (r.words_source !== "" && !isBook(r.words_source))
      err(`${r.words_source} is no "<known book> p. <page>"`);
    const inLine = wordsOf(r.text);
    for (const [word, weights] of expectedWords(r)) {
      if (!/^[=-]+$/u.test(weights)) err(`weight ${weights}`);
      // One place only, so the test knows which word is meant.
      if (inLine.filter((w) => w === word).length !== 1) err(`${word} is not in the line once`);
    }

    for (const id of r.rules.split(";"))
      if (!c.ruleIds.has(id)) err(`rule ${id} is not in the rule specification`);
    if (!/^#\d+$/u.test(r.fix)) err(`the fix ${r.fix} is no pull request`);
  }
  return out;
}
