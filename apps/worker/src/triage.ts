// SPDX-License-Identifier: GPL-2.0-only
// The hourly triage job (ADR-022, FR-REP-01): opens an issue in the private
// triage repository for each report that has none yet and records its
// number. A failed run leaves the rest for the next hour. Reports' own text
// goes in fenced blocks, so nothing a reporter typed becomes a mention, a
// link or markup. It resolves reports whose issue was closed (#151,
// App. B): the close reason sets the status, and what the reporter typed is
// always cleared here and from the issue's body, which the job rewrites
// whole; no label keeps it (ADR-050). What the reporter typed goes 90 days
// after the report was sent all the same, though its issue is still open.
// First of all, retention: that clearing in D1, and deletion 24 months after
// resolution.
import type { Db, Env, Statement } from "./env.ts";
import { ulid } from "./report.ts";

/** Issues opened per run: well inside GitHub's rate limits. */
export const PER_RUN = 20;
/** Issues asked about per GraphQL query, and queries per run at most: 500 open reports a run. */
export const ASK_PER_QUERY = 100;
export const QUERIES_PER_RUN = 5;
/**
 * Calls a run makes to GitHub and D1 together. A Worker invocation on the
 * Free plan may make 50 subrequests, D1 queries included, a `batch()`
 * counting as one (developers.cloudflare.com/workers/platform/limits/ and
 * /d1/platform/limits/, read 14 December 2026). What does not fit waits
 * for the next run.
 */
export const CALLS_PER_RUN = 50;

/** Issues whose text is overdue, edited per run at most: the rest of the run keeps its share of the calls. */
export const EDITS_PER_RUN = 10;

