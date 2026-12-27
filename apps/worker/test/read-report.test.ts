// SPDX-License-Identifier: GPL-2.0-only
// ADR-050: the maintainer's command that reads what a reporter typed, which is
// in D1 only. Its SQL runs here on the committed migrations.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { queryFor, shown, WRANGLER } from "../scripts/read-report.ts";
import { testDb } from "./d1.ts";

const ID = "01JFABCDEFGHJKMNPQRSTVWXYZ";

describe("ADR-050: reading a report's text", () => {
  test("the query finds that report and no other", () => {
    const { sqlite } = testDb();
    const insert = sqlite.query(
      `INSERT INTO reports (id, time, kind, text, engine_version, lexicon_version,
         catalogue_version, config_hash, output, updated, consent)
       VALUES (?, 't', 'line', ?, 'e', 'l', 'c', 'h', '{}', 't', 1)`,
    );
    insert.run(ID, "دل ہی تو ہے");
    insert.run(`${ID.slice(0, -1)}0`, "کوئی اور");
    expect(sqlite.query(queryFor(ID)).all()).toEqual([
      { text: "دل ہی تو ہے", word: null, note: null },
    ]);
  });

  test("anything but a report ID is refused, so nothing else can reach the SQL", () => {
    for (const bad of ["", "1", `${ID}'`, `${ID} OR 1=1`, ID.toLowerCase(), `${ID}\n`, `x${ID}`])
      expect(() => queryFor(bad)).toThrow("not a report ID");
  });

  test("what was typed is shown as text: no control character reaches the terminal", () => {
    const out = shown({ text: "دل\u001b[2J\u009bہے", word: null, note: "a\r\nb\u200cc" });
    expect(out).toBe("Misra: دل[2Jہے\nNote: a\nb\u200cc");
    expect(shown({ text: null, word: null, note: null })).toContain("nothing");
    expect(shown(undefined)).toContain("No report");
  });

  test("it runs the wrangler the deploy runs", () => {
    const deploy = readFileSync(
      join(import.meta.dir, "..", "..", "..", ".github", "workflows", "deploy.yml"),
      "utf8",
    );
    expect(deploy).toContain(`WRANGLER: ${WRANGLER}\n`);
  });
});
