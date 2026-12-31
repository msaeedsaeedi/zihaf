// SPDX-License-Identifier: GPL-2.0-only
// App. B retention (ADR-050, ADR-051): the hourly job, on a real SQLite with
// the committed migrations.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import worker from "../src/index.ts";
import { retain, RETENTION_MONTHS, TEXT_DAYS } from "../src/retention.ts";
import { testDb } from "./d1.ts";
import { insertReport } from "./insert.ts";

const SENT = "2026-12-13T10:00:00.000Z";
const DUE = new Date(Date.parse(SENT) + TEXT_DAYS * 86_400_000);
const typed = { text: "دل ہی تو ہے", word: "دل", note: "a note" };
const gone = { text: null, word: null, note: null };

describe("ADR-050: what a reporter typed goes 90 days after the report is sent", () => {
  test("kept until the 90th day, then cleared; the report itself stays as it was", async () => {
    expect(TEXT_DAYS).toBe(90);
    const { db, sqlite } = testDb();
    insertReport(sqlite, { id: "a", time: SENT, ...typed });
    const row = () => sqlite.query("SELECT text, word, note, status, updated FROM reports").get();
    expect(await retain({ DB: db }, new Date(DUE.getTime() - 1))).toEqual({ failed: false });
    expect(row()).toEqual({ ...typed, status: "new", updated: SENT });
    expect(await retain({ DB: db }, DUE)).toEqual({ failed: false });
    expect(row()).toEqual({ ...gone, status: "new", updated: SENT });
  });

  test("each of the three alone is cleared, whatever the report's status", async () => {
    const { db, sqlite } = testDb();
    insertReport(sqlite, { id: "a", time: SENT, text: typed.text });
    insertReport(sqlite, { id: "b", time: SENT, word: typed.word, status: "triaged" });
    insertReport(sqlite, { id: "c", time: SENT, note: typed.note, status: "fixed" });
    await retain({ DB: db }, DUE);
    expect(sqlite.query("SELECT text, word, note FROM reports").all()).toEqual([gone, gone, gone]);
  });
});

describe("App. B: closed reports and audit entries go after 24 months", () => {
  test("counted from closing, not from sending; an open report stays", async () => {
    expect(RETENTION_MONTHS).toBe(24);
    const { db, sqlite } = testDb();
    const closed = "2027-01-14T10:00:00.000Z";
    for (const status of ["fixed", "wont_fix", "duplicate"])
      insertReport(sqlite, { id: status, time: SENT, status, updated: closed });
    insertReport(sqlite, { id: "open", time: SENT });
    sqlite.run("INSERT INTO audit_log (id, time, actor, action) VALUES ('x', ?, 'a', 'b')", [
      closed,
    ]);
    const left = () => [
      (sqlite.query("SELECT id FROM reports ORDER BY id").all() as { id: string }[]).map(
        (r) => r.id,
      ),
      sqlite.query("SELECT id FROM audit_log").all().length,
    ];
    await retain({ DB: db }, new Date("2029-01-14T10:00:00Z"));
    expect(left()).toEqual([["duplicate", "fixed", "open", "wont_fix"], 1]);
    await retain({ DB: db }, new Date("2029-01-14T10:00:01Z"));
    expect(left()).toEqual([["open"], 0]);
  });
});

describe("App. B: 24 months from a day the earlier month lacks", () => {
  test("on 29 February, the last day of that February counts, not 1 March", async () => {
    const { db, sqlite } = testDb();
    insertReport(sqlite, {
      id: "a",
      time: SENT,
      status: "fixed",
      updated: "2026-02-28T12:00:00.000Z",
    });
    const count = () => sqlite.query("SELECT id FROM reports").all().length;
    await retain({ DB: db }, new Date("2028-02-29T10:00:00Z"));
    expect(count()).toBe(1);
    await retain({ DB: db }, new Date("2028-02-29T13:00:00Z"));
    expect(count()).toBe(0);
  });
});

describe("the hourly run", () => {
  const down = {
    prepare: () => ({ bind: () => ({}) }),
    batch: async () => {
      throw new Error("D1 is down");
    },
  } as never;

  test("a database failure fails the run, not the Worker; no database is nothing to do", async () => {
    expect(await retain({ DB: down }, DUE)).toEqual({ failed: true });
    expect(await retain({}, DUE)).toEqual({ failed: false });
  });

  test("the cron trigger clears the text and logs one line", async () => {
    const { db, sqlite } = testDb();
    insertReport(sqlite, { id: "a", time: "2020-01-01T00:00:00.000Z", ...typed });
    const lines: string[] = [];
    const log = console.log;
    console.log = (line: string) => lines.push(line);
    try {
      const waits: Promise<unknown>[] = [];
      worker.scheduled(null, { DB: db }, { waitUntil: (p) => waits.push(p) });
      expect(waits.length).toBe(1);
      await Promise.all(waits);
    } finally {
      console.log = log;
    }
    expect(lines).toEqual(['{"event":"retention","failed":false}']);
    expect(sqlite.query("SELECT text, word, note FROM reports").get()).toEqual(gone);
  });
});

describe("ADR-051: reports stay in our database", () => {
  test("the Worker's code and configuration name no GitHub address, repository or token", () => {
    const root = join(import.meta.dir, "..");
    const files = readdirSync(join(root, "src"), { recursive: true, encoding: "utf8" })
      .filter((f) => f.endsWith(".ts"))
      .map((f) => join("src", f));
    expect(files.length).toBeGreaterThan(5);
    for (const file of [...files, "wrangler.jsonc"]) {
      const source = readFileSync(join(root, file), "utf8");
      expect({ file, hit: /api\.github\.com|TRIAGE_/.exec(source)?.[0] }).toEqual({
        file,
        hit: undefined,
      });
    }
  });
});
