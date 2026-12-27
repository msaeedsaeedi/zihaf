// SPDX-License-Identifier: GPL-2.0-only
// §10 "Injection into D1": every statement is prepared with its values bound,
// never built from strings. Checks every `prepare(` call in the Worker's
// sources: its SQL is a literal with no interpolation.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const SRC = join(import.meta.dir, "..", "src");

/** Each `prepare(` call's first argument, as written. */
function preparedSql(source: string): string[] {
  const out: string[] = [];
  for (const m of source.matchAll(/\.prepare\(\s*/g)) {
    const at = (m.index ?? 0) + m[0].length;
    const quote = source[at] ?? "";
    if (!"`\"'".includes(quote)) {
      out.push(`<not a literal: ${source.slice(at, at + 30)}>`);
      continue;
    }
    const end = source.indexOf(quote, at + 1);
    out.push(source.slice(at, end + 1));
  }
  return out;
}

describe("§10: SQL is parameterised", () => {
  test("every prepared statement is a literal without interpolation", () => {
    const all = readdirSync(SRC)
      .filter((f) => f.endsWith(".ts"))
      .flatMap((f) => preparedSql(readFileSync(join(SRC, f), "utf8")));
    // Two of intake, three of retention.
    expect(all.length).toBeGreaterThanOrEqual(5);
    for (const sql of all) {
      expect(sql.startsWith("<not a literal")).toBe(false);
      expect(sql.includes("${")).toBe(false);
    }
  });

  test("the check catches interpolation and non-literals", () => {
    expect(preparedSql("db.prepare(`SELECT ${x}`)")[0]).toContain("${");
    expect(preparedSql("db.prepare(sql)")[0]).toMatch(/^<not a literal/);
  });
});
