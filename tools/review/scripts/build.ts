// SPDX-License-Identifier: GPL-2.0-only
// Builds the review batches (WP-QA-06, #116): a PDF per batch in
// tools/review/build/, and its list of codes in tools/review/batches/,
// which is committed when the batch is sent, so returned answers map back
// to data rows even after the data changes.
//
//   bun run --cwd tools/review build [batch-id …]   (default: all)
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { type Batch, list } from "../src/batch.ts";
import { broken, coverage, ghalib } from "../src/batches.ts";
import { ROOT } from "../src/data.ts";
import { html } from "../src/render.ts";
import { print } from "../src/print.ts";

const all: Batch[] = [coverage(), broken(), ...(await ghalib())];
const wanted = process.argv.slice(2);
const unknown = wanted.filter((w) => !all.some((b) => b.id === w));
if (unknown.length > 0) {
  console.error(
    `unknown batch: ${unknown.join(", ")}; batches: ${all.map((b) => b.id).join(", ")}`,
  );
  process.exit(2);
}
const out = join(ROOT, "tools", "review", "build");
const lists = join(ROOT, "tools", "review", "batches");
await mkdir(out, { recursive: true });
await mkdir(lists, { recursive: true });
for (const b of all.filter((x) => wanted.length === 0 || wanted.includes(x.id))) {
  const pdf = await print(html(b), `زحاف · عروضی جائزہ · ${b.id}`);
  await writeFile(join(out, `${b.id}.pdf`), pdf);
  await writeFile(join(lists, `${b.id}.tsv`), list(b));
  console.log(`${b.id}: ${b.items.length} items, ${pdf.byteLength} bytes`);
}
