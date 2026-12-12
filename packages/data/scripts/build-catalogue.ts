// SPDX-License-Identifier: GPL-2.0-only
// Builds the catalogue artefact (WP-ENG-05; §7 "Artefacts", "Versioning").
//
//   bun run --cwd packages/data build    build into packages/data/dist/
//
// The artefact has a content-hashed name; packages/data/dist/version.json
// names it beside the lexicon.

import { createHash } from "node:crypto";
import { join } from "node:path";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { mergeVersion } from "../src/version.ts";
import { count, writeAll } from "../src/write.ts";

const ROOT = join(import.meta.dir, "..", "..", "..");
const DIST = join(import.meta.dir, "..", "dist");

const metres = readMetres(await Bun.file(join(ROOT, "data", "catalogue", "metres.tsv")).text());
const artefact = catalogueArtefact(
  metres,
  readFeet(await Bun.file(join(ROOT, "data", "catalogue", "feet.tsv")).text()),
);
const json = `${JSON.stringify(artefact)}\n`;
const sha = createHash("sha256").update(json).digest("hex");
const file = `catalogue.${sha.slice(0, 16)}.json`;
const version = await mergeVersion(DIST, "catalogue", {
  file,
  format: artefact.format,
  sha256: sha,
  bytes: Buffer.byteLength(json),
  metres: artefact.metres.length,
});
await writeAll(
  DIST,
  new Map([
    [file, json],
    ["version.json", version],
  ]),
  /^catalogue\.[0-9a-f]{16}\.json$/,
);
console.log(
  `packages/data/dist/${file}: ${count(artefact.metres.length)} metres, ${count(Buffer.byteLength(json))} bytes`,
);
