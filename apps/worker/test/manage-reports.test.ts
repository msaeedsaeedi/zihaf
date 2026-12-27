// SPDX-License-Identifier: GPL-2.0-only
// ADR-051: the maintainer's commands that list, read and close reports. Their
// SQL runs here on the committed migrations.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { type Command, commandFor, WRANGLER } from "../scripts/reports.ts";
import { testDb } from "./d1.ts";
import { insertReport } from "./insert.ts";

const NOW = new Date("2027-01-01T10:00:00.000Z");
const A = "01JFABCDEFGHJKMNPQRSTVWXYZ";
const B = "01JFABCDEFGHJKMNPQRSTVWXY0";
const C = "01JFABCDEFGHJKMNPQRSTVWXY1";

function seeded() {
  const { sqlite } = testDb();
  insertReport(sqlite, { id: B, time: "2026-12-20T10:00:00.000Z" });
  insertReport(sqlite, {
    id: A,
    time: "2026-12-13T10:00:00.000Z",
    text: "دل ہی تو ہے",
    note: "a\u001b[2J\u009bb\r\nc\u200cd\u202ee\u2066",
  });
  insertReport(sqlite, { id: C, time: "2026-12-01T10:00:00.000Z", status: "fixed" });
  /** Runs a command as wrangler does: each statement, with a list of rows for each. */
  const run = (command: Command) =>
    command.show(command.sql.map((sql) => sqlite.query(sql).all() as Record<string, unknown>[]));
  const rows = () => sqlite.query("SELECT id, status, text, note, updated FROM reports").all();
  return { sqlite, run, rows };
}

describe("ADR-051: list", () => {
  test("open reports, oldest first, and when what was typed is deleted; never the text itself", () => {
    const { run } = seeded();
    const out = run(commandFor(["list"], NOW));
    expect(out.split("\n")).toEqual([
      "2 open reports, oldest first.",
      `${A}  2026-12-13  line  has text, deleted on 2027-03-13`,
      `${B}  2026-12-20  line  no text`,
    ]);
    expect(run(commandFor([], NOW))).toBe(out);
  });

  test("none open says so", () => {
    const { sqlite, run } = seeded();
    sqlite.run("UPDATE reports SET status = 'fixed'");
    expect(run(commandFor(["list"], NOW))).toBe("No open reports.");
  });
});

describe("ADR-051: read", () => {
  test("the whole of that report, with no control character for the terminal", () => {
    const { run } = seeded();
    const out = run(commandFor(["read", A], NOW));
    for (const part of [
      "Misra: دل ہی تو ہے",
      "Note: a[2Jb\nc\u200cde\nExpected",
      "Expected: ramal-musamman-mahzuf",
      'Engine output: {"level":"noFit"}',
      "Status: new",
      "engine 0.0.0, lexicon abc, catalogue def, g2p none, config c0ffee",
    ])
      expect(out).toContain(part);
    // oxlint-disable-next-line no-control-regex -- the point of the test
    expect(out).not.toMatch(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/);
    expect(out).not.toContain("Word:");
    expect(run(commandFor(["read", B], NOW))).toContain("nothing the reporter typed");
    expect(() => run(commandFor(["read", `${A.slice(0, -1)}9`], NOW))).toThrow("no report");
  });
});

