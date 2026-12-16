// SPDX-License-Identifier: GPL-2.0-only
// Imports the words batch's answers (tools/review/response/words.tsv) into
// data/lexicon (WP-QA-06, #116):
//   bun run --cwd tools/review import:words
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { ROOT } from "../src/data.ts";
import { importWords, readAnswers } from "../src/import.ts";

const review = join(ROOT, "tools", "review");
const lexicon = join(ROOT, "data", "lexicon");
const sheet = readAnswers(
  await readFile(join(review, "response", "words.tsv"), "utf8"),
  await readFile(join(review, "batches", "words.tsv"), "utf8"),
);
const files = new Map<string, string>();
for (const name of await readdir(lexicon))
  if (/^u[0-9A-F]+\.tsv$/.test(name)) files.set(name, await readFile(join(lexicon, name), "utf8"));
const { changed, byHand } = importWords(sheet, files);
for (const [name, text] of changed) await writeFile(join(lexicon, name), text);
console.log(`${sheet.answers.length} answers; ${changed.size} lexicon files changed`);
if (byHand.length > 0) {
  console.error(`corrected, to edit by hand:\n${byHand.join("\n")}`);
  process.exit(1);
}
