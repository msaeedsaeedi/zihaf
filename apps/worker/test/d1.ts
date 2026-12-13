// SPDX-License-Identifier: GPL-2.0-only
// A D1 stand-in on Bun's SQLite with the committed migrations applied, so
// the tests run the Worker's SQL against a real SQLite.
import { Database } from "bun:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Db, Statement } from "../src/env.ts";

export function testDb(): { db: Db; sqlite: Database } {
  const sqlite = new Database(":memory:");
  const dir = join(import.meta.dir, "..", "migrations");
  for (const f of readdirSync(dir).sort()) sqlite.exec(readFileSync(join(dir, f), "utf8"));
  const statement = (sql: string, values: (string | number | null)[] = []): Statement => ({
    bind: (...v) => statement(sql, v),
    run: async () => sqlite.query(sql).run(...values),
    all: async <T>() => ({ results: sqlite.query(sql).all(...values) as T[] }),
  });
  return {
    sqlite,
    db: {
      prepare: (sql) => statement(sql),
      batch: async (stmts) => {
        const out: unknown[] = [];
        sqlite.transaction(() => {
          for (const s of stmts) out.push((s as unknown as { run(): unknown }).run());
        })();
        return Promise.all(out);
      },
    },
  };
}
