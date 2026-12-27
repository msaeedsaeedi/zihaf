// SPDX-License-Identifier: GPL-2.0-only
// A stored report, as intake writes it, for the tests of what happens to it later.
import type { Database } from "bun:sqlite";

export interface Stored {
  readonly id: string;
  readonly time: string;
  readonly text?: string | null;
  readonly word?: string | null;
  readonly note?: string | null;
  readonly status?: string;
  readonly updated?: string;
}

export function insertReport(sqlite: Database, r: Stored): void {
  sqlite
    .query(
      `INSERT INTO reports (id, time, kind, text, word, note, expected, engine_version,
         lexicon_version, catalogue_version, config_hash, output, status, updated, consent)
       VALUES (?, ?, 'line', ?, ?, ?, 'ramal-musamman-mahzuf', '0.0.0', 'abc', 'def', 'c0ffee',
         '{"level":"noFit"}', ?, ?, 1)`,
    )
    .run(
      r.id,
      r.time,
      r.text ?? null,
      r.word ?? null,
      r.note ?? null,
      r.status ?? "new",
      r.updated ?? r.time,
    );
}
