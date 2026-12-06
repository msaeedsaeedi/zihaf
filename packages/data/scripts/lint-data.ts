// SPDX-License-Identifier: GPL-2.0-only
// Data lint for CI (WP-DAT-02, WP-DAT-03; FR-LEX-02): the lexicon (L-01–L-11)
// and the metre catalogue (L-20–L-27, R-MTR-040). Exits non-zero on any error.
//
//   bun packages/data/scripts/lint-data.ts                    check
//   bun packages/data/scripts/lint-data.ts --write-baseline   rewrite data/lexicon/lint-baseline.tsv
//
// The baseline lists legacy rows known to break L-04, L-08 or L-09 until a
// reviewed fix. Rewriting it is for a pull request that fixes rows (entries
// only go away) or that a reviewer agrees adds known legacy findings.

import { readdir } from "node:fs/promises";
import { join } from "node:path";
import {
  errors as catalogueErrors,
  lintCatalogue,
  readFeet,
  readMetres,
} from "../src/catalogue/index.ts";
import { baselineFile, type LexFile, lintLexicon, readBaseline } from "../src/lexicon/index.ts";

const ROOT = join(import.meta.dir, "..", "..", "..");
const LEX = join(ROOT, "data", "lexicon");
const CAT = join(ROOT, "data", "catalogue");
const BASELINE = join(LEX, "lint-baseline.tsv");

const files: LexFile[] = [];
for (const name of (await readdir(LEX))
  .filter((f) => f.endsWith(".tsv") && f !== "lint-baseline.tsv")
  .sort())
  files.push({ name, bytes: new Uint8Array(await Bun.file(join(LEX, name)).arrayBuffer()) });

if (process.argv.includes("--write-baseline")) {
  await Bun.write(BASELINE, baselineFile(lintLexicon(files)));
  console.log("wrote data/lexicon/lint-baseline.tsv");
}

const lex = lintLexicon(files, readBaseline(await Bun.file(BASELINE).text()));
// Decoded strictly and with any byte-order mark kept, for the readers to reject.
const text = async (path: string): Promise<string> =>
  new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
    await Bun.file(path).arrayBuffer(),
  );
const cat = lintCatalogue(
  readFeet(await text(join(CAT, "feet.tsv"))),
  readMetres(await text(join(CAT, "metres.tsv"))),
);
const lexErrors = lex.filter((i) => i.level === "error");
const catErrors = catalogueErrors(cat);
for (const i of lexErrors)
  console.error(`data/lexicon/${i.file}:${i.line} ${i.rule} ${i.id}: ${i.message}`);
for (const i of catErrors) console.error(`data/catalogue ${i.rule} ${i.id}: ${i.message}`);

const count = (rule: string): number =>
  lex.filter((i) => i.level === "baselined" && i.rule === rule).length;
console.log(
  `lexicon: ${files.length} files, ${lexErrors.length} errors, baselined L-04 ${count("L-04")}, L-08 ${count("L-08")}, L-09 ${count("L-09")}`,
);
console.log(
  `catalogue: ${catErrors.length} errors, ${cat.filter((i) => i.level === "waived").length} waived findings`,
);
if (lexErrors.length + catErrors.length > 0) process.exit(1);