describe("ADR-051 ADR-050: close", () => {
  test("each status: the text goes at once, the time is set, one audit entry; others untouched", () => {
    for (const status of ["fixed", "wont_fix", "duplicate"]) {
      const { sqlite, run, rows } = seeded();
      const before = rows();
      expect(run(commandFor(["close", A, status], NOW))).toContain(`closed as ${status}`);
      expect(rows()).toEqual(
        before.map((r) =>
          (r as { id: string }).id === A
            ? { id: A, status, text: null, note: null, updated: NOW.toISOString() }
            : r,
        ),
      );
      expect(
        sqlite.query("SELECT time, actor, action, target, detail FROM audit_log").all(),
      ).toEqual([
        {
          time: NOW.toISOString(),
          actor: "maintainer",
          action: "report.resolved",
          target: A,
          detail: status,
        },
      ]);
    }
  });

  test("run again after only the audit entry was written, it closes with one entry", () => {
    const { sqlite, run } = seeded();
    const [audit] = commandFor(["close", A, "fixed"], NOW).sql;
    sqlite.run(audit ?? "");
    run(commandFor(["close", A, "fixed"], NOW));
    expect(sqlite.query("SELECT status FROM reports WHERE id = ?").get(A)).toEqual({
      status: "fixed",
    });
    expect(sqlite.query("SELECT target FROM audit_log").all()).toEqual([{ target: A }]);
  });

  test("a closed or unknown report changes nothing and is an error", () => {
    const { sqlite, run, rows } = seeded();
    const before = rows();
    for (const id of [C, `${A.slice(0, -1)}9`])
      expect(() => run(commandFor(["close", id, "fixed"], NOW))).toThrow("no open report");
    expect(rows()).toEqual(before);
    expect(sqlite.query("SELECT * FROM audit_log").all()).toEqual([]);
  });
});

describe("ADR-051: delete, for a reporter who asks", () => {
  test("open or closed, the whole report goes; one entry says when, and nothing else changes", () => {
    for (const id of [A, C]) {
      const { sqlite, run, rows } = seeded();
      const before = rows() as { id: string }[];
      expect(run(commandFor(["delete", id], NOW))).toContain("deleted");
      expect(rows()).toEqual(before.filter((r) => r.id !== id));
      expect(
        sqlite.query("SELECT time, actor, action, target, detail FROM audit_log").all(),
      ).toEqual([
        {
          time: NOW.toISOString(),
          actor: "maintainer",
          action: "report.deleted",
          target: id,
          detail: null,
        },
      ]);
    }
  });

  test("an unknown report changes nothing and is an error", () => {
    const { sqlite, run, rows } = seeded();
    const before = rows();
    expect(() => run(commandFor(["delete", `${A.slice(0, -1)}9`], NOW))).toThrow("no report");
    expect(rows()).toEqual(before);
    expect(sqlite.query("SELECT * FROM audit_log").all()).toEqual([]);
  });

  test("run again after only the audit entry was written, it deletes with one entry", () => {
    const { sqlite, run } = seeded();
    sqlite.run(commandFor(["delete", A], NOW).sql[0] ?? "");
    run(commandFor(["delete", A], NOW));
    expect(sqlite.query("SELECT id FROM reports WHERE id = ?").all(A)).toEqual([]);
    expect(sqlite.query("SELECT target FROM audit_log").all()).toEqual([{ target: A }]);
  });
});

describe("ADR-051: what is refused before any SQL is built", () => {
  test("anything but a report ID, a known status or a known command", () => {
    for (const bad of ["", "1", `${A}'`, `${A} OR 1=1`, A.toLowerCase(), `${A}\n`, `x${A}`]) {
      expect(() => commandFor(["read", bad], NOW)).toThrow("not a report ID");
      expect(() => commandFor(["close", bad, "fixed"], NOW)).toThrow("not a report ID");
      expect(() => commandFor(["delete", bad], NOW)).toThrow("not a report ID");
    }
    for (const bad of [[A], [A, "new"], [A, "fixed'"], [A, "toString"], [A, "fixed", "x"]])
      expect(() => commandFor(["close", ...bad], NOW)).toThrow("Usage");
    for (const bad of [
      ["read"],
      ["read", A, "x"],
      ["list", "x"],
      ["delete"],
      ["delete", A, "x"],
      [A],
    ])
      expect(() => commandFor(bad, NOW)).toThrow("Usage");
  });

  test("it runs the wrangler the deploy runs", () => {
    const deploy = readFileSync(
      join(import.meta.dir, "..", "..", "..", ".github", "workflows", "deploy.yml"),
      "utf8",
    );
    expect(deploy).toContain(`WRANGLER: ${WRANGLER}\n`);
  });
});
