// SPDX-License-Identifier: GPL-2.0-only
// The hourly triage job (ADR-022, FR-REP-01): opens an issue in the private
// triage repository for each report that has none yet and records its
// number. A failed run leaves the rest for the next hour. Reports' own text
// goes in fenced blocks, so nothing a reporter typed becomes a mention, a
// link or markup. It then resolves reports whose issue was closed (#151,
// App. B): the close reason sets the status, and unless the issue carries
// the `corpus` label, what the reporter typed is cleared here and from the
// issue's body. Last, retention: 24 months after resolution.
import type { Db, Env } from "./env.ts";
import { ulid } from "./report.ts";

/** Issues opened per run: well inside GitHub's rate limits. */
export const PER_RUN = 20;
/** Pages of closed issues read per run (100 each); the rest wait for the next run. */
export const CLOSED_PAGES = 5;
/** The label that keeps a report's text for the regression corpus (App. B). */
export const CORPUS_LABEL = "corpus";
/** GitHub's close reason → the report's status. Any other reason counts as completed. */
const STATUS_FOR: Record<string, "fixed" | "wont_fix" | "duplicate"> = {
  completed: "fixed",
  not_planned: "wont_fix",
  duplicate: "duplicate",
};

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

const API = "https://api.github.com";
const headers = (token: string): Record<string, string> => ({
  authorization: `Bearer ${token}`,
  accept: "application/vnd.github+json",
  "x-github-api-version": "2022-11-28",
  "user-agent": "zihaf-triage",
  "content-type": "application/json",
});

interface ClosedIssue {
  number: number;
  state_reason: string | null;
  labels: string[];
}

/** Closed issues updated since `since`, oldest first; null if GitHub fails. */
async function closedIssues(
  repo: string,
  token: string,
  since: string,
  fetcher: NonNullable<TriageDeps["fetch"]>,
): Promise<ClosedIssue[] | null> {
  const out: ClosedIssue[] = [];
  for (let page = 1; page <= CLOSED_PAGES; page++) {
    const q = new URLSearchParams({
      state: "closed",
      sort: "updated",
      direction: "asc",
      since,
      per_page: "100",
      page: String(page),
    });
    const res = await fetcher(`${API}/repos/${repo}/issues?${q.toString()}`, {
      method: "GET",
      headers: headers(token),
      signal: AbortSignal.timeout(10_000),
    }).catch(() => null);
    const list: unknown = res?.ok ? await res.json().catch(() => null) : null;
    if (!Array.isArray(list)) return null;
    for (const i of list as Record<string, unknown>[]) {
      // The issues API lists pull requests too.
      if (typeof i["number"] !== "number" || "pull_request" in i) continue;
      const labels = Array.isArray(i["labels"])
        ? (i["labels"] as unknown[]).flatMap((l) =>
            typeof l === "string"
              ? [l]
              : typeof (l as { name?: unknown })?.name === "string"
                ? [(l as { name: string }).name]
                : [],
          )
        : [];
      out.push({
        number: i["number"],
        state_reason: typeof i["state_reason"] === "string" ? i["state_reason"] : null,
        labels,
      });
    }
    if (list.length < 100) break;
  }
  return out;
}

export interface TriageDeps {
  readonly fetch?: (input: string, init: RequestInit) => Promise<Response>;
  readonly now?: () => Date;
}

/** One run: issues for untriaged reports, resolutions, then retention. Counts what it did. */
export async function triage(
  env: Env,
  deps: TriageDeps = {},
): Promise<{ opened: number; resolved: number; failed: boolean }> {
  const db: Db | undefined = env.DB;
  if (!db || !env.TRIAGE_REPO || !env.TRIAGE_TOKEN)
    return { opened: 0, resolved: 0, failed: false };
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
    const res = await fetcher(`${API}/repos/${env.TRIAGE_REPO}/issues`, {
      method: "POST",
      headers: headers(env.TRIAGE_TOKEN),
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
  const resolved = failed
    ? 0
    : await resolve(db, env.TRIAGE_REPO, env.TRIAGE_TOKEN, fetcher, now).then((r) => {
        if (r.failed) failed = true;
        return r.resolved;
      });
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
  return { opened, resolved, failed };
}

/**
 * Resolves the open reports whose issue is closed (#151). The issue's body
 * is rewritten first, so a report is never marked resolved while its
 * issue still shows text that should be gone; a failure stops the run.
 */
async function resolve(
  db: Db,
  repo: string,
  token: string,
  fetcher: NonNullable<TriageDeps["fetch"]>,
  now: Date,
): Promise<{ resolved: number; failed: boolean }> {
  const { results: open } = await db
    .prepare(
      `SELECT id, time, kind, text, word, expected, note, engine_version, lexicon_version,
         catalogue_version, g2p_version, config_hash, output, issue, updated
       FROM reports WHERE issue IS NOT NULL AND status IN ('new', 'triaged')
       ORDER BY updated, id`,
    )
    .all<Row & { issue: number; updated: string }>();
  const first = open[0];
  if (!first) return { resolved: 0, failed: false };
  // An issue is closed after it was opened, and opening it set `updated`.
  const closed = await closedIssues(repo, token, first.updated, fetcher);
  if (closed === null) return { resolved: 0, failed: true };
  const byIssue = new Map(open.map((r) => [r.issue, r]));
  let resolved = 0;
  for (const issue of closed) {
    const r = byIssue.get(issue.number);
    if (!r) continue;
    const keep = issue.labels.includes(CORPUS_LABEL);
    const reason = issue.state_reason ?? "completed";
    const status = STATUS_FOR[reason] ?? "fixed";
    const typed = r.text !== null || r.word !== null || r.note !== null;
    if (typed && !keep) {
      const body = issueFor({ ...r, text: null, word: null, note: null }).body;
      const res = await fetcher(`${API}/repos/${repo}/issues/${issue.number}`, {
        method: "PATCH",
        headers: headers(token),
        body: JSON.stringify({ body }),
        signal: AbortSignal.timeout(10_000),
      }).catch(() => null);
      if (!res?.ok) return { resolved, failed: true };
    }
    const time = now.toISOString();
    const update = keep
      ? db.prepare("UPDATE reports SET status = ?, resolution = ?, updated = ? WHERE id = ?")
      : db.prepare(
          `UPDATE reports SET status = ?, resolution = ?, updated = ?,
             text = NULL, word = NULL, note = NULL WHERE id = ?`,
        );
    await db.batch([
      update.bind(status, keep ? `${reason}+${CORPUS_LABEL}` : reason, time, r.id),
      db
        .prepare(
          "INSERT INTO audit_log (id, time, actor, action, target, detail) VALUES (?, ?, ?, ?, ?, ?)",
        )
        .bind(
          ulid(now.getTime()),
          time,
          "triage",
          "report.resolved",
          r.id,
          `${status} #${issue.number}`,
        ),
    ]);
    resolved++;
  }
  return { resolved, failed: false };
}
