// SPDX-License-Identifier: GPL-2.0-only
// The hourly triage job (ADR-022, FR-REP-01): opens an issue in the private
// triage repository for each report that has none yet and records its
// number. A failed run leaves the rest for the next hour. Reports' own text
// goes in fenced blocks, so nothing a reporter typed becomes a mention, a
// link or markup. Also applies retention (App. B): 24 months.
import type { Db, Env } from "./env.ts";
import { ulid } from "./report.ts";

/** Issues opened per run: well inside GitHub's rate limits. */
export const PER_RUN = 20;

interface Row {
  id: string;
  time: string;
  kind: string;
  text: string | null;
  word: string | null;
  expected: string | null;
  note: string | null;
  engine_version: string;
  lexicon_version: string;
  catalogue_version: string;
  g2p_version: string | null;
  config_hash: string;
  output: string;
}

/** A fence longer than any run of backticks in the text. */
export function fenced(text: string, info = ""): string {
  const longest = Math.max(2, ...Array.from(text.matchAll(/`+/g), (m) => m[0].length));
  const fence = "`".repeat(longest + 1);
  return `${fence}${info}\n${text}\n${fence}`;
}

export function issueFor(r: Row): { title: string; body: string } {
  const parts = [
    `Report \`${r.id}\` (${r.kind}), ${r.time}.`,
    "",
    `Versions: engine \`${r.engine_version}\`, lexicon \`${r.lexicon_version}\`, catalogue \`${r.catalogue_version}\`, g2p \`${r.g2p_version ?? "none"}\`, config \`${r.config_hash}\`.`,
    "",
  ];
  for (const [label, value] of [
    ["Text (with the reporter's consent)", r.text],
    ["Word (with the reporter's consent)", r.word],
    ["Expected", r.expected],
    ["Note", r.note],
  ] as const)
    if (value !== null) parts.push(`**${label}**`, "", fenced(value), "");
  parts.push("**Engine output**", "", fenced(r.output, "json"));
  return { title: `Report ${r.id}: ${r.kind}`, body: parts.join("\n") };
}

export interface TriageDeps {
  readonly fetch?: (input: string, init: RequestInit) => Promise<Response>;
  readonly now?: () => Date;
}

/** One run: issues for untriaged reports, then retention. Counts what it did. */
export async function triage(
  env: Env,
  deps: TriageDeps = {},
): Promise<{ opened: number; failed: boolean }> {
  const db: Db | undefined = env.DB;
  if (!db || !env.TRIAGE_REPO || !env.TRIAGE_TOKEN) return { opened: 0, failed: false };
  const fetcher = deps.fetch ?? fetch;
  const now = (deps.now ?? (() => new Date()))();
  const { results } = await db
    .prepare(
      `SELECT id, time, kind, text, word, expected, note, engine_version, lexicon_version,
         catalogue_version, g2p_version, config_hash, output
       FROM reports WHERE issue IS NULL AND status = 'new' ORDER BY time, id LIMIT ?`,
    )
    .bind(PER_RUN)
    .all<Row>();
  let opened = 0;
  let failed = false;
  for (const r of results) {
    const res = await fetcher(`https://api.github.com/repos/${env.TRIAGE_REPO}/issues`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${env.TRIAGE_TOKEN}`,
        accept: "application/vnd.github+json",
        "x-github-api-version": "2022-11-28",
        "user-agent": "zihaf-triage",
        "content-type": "application/json",
      },
      body: JSON.stringify(issueFor(r)),
      signal: AbortSignal.timeout(10_000),
    }).catch(() => null);
    // At least once: if recording the number fails after GitHub opened the
    // issue, the next run opens another, which triage closes as a duplicate.
    const issue = res?.ok
      ? await res.json().then(
          (b: unknown) => (b as { number?: unknown }).number,
          () => undefined,
        )
      : undefined;
    if (typeof issue !== "number") {
      // GitHub is down or refusing: the next run tries again.
      failed = true;
      break;
    }
    const time = now.toISOString();
    await db.batch([
      db.prepare("UPDATE reports SET issue = ?, updated = ? WHERE id = ?").bind(issue, time, r.id),
      db
        .prepare(
          "INSERT INTO audit_log (id, time, actor, action, target, detail) VALUES (?, ?, ?, ?, ?, ?)",
        )
        .bind(ulid(now.getTime()), time, "triage", "issue.opened", r.id, String(issue)),
    ]);
    opened++;
  }
  // Retention (App. B): resolved reports and audit entries go after 24 months.
  const cutoff = new Date(now);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - 24);
  await db.batch([
    db
      .prepare(
        "DELETE FROM reports WHERE status IN ('fixed', 'wont_fix', 'duplicate') AND updated < ?",
      )
      .bind(cutoff.toISOString()),
    db.prepare("DELETE FROM audit_log WHERE time < ?").bind(cutoff.toISOString()),
  ]);
  return { opened, failed };
}
