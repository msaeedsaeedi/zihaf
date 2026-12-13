// SPDX-License-Identifier: GPL-2.0-only
// Prints what a returned review sheet holds (WP-QA-06), as TSV:
//   bun run --cwd tools/review fields returned.pdf
import { readSheet } from "../src/answers.ts";

const file = process.argv[2];
if (!file) {
  console.error("usage: bun run --cwd tools/review fields <returned.pdf>");
  process.exit(2);
}
const sheet = await readSheet(new Uint8Array(await Bun.file(file).arrayBuffer()));
console.log(`# reviewer\t${sheet.reviewer ?? ""}\tdate\t${sheet.date ?? ""}`);
console.log("code\tchoice\tcorrected\tnote");
for (const a of sheet.answers)
  console.log(
    [a.code, a.choice, a.corrected ?? "", (a.note ?? "").replace(/\s+/g, " ")].join("\t"),
  );
