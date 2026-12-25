// SPDX-License-Identifier: GPL-2.0-only
// Imports a review sheet the maintainer has checked (#116, ADR-040) into
// data/corpus/golden.tsv: every row marked `ok`, with `checked` set to the
// name and date given, after the lines already there. Refuses the sheet if a
// row has no verdict, or if the golden checks (L-37) find anything in the
// pilot, golden.tsv and the new rows together (an ID used twice among them);
// it writes nothing then. Remove the sheet in the same pull request
// (data/corpus/review/README.md).
//
//   bun run --cwd packages/data import:golden <sheet.tsv> --checked "maintainer, 27 Dec 2026"

import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  checkGolden,
  importReview,
  readGolden,
  readReview,
  writeGolden,
} from "../src/corpus/index.ts";
import { CORPUS, committedGolden, goldenContext, text } from "./golden-context.ts";

const args = process.argv.slice(2);
const at = args.indexOf("--checked");
const checked = at >= 0 ? (args[at + 1] ?? "") : "";
const sheet = args.find((a, i) => !a.startsWith("--") && (at < 0 || i !== at + 1));
if (sheet === undefined || checked === "") {
  console.error('usage: import:golden <sheet.tsv> --checked "maintainer, <date>"');
  process.exit(2);
}

const target = join(CORPUS, "golden.tsv");
const imported = importReview(readReview(await text(sheet), sheet), checked);
const findings = checkGolden([...(await committedGolden()), ...imported], await goldenContext());
if (findings.length > 0) {
  for (const f of findings) console.error(f);
  console.error(`${findings.length} findings; nothing written`);
  process.exit(1);
}
const existing = existsSync(target) ? readGolden(await text(target), "golden.tsv") : [];
await Bun.write(target, writeGolden([...existing, ...imported]));
console.log(
  `wrote ${imported.length} lines to data/corpus/golden.tsv (${existing.length} were there)`,
);
