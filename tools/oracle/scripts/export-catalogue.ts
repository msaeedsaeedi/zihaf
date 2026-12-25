// SPDX-License-Identifier: GPL-2.0-only
// Exports the legacy metre catalogue (WP-DAT-03).
//
//   bun run --cwd tools/oracle migrate:catalogue OUT_DIR [Meters.cs]
//
// data/catalogue/ is the source since its first reviewed edit (§7, #207), so
// the export never writes there; it is kept to reproduce where it came from.
// Without an argument the file is downloaded from the pinned upstream
// commit. Either way its SHA-256 must match. The export fails unless the
// round trip rebuilds the legacy arrays and the lint finds no error but the
// three sizes that legacy's names get wrong, corrected in data/catalogue/ (#262).

import { createHash } from "node:crypto";
import { deepStrictEqual } from "node:assert/strict";
import { join, resolve } from "node:path";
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
} from "@zihaf/data/catalogue";
import { writeAll } from "@zihaf/data/write";

/** Legacy's names that give the wrong number of feet, by the ID the export makes of them. */
const WRONG_SIZE: ReadonlySet<string> = new Set([
  "tavil-musamman-salim",
  "hindi-mutaqarib-musamman-mahzuf",
  "hindi-mutaqarib-musaddas-mahzuf",
]);

const ROOT = join(import.meta.dir, "..", "..", "..");
const out = process.argv[2];
if (out === undefined) throw new Error("usage: migrate:catalogue OUT_DIR [Meters.cs]");
const OUT = resolve(out);
if (OUT === join(ROOT, "data", "catalogue"))
  throw new Error("data/catalogue/ is edited by pull request; export to another directory");

const path = process.argv[3];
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
const bad = errors(issues).filter(
  (i) => i.rule !== "R-MTR-040:feet-count" || !WRONG_SIZE.has(i.id),
);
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
