// SPDX-License-Identifier: GPL-2.0-only
// Exports the legacy metre catalogue into data/catalogue/ (WP-DAT-03).
//
//   bun packages/data/scripts/export-catalogue.ts [Meters.cs]
//
// Without an argument the file is downloaded from the pinned upstream
// commit. Either way its SHA-256 must match. The export fails unless the
// round trip rebuilds the legacy arrays and the lint finds no error.

import { createHash } from "node:crypto";
import { deepStrictEqual } from "node:assert/strict";
import { join } from "node:path";
import {
  cleanLegacy,
  digest,
  errors,
  exportCatalogue,
  feetFile,
  LEGACY_DIGEST,
  legacyView,
  lintCatalogue,
  METERS_SHA256,
  METERS_URL,
  metresFile,
  parseMeters,
  renderAnomalies,
  toLegacy,
} from "../src/catalogue/index.ts";
import { writeAll } from "../src/write.ts";

const ROOT = join(import.meta.dir, "..", "..", "..");
const OUT = join(ROOT, "data", "catalogue");

const path = process.argv[2];
const bytes = path
  ? new Uint8Array(await Bun.file(path).arrayBuffer())
  : new Uint8Array(await (await fetch(METERS_URL)).arrayBuffer());
const sha = createHash("sha256").update(bytes).digest("hex");
if (sha !== METERS_SHA256) throw new Error(`Meters.cs SHA-256 ${sha}, expected ${METERS_SHA256}`);

const { meters: legacy, cleanings } = cleanLegacy(
  parseMeters(new TextDecoder("utf-8", { fatal: true }).decode(bytes)),
);
const { feet, metres } = exportCatalogue(legacy);
const want = legacyView(legacy);
deepStrictEqual(toLegacy(feet, metres), want);
const issues = lintCatalogue(feet, metres);
const bad = errors(issues);
if (bad.length > 0) {
  for (const i of bad) console.error(`${i.rule} ${i.id}: ${i.message}`);
  throw new Error(`${bad.length} lint errors`);
}

const d = digest(want);
if (d !== LEGACY_DIGEST) throw new Error(`legacy digest ${d}, expected ${LEGACY_DIGEST}`);

// All three files are built first and replaced together.
await writeAll(
  OUT,
  new Map([
    ["feet.tsv", feetFile(feet)],
    ["metres.tsv", metresFile(metres)],
    ["anomalies.md", renderAnomalies({ legacy, metres, cleanings, issues, sha, digest: d })],
  ]),
);
console.log(`wrote ${feet.length} feet and ${metres.length} metres; legacy digest ${d}`);
