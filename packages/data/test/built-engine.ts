// SPDX-License-Identifier: GPL-2.0-only
// The engine on the committed data, built in memory. Tests use this and not
// dist/: nothing makes the build finish before the tests start, so on a fresh
// checkout dist/ may be missing, or still lack the unknown-word model.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEngine, type Engine } from "@zihaf/engine";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { trainG2p, trainingWords } from "../src/g2p/index.ts";
import { encodeLexicon, keyReadings } from "../src/lexicon/index.ts";
import { ROOT, rows } from "./dictionaries.ts";

const tsv = (name: string): string => readFileSync(join(ROOT, "data", "catalogue", name), "utf8");
const readings = keyReadings(rows);

export const engine: Engine = createEngine({
  lexicon: encodeLexicon(readings).bytes,
  // Through JSON, as the artefact file is read.
  catalogue: JSON.parse(
    JSON.stringify(catalogueArtefact(readMetres(tsv("metres.tsv")), readFeet(tsv("feet.tsv")))),
  ),
  g2p: trainG2p(trainingWords(readings)).bytes,
});
