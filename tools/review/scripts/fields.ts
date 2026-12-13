// SPDX-License-Identifier: GPL-2.0-only
// Prints a returned review sheet's answers (WP-QA-06), joined to the
// batch's list, as TSV:
//   bun run --cwd tools/review fields <batch-id> returned.pdf
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { joined, readSheet } from "../src/answers.ts";
import { ROOT } from "../src/data.ts";

const [batch, file] = process.argv.slice(2);
if (!batch || !file) {
  console.error("usage: bun run --cwd tools/review fields <batch-id> <returned.pdf>");
  process.exit(2);
}
const list = await readFile(join(ROOT, "tools", "review", "batches", `${batch}.tsv`), "utf8");
const sheet = await readSheet(new Uint8Array(await readFile(file)));
console.log(`# reviewer\t${sheet.reviewer ?? ""}\tdate\t${sheet.date ?? ""}`);
process.stdout.write(joined(sheet, list));