/** The run's calls left. Retention's one call is set aside before the others. */
class Budget {
  #left: number;
  constructor(total: number) {
    this.#left = total;
  }
  /** Takes `n` calls if, with `keep` more still left after, they fit. */
  take(n: number, keep = 0): boolean {
    if (this.#left - n < keep) return false;
    this.#left -= n;
    return true;
  }
}
/** GitHub's close reason → the report's status. Any other reason counts as fixed. */
const STATUS_FOR: Record<string, "fixed" | "wont_fix" | "duplicate"> = {
  completed: "fixed",
  not_planned: "wont_fix",
  duplicate: "duplicate",
};
/** Said in an issue whose reporter's text was removed at resolution (App. B). */
export const REMOVED = "_The reporter's text, word and note were removed at resolution (App. B)._";
/** How long what a reporter typed is kept while the report is open (ADR-050). The privacy page and the report form state it; apps/web/test/privacy.test.tsx reads this line. */
export const TEXT_DAYS = 90;
/** Said in an issue whose reporter's text was removed at that age. */
export const EXPIRED = `_The reporter's text, word and note were removed ${TEXT_DAYS} days after the report was sent (App. B)._`;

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
/** A report that has an issue. */
interface Filed extends Row {
  issue: number;
  uncleared: string | null;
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

type IssueState =
  | { kind: "open" }
  | { kind: "unknown" }
  | { kind: "missing" }
  | { kind: "closed"; reason: string };

/**
 * The state of these issues, asked by number in one GraphQL query; null
 * if GitHub does not answer. GitHub answers an issue it does not have
 * with a null node and an error beside the others: that is "missing".
 */
async function issueStates(
  repo: string,
  token: string,
  numbers: readonly number[],
  fetcher: NonNullable<TriageDeps["fetch"]>,
): Promise<Map<number, IssueState> | null> {
  const [owner, name] = repo.split("/");
  const fields = numbers
    .map((n) => `i${n}: issue(number: ${n}) { number state stateReason }`)
    .join(" ");
  const res = await fetcher(`${API}/graphql`, {
    method: "POST",
    headers: headers(token),
    body: JSON.stringify({
      query: `query($owner: String!, $name: String!) { repository(owner: $owner, name: $name) { ${fields} } }`,
      variables: { owner, name },
    }),
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  const body: unknown = res?.ok ? await res.json().catch(() => null) : null;
  const found = (body as { data?: { repository?: unknown } } | null)?.data?.repository;
  if (typeof found !== "object" || found === null) return null;
  const nodes = found as Record<string, unknown>;
  // Only GitHub's NOT_FOUND for that very issue means it is gone; a null
  // node for any other reason (a limit, a timeout) is not taken as deleted.
  const errors = (body as { errors?: unknown }).errors;
  const notFound = new Set(
    (Array.isArray(errors) ? errors : []).flatMap((e) => {
      const { type, path } = (e ?? {}) as { type?: unknown; path?: unknown };
      return type === "NOT_FOUND" && Array.isArray(path) && typeof path[1] === "string"
        ? [path[1]]
        : [];
    }),
  );
  const out = new Map<number, IssueState>();
  for (const n of numbers) {
    const node = nodes[`i${n}`];
    if (node === null) {
      out.set(n, { kind: notFound.has(`i${n}`) ? "missing" : "unknown" });
      continue;
    }
    const i = node as { state?: unknown; stateReason?: unknown } | undefined;
    if (typeof i !== "object" || i.state === undefined) {
      out.set(n, { kind: "unknown" });
      continue;
    }
    if (i.state !== "CLOSED") {
      out.set(n, { kind: "open" });
      continue;
    }
    out.set(n, {
      kind: "closed",
      reason: typeof i.stateReason === "string" ? i.stateReason.toLowerCase() : "completed",
    });
  }
  return out;
}

/**
 * Rewrites an issue's body whole, without what the reporter typed and with a
 * line that says why. False if GitHub did not do it.
 */
async function clearBody(
  repo: string,
  token: string,
  r: Filed,
  why: string,
  fetcher: NonNullable<TriageDeps["fetch"]>,
): Promise<boolean> {
  const cleared = issueFor({ ...r, text: null, word: null, note: null }).body;
  const res = await fetcher(`${API}/repos/${repo}/issues/${r.issue}`, {
    method: "PATCH",
    headers: headers(token),
    body: JSON.stringify({ body: `${cleared}\n\n${why}` }),
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  return res?.ok === true;
}

export interface TriageDeps {
  readonly fetch?: (input: string, init: RequestInit) => Promise<Response>;
  readonly now?: () => Date;
}

/**
 * One run: retention, edits of issues whose text is overdue, issues for
 * untriaged reports, then resolutions, within CALLS_PER_RUN. Each stage is
 * guarded on its own: a database or GitHub failure fails the run (the next
 * one tries again), never the Worker. Retention is first, so text past its
 * age is never put in an issue, and it needs nothing from GitHub.
 */
export async function triage(
  env: Env,
  deps: TriageDeps = {},
): Promise<{ opened: number; resolved: number; failed: boolean }> {
  const db: Db | undefined = env.DB;
  const repo = env.TRIAGE_REPO;
  const token = env.TRIAGE_TOKEN;
  if (!db) return { opened: 0, resolved: 0, failed: false };
  const now = (deps.now ?? (() => new Date()))();
  const kept = await retain(db, now).then(
    () => true,
    () => false,
  );
  if (!repo || !token) return { opened: 0, resolved: 0, failed: !kept };
  const fetcher = deps.fetch ?? fetch;
  // Retention took one call.
  const budget = new Budget(CALLS_PER_RUN - 1);
  const lost = { opened: 0, resolved: 0, failed: true };
  const e = await editOverdue(db, repo, token, fetcher, now, budget).catch(() => lost);
  const o = await openIssues(db, repo, token, fetcher, now, budget).catch(() => lost);
  // Resolution runs even if an issue could not be opened: one report
  // GitHub refuses must not hold up the others' resolutions.
  const r = await resolve(db, repo, token, fetcher, now, budget).catch(() => lost);
  return {
    opened: o.opened,
    resolved: r.resolved,
    failed: !kept || e.failed || o.failed || r.failed,
  };
}

/**
 * Takes the text out of the issues of reports that retention cleared in D1,
 * open or closed, longest owed first, EDITS_PER_RUN a run. One GitHub refuses
 * goes to the back, so it holds up no other.
 */
async function editOverdue(
  db: Db,
  repo: string,
  token: string,
  fetcher: NonNullable<TriageDeps["fetch"]>,
  now: Date,
  budget: Budget,
): Promise<{ failed: boolean }> {
  if (!budget.take(1)) return { failed: false };
  const { results } = await db
    .prepare(
      `SELECT id, time, kind, text, word, expected, note, engine_version, lexicon_version,
         catalogue_version, g2p_version, config_hash, output, issue, uncleared
       FROM reports WHERE uncleared IS NOT NULL AND issue IS NOT NULL
       ORDER BY uncleared, id LIMIT ?`,
    )
    .bind(EDITS_PER_RUN)
    .all<Filed>();
  const time = now.toISOString();
  const writes: Statement[] = [];
  let failed = false;
  for (const r of results) {
    if (!budget.take(1, 1)) break;
    if (!(await clearBody(repo, token, r, EXPIRED, fetcher))) {
      failed = true;
      writes.push(db.prepare("UPDATE reports SET uncleared = ? WHERE id = ?").bind(time, r.id));
      continue;
    }
    writes.push(
      db.prepare("UPDATE reports SET uncleared = NULL WHERE id = ?").bind(r.id),
      db
        .prepare(
          "INSERT INTO audit_log (id, time, actor, action, target, detail) VALUES (?, ?, ?, ?, ?, ?)",
        )
        .bind(ulid(now.getTime()), time, "triage", "issue.cleared", r.id, `#${r.issue}`),
    );
  }
  // The call was set aside with the first edit.
  if (writes.length > 0 && budget.take(1)) await db.batch(writes);
  return { failed };
}

/**
 * Opens an issue for each untriaged report, oldest first, PER_RUN a run,
 * and records the numbers in one batch.
 */
async function openIssues(
  db: Db,
  repo: string,
  token: string,
  fetcher: NonNullable<TriageDeps["fetch"]>,
  now: Date,
  budget: Budget,
): Promise<{ opened: number; failed: boolean }> {
  if (!budget.take(1)) return { opened: 0, failed: false };
  const { results } = await db
    .prepare(
      `SELECT id, time, kind, text, word, expected, note, engine_version, lexicon_version,
         catalogue_version, g2p_version, config_hash, output
       FROM reports WHERE issue IS NULL AND status = 'new' ORDER BY time, id LIMIT ?`,
    )
    .bind(PER_RUN)
    .all<Row>();
  const time = now.toISOString();
  const writes: Statement[] = [];
  let failed = false;
  // Each issue is one call; the batch that records them is one more.
  for (const r of results) {
    if (!budget.take(1, 1)) break;
    const res = await fetcher(`${API}/repos/${repo}/issues`, {
      method: "POST",
      headers: headers(token),
      body: JSON.stringify(issueFor(r)),
      signal: AbortSignal.timeout(10_000),
    }).catch(() => null);
    // At least once: if recording the number fails after GitHub opened the
    // issue, the next run opens another; a maintainer closes one of the two
    // as a duplicate.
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
    writes.push(
      db.prepare("UPDATE reports SET issue = ?, updated = ? WHERE id = ?").bind(issue, time, r.id),
      db
        .prepare(
          "INSERT INTO audit_log (id, time, actor, action, target, detail) VALUES (?, ?, ?, ?, ?, ?)",
        )
        .bind(ulid(now.getTime()), time, "triage", "issue.opened", r.id, String(issue)),
    );
  }
  if (writes.length > 0 && budget.take(1)) await db.batch(writes);
  return { opened: writes.length / 2, failed };
}

/** Retention (App. B), in months. The privacy page states it; apps/web/test/privacy.test.tsx reads this line. */
export const RETENTION_MONTHS = 24;
/**
 * Retention (App. B), in one batch: what a reporter typed goes TEXT_DAYS after
 * the report was sent, whatever its status, and a report with an issue is
 * marked as owing its edit, by the time it was sent, which is before any
 * refused edit's; resolved reports go 24 months after resolution,
 * audit entries 24 months after they are written. `updated` stays: the 24
 * months count from it.
 */
async function retain(db: Db, now: Date): Promise<void> {
  const cutoff = new Date(now);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - RETENTION_MONTHS);
  const typedBefore = new Date(now.getTime() - TEXT_DAYS * 86_400_000);
  await db.batch([
    db
      .prepare(
        `UPDATE reports SET text = NULL, word = NULL, note = NULL,
           uncleared = CASE WHEN issue IS NULL THEN NULL ELSE time END
         WHERE time <= ? AND (text IS NOT NULL OR word IS NOT NULL OR note IS NOT NULL)`,
      )
      .bind(typedBefore.toISOString()),
    db
      .prepare(
        "DELETE FROM reports WHERE status IN ('fixed', 'wont_fix', 'duplicate') AND updated < ?",
      )
      .bind(cutoff.toISOString()),
    db.prepare("DELETE FROM audit_log WHERE time < ?").bind(cutoff.toISOString()),
  ]);
}

/**
 * Resolves the open reports whose issue is closed or deleted (#151). Each
 * open report's own issue is asked about by number, least recently
 * checked first, ASK_PER_QUERY to a query; an issue still open is marked
 * checked and goes to the back. The issue's body is rewritten before the
 * report is written resolved, so a report is never resolved while its
 * issue still shows text that should be gone. Each query's resolutions
 * and checks are written in one batch. An issue that cannot be edited is
 * retried later and holds up no other; one the budget does not reach
 * waits at the front for the next run.
 */
async function resolve(
  db: Db,
  repo: string,
  token: string,
  fetcher: NonNullable<TriageDeps["fetch"]>,
  now: Date,
  budget: Budget,
): Promise<{ resolved: number; failed: boolean }> {
  if (!budget.take(1)) return { resolved: 0, failed: false };
  const { results: open } = await db
    .prepare(
      `SELECT id, time, kind, text, word, expected, note, engine_version, lexicon_version,
         catalogue_version, g2p_version, config_hash, output, issue, uncleared
       FROM reports WHERE issue IS NOT NULL AND status IN ('new', 'triaged')
       ORDER BY checked IS NOT NULL, checked, id LIMIT ?`,
    )
    .bind(ASK_PER_QUERY * QUERIES_PER_RUN)
    .all<Filed>();
  const time = now.toISOString();
  let resolved = 0;
  let failed = false;
  for (let at = 0; at < open.length; at += ASK_PER_QUERY) {
    // The query, and the batch that records what it found, both taken now.
    if (!budget.take(2)) break;
    const batch = open.slice(at, at + ASK_PER_QUERY);
    const states = await issueStates(
      repo,
      token,
      batch.map((r) => r.issue),
      fetcher,
    );
    if (states === null) return { resolved, failed: true };
    const writes: Statement[] = [];
    for (const r of batch) {
      const state = states.get(r.issue) ?? { kind: "unknown" };
      if (state.kind === "open" || state.kind === "unknown") {
        writes.push(db.prepare("UPDATE reports SET checked = ? WHERE id = ?").bind(time, r.id));
        continue;
      }
      // GitHub says the issue does not exist: there is no body left to clean.
      const reason = state.kind === "missing" ? "deleted" : state.reason;
      const status = state.kind === "missing" ? "wont_fix" : (STATUS_FOR[reason] ?? "fixed");
      // An issue still owed an edit (editOverdue) holds text that D1 no longer has.
      const typed = r.text !== null || r.word !== null || r.note !== null || r.uncleared !== null;
      // Always cleared, whatever the issue's labels (ADR-050).
      if (state.kind === "closed" && typed) {
        // Not left checked: it waits at the front for the next run.
        if (!budget.take(1)) continue;
        if (!(await clearBody(repo, token, r, REMOVED, fetcher))) {
          failed = true;
          writes.push(db.prepare("UPDATE reports SET checked = ? WHERE id = ?").bind(time, r.id));
          continue;
        }
      }
      writes.push(
        db
          .prepare(
            `UPDATE reports SET status = ?, resolution = ?, updated = ?,
               text = NULL, word = NULL, note = NULL, uncleared = NULL WHERE id = ?`,
          )
          .bind(status, reason, time, r.id),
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
            `${status} #${r.issue}`,
          ),
      );
      resolved++;
    }
    // Its call was taken with the query's.
    if (writes.length > 0) await db.batch(writes);
  }
  return { resolved, failed };
}
