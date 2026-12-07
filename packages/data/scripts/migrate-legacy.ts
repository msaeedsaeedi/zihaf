// SPDX-License-Identifier: GPL-2.0-only
// Converts the legacy Aruuz dump into data/lexicon/ (WP-DAT-01).
//
//   bun packages/data/scripts/migrate-legacy.ts [AruuzDB.sql]
//
// Without an argument the dump is downloaded from the pinned upstream
// commit. Either way its SHA-256 must match. Output is deterministic:
// running the tool again on the same dump gives identical files.

import { createHash } from "node:crypto";
import { join } from "node:path";
import { readTables } from "../src/legacy/dump.ts";
import { COLUMNS, fileFor, migrate, TABLES, tsvLine } from "../src/legacy/migrate.ts";
import { renderReport } from "../src/legacy/report.ts";
import { tsvTable, writeAll } from "../src/write.ts";

const DUMP_URL =
  "https://raw.githubusercontent.com/sayedzeeshan/Aruuz/058fcd6/Aruuz.Website/DB/AruuzDB.sql";
const DUMP_SHA256 = "fce73b822453c412ed79a3071486341ffb38e61d9a1d4bb689ede245d9f2d9f8";
const ROOT = join(import.meta.dir, "..", "..", "..");
const OUT = join(ROOT, "data", "lexicon");

const path = process.argv[2];
const bytes = path
  ? new Uint8Array(await Bun.file(path).arrayBuffer())
  : new Uint8Array(await (await fetch(DUMP_URL)).arrayBuffer());
const sha = createHash("sha256").update(bytes).digest("hex");
if (sha !== DUMP_SHA256) throw new Error(`dump SHA-256 ${sha}, expected ${DUMP_SHA256}`);

/** Row counts of the pinned dump, counted independently (MySQL COUNT(*) in the oracle database). */
const EXPECTED_READ = { mastertable: 79_943, plurals: 12_361, variations: 3_206, exceptions: 838 };

const { rows, report } = migrate(
  readTables(new TextDecoder("utf-8", { fatal: true }).decode(bytes), TABLES),
);

for (const t of TABLES) {
  if (report.counts[t].read !== EXPECTED_READ[t]) {
    throw new Error(`${t}: read ${report.counts[t].read} rows, the dump has ${EXPECTED_READ[t]}`);
  }
}

// Every file is built before any is written: a row that cannot be
// serialised fails the run with the committed lexicon untouched.
const files = new Map<string, string[]>();
for (const r of rows) {
  const f = fileFor(r.key);
  const lines = files.get(f) ?? files.set(f, [COLUMNS.join("\t")]).get(f) ?? [];
  lines.push(tsvLine(r));
}
const out = new Map<string, string>(
  [...files]
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .map(([f, lines]) => [f, `${lines.join("\n")}\n`]),
);
out.set(
  "migration/held.tsv",
  tsvTable(
    ["id", "table", "word", "reason"],
    report.held.map((h) => [h.id, h.table, h.word, h.reason]),
  ),
);
out.set(
  "migration/changed-keys.tsv",
  tsvTable(
    ["id", "legacy", "key"],
    report.changedKeys.map((c) => [c.id, c.legacy, c.key]),
  ),
);
out.set(
  "migration/parity-notes.tsv",
  tsvTable(
    ["id", "note"],
    report.parityNotes.map((p) => [p.id, p.note]),
  ),
);
out.set("migration/report.md", renderReport(report, { sha, files: files.size, rows: rows.length }));
await writeAll(OUT, out, /^u[0-9A-F]{4,6}\.tsv$/);
console.log(`wrote ${rows.length} rows in ${files.size} files to data/lexicon/`);
