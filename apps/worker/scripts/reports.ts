// SPDX-License-Identifier: GPL-2.0-only
// The maintainer's side of reports (ADR-051), which are in D1 and nowhere else:
//
//   bun run --cwd apps/worker reports                 the open reports
//   bun run --cwd apps/worker reports read <ID>       one report, whole
//   bun run --cwd apps/worker reports close <ID> <fixed|wont_fix|duplicate>
//   bun run --cwd apps/worker reports delete <ID>     for a reporter who asks
//
// They work on production with the maintainer's own Cloudflare login
// (`wrangler login`). `close` deletes what the reporter typed (ADR-050),
// `delete` the whole report but for its number in the audit log. Nothing they
// show may be committed or published (C-05).
import { join } from "node:path";
import { ulid } from "../src/report.ts";
import { TEXT_DAYS } from "../src/retention.ts";

/** The version the deploy pins (.github/workflows/deploy.yml). */
export const WRANGLER = "wrangler@4.171.1";

const USAGE =
  "Usage: reports [list] | read <ID> | close <ID> <fixed|wont_fix|duplicate> | delete <ID>";
const CLOSED = ["fixed", "wont_fix", "duplicate"];

type Row = Readonly<Record<string, unknown>>;
export interface Command {
  readonly sql: readonly string[];
  /** The output, from the rows each statement returned. */
  readonly show: (results: readonly (readonly Row[])[]) => string;
}

/** wrangler takes SQL as text, with no values to bind, so only a ULID gets in. */
function reportId(id: string): string {
  if (id.length !== 26 || !/^[0-9A-HJKMNP-TV-Z]{26}$/.test(id))
    throw new Error("not a report ID: 26 capital letters and digits, as `list` shows them");
  return id;
}

/** Without control characters, which could drive the terminal, or the marks that reorder text; line breaks stay. */
const plain = (v: unknown): string =>
  (typeof v === "string" ? v : "none").replace(/[^\P{Cc}\n]|[\u202a-\u202e\u2066-\u2069]/gu, "");

const list: Command = {
  sql: [
    `SELECT id, time, kind, (text IS NOT NULL OR word IS NOT NULL OR note IS NOT NULL) AS typed
     FROM reports WHERE status IN ('new', 'triaged') ORDER BY time, id`,
  ],
  show: ([rows = []]) => {
    if (rows.length === 0) return "No open reports.";
    const lines = rows.map((r) => {
      const time = plain(r["time"]);
      const until = new Date(Date.parse(time) + TEXT_DAYS * 86_400_000).toISOString().slice(0, 10);
      const typed = r["typed"] ? `has text, deleted on ${until}` : "no text";
      return `${plain(r["id"])}  ${time.slice(0, 10)}  ${plain(r["kind"])}  ${typed}`;
    });
    const count = rows.length === 1 ? "1 open report" : `${rows.length} open reports`;
    return [`${count}, oldest first.`, ...lines].join("\n");
  },
};

const read = (id: string): Command => ({
  sql: [`SELECT * FROM reports WHERE id = '${reportId(id)}'`],
  show: ([rows = []]) => {
    const r = rows[0];
    if (!r) throw new Error(`no report ${id}`);
    const typed = [
      ["Misra", r["text"]],
      ["Word", r["word"]],
      ["Note", r["note"]],
    ].flatMap(([label, v]) => (typeof v === "string" ? [`${String(label)}: ${plain(v)}`] : []));
    return [
      `Report ${id} (${plain(r["kind"])}), ${plain(r["time"])}`,
      `Status: ${plain(r["status"])}`,
      ...(typed.length > 0
        ? typed
        : ["It holds nothing the reporter typed: none was sent, or it was deleted."]),
      `Expected: ${plain(r["expected"])}`,
      `Engine output: ${plain(r["output"])}`,
      `Versions: engine ${plain(r["engine_version"])}, lexicon ${plain(r["lexicon_version"])}, catalogue ${plain(r["catalogue_version"])}, g2p ${plain(r["g2p_version"])}, config ${plain(r["config_hash"])}`,
    ].join("\n");
  },
});

const close = (id: string, status: string, now: Date): Command => {
  const time = now.toISOString();
  const open = `id = '${reportId(id)}' AND status IN ('new', 'triaged')`;
  return {
    // The audit entry first, only while the report is open, and only once: if the
    // second statement fails, the command can be run again.
    sql: [
      `INSERT INTO audit_log (id, time, actor, action, target, detail)
       SELECT '${ulid(now.getTime())}', '${time}', 'maintainer', 'report.resolved', id, '${status}'
       FROM reports WHERE ${open} AND NOT EXISTS
         (SELECT 1 FROM audit_log WHERE target = reports.id AND action = 'report.resolved')`,
      `UPDATE reports SET status = '${status}', updated = '${time}',
         text = NULL, word = NULL, note = NULL WHERE ${open} RETURNING id`,
    ],
    show: (results) => {
      if (!results[1]?.length) throw new Error(`no open report ${id}; nothing changed`);
      return `Report ${id} closed as ${status}. What the reporter typed is deleted.`;
    },
  };
};

const remove = (id: string, now: Date): Command => ({
  // The audit entry first and only once, as for close.
  sql: [
    `INSERT INTO audit_log (id, time, actor, action, target)
     SELECT '${ulid(now.getTime())}', '${now.toISOString()}', 'maintainer', 'report.deleted', id
     FROM reports WHERE id = '${reportId(id)}' AND NOT EXISTS
       (SELECT 1 FROM audit_log WHERE target = reports.id AND action = 'report.deleted')`,
    `DELETE FROM reports WHERE id = '${reportId(id)}' RETURNING id`,
  ],
  show: (results) => {
    if (!results[1]?.length) throw new Error(`no report ${id}; nothing changed`);
    return `Report ${id} deleted. Backups can hold it for 7 more days.`;
  },
});

export function commandFor(args: readonly string[], now: Date): Command {
  const [name = "list", id, status, ...rest] = args;
  if (rest.length === 0) {
    if (name === "list" && id === undefined) return list;
    if (name === "read" && id !== undefined && status === undefined) return read(id);
    if (name === "close" && id !== undefined && status !== undefined && CLOSED.includes(status))
      return close(id, status, now);
    if (name === "delete" && id !== undefined && status === undefined) return remove(id, now);
  }
  throw new Error(USAGE);
}

/** The statements in one call, in order. */
function onProduction(sql: readonly string[]): Row[][] {
  const run = Bun.spawnSync(
    [
      "bunx",
      WRANGLER,
      "d1",
      "execute",
      "zihaf",
      "--remote",
      "--json",
      "--command",
      sql.join(";\n"),
    ],
    { cwd: join(import.meta.dir, ".."), stderr: "inherit" },
  );
  const out = run.stdout.toString();
  if (!run.success) throw new Error(`wrangler failed: ${plain(out)}`);
  return (JSON.parse(out) as { results: Row[] }[]).map((r) => r.results);
}

if (import.meta.main) {
  try {
    const command = commandFor(process.argv.slice(2), new Date());
    console.log(command.show(onProduction(command.sql)));
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  }
}
