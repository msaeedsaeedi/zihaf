// SPDX-License-Identifier: GPL-2.0-only
// Measures R-NRM-013 on the development lines as an Arabic keyboard types
// them (src/eval/typed-heh.ts) and writes docs/evidence/typed-heh.md.
//
//   bun run --cwd packages/data report:typed-heh

import { readFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createEngine } from "@zihaf/engine";
import { developmentLines } from "../src/behaviour.ts";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { scoreTypedHeh, typedHehReport } from "../src/eval/index.ts";
import { trainG2p, trainingWords } from "../src/g2p/index.ts";
import { encodeLexicon, keyReadings, readLexicon } from "../src/lexicon/index.ts";

const ROOT = join(import.meta.dir, "..", "..", "..");
const read = (...path: string[]): string => readFileSync(join(ROOT, "data", ...path), "utf8");

const readings = keyReadings(await readLexicon(join(ROOT, "data", "lexicon")));
const catalogue: unknown = JSON.parse(
  JSON.stringify(
    catalogueArtefact(
      readMetres(read("catalogue", "metres.tsv")),
      readFeet(read("catalogue", "feet.tsv")),
    ),
  ),
);
const engine = createEngine({
  lexicon: encodeLexicon(readings).bytes,
  catalogue,
  g2p: trainG2p(trainingWords(readings)).bytes,
});

const all = developmentLines(ROOT);
const rows = ["ghalib", "differential", "broken"].map((name) => {
  const lines = all.filter((l) => l.corpus === name);
  return {
    name,
    on: scoreTypedHeh(engine, lines),
    off: scoreTypedHeh(engine, lines, { hehAspirate: false }),
  };
});

const commit = (await Bun.$`git -C ${ROOT} rev-parse --short HEAD`.text()).trim();
const report = typedHehReport(commit, rows);
await writeFile(join(ROOT, "docs", "evidence", "typed-heh.md"), report);
console.log(report);
