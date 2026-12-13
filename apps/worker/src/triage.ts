// SPDX-License-Identifier: GPL-2.0-only
// The hourly triage job (ADR-022, FR-REP-01): opens an issue in the private
// triage repository for each report that has none yet and records its
// number. A failed run leaves the rest for the next hour. Reports' own text
// goes in fenced blocks, so nothing a reporter typed becomes a mention, a
// link or markup. It then resolves reports whose issue was closed (#151,
// App. B): the close reason sets the status, and unless the issue carries
// the `corpus` label, what the reporter typed is cleared here and from the
// issue's body, which the job rewrites whole. Last, retention: 24 months
// after resolution.
import type { Db, Env } from "./env.ts";
import { ulid } from "./report.ts";

/** Issues opened per run: well inside GitHub's rate limits. */
export const PER_RUN = 20;
/** Issues asked about per GraphQL query, and queries per run: 1000 open reports a run. */
export const ASK_PER_QUERY = 100;
export const QUERIES_PER_RUN = 10;
/** The label that keeps a report's text for the regression corpus (App. B). */
export const CORPUS_LABEL = "corpus";
/** GitHub's close reason → the report's status. Any other reason counts as fixed. */
const STATUS_FOR: Record<string, "fixed" | "wont_fix" | "duplicate"> = {
  completed: "fixed",
  not_planned: "wont_fix",
  duplicate: "duplicate",
};
/** Said in an issue whose reporter's text was removed at resolution (App. B). */
export const REMOVED = "_The reporter's text, word and note were removed at resolution (App. B)._";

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

interface IssueState {
  number: number;
  closed: boolean;
  /** GitHub's close reason in lower case: completed, not_planned, duplicate, … */
  reason: string;
  labels: string[];
}

/**
 * The state of these issues, asked by number in one GraphQL query. An
 * issue GitHub does not have is left out; null if GitHub does not answer.
 */
async function issueStates(
  repo: string,
  token: string,
  numbers: readonly number[],
  fetcher: NonNullable<TriageDeps["fetch"]>,
): Promise<IssueState[] | null> {
  const [owner, name] = repo.split("/");
  const fields = numbers
    .map(
      (n) =>
        `i${n}: issue(number: ${n}) { number state stateReason labels(first: 50) { nodes { name } } }`,
    )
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
  // Partial data is still data: GitHub answers a missing issue with a null
  // node and an error beside the others.
  if (typeof found !== "object" || found === null) return null;
  const out: IssueState[] = [];
  for (const node of Object.values(found as Record<string, unknown>)) {
    if (typeof node !== "object" || node === null) continue;
    const i = node as {
      number?: unknown;
      state?: unknown;
      stateReason?: unknown;
      labels?: unknown;
    };
    if (typeof i.number !== "number") continue;
    const nodes = (i.labels as { nodes?: unknown } | null)?.nodes;
    out.push({
      number: i.number,
      closed: i.state === "CLOSED",
      reason: typeof i.stateReason === "string" ? i.stateReason.toLowerCase() : "completed",
      labels: Array.isArray(nodes)
        ? nodes.flatMap((l) =>
            typeof (l as { name?: unknown })?.name === "string"
              ? [(l as { name: string }).name]
              : [],
          )
        : [],
    });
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
  // A database error fails the run, not the Worker; retention still runs.
  const resolved = failed
    ? 0
    : await resolve(db, env.TRIAGE_REPO, env.TRIAGE_TOKEN, fetcher, now).then(
        (r) => {
          if (r.failed) failed = true;
          return r.resolved;
        },
        () => {
          failed = true;
          return 0;
        },
      );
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
 * Resolves the open reports whose issue is closed (#151). Each open
 * report's own issue is asked about by number, oldest first, up to
 * QUERIES_PER_RUN × ASK_PER_QUERY a run. The issue's body is rewritten
 * before the report is marked resolved, so a report is never resolved
 * while its issue still shows text that should be gone. An issue that
 * cannot be edited stays open for the next run and holds up no other.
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
         catalogue_version, g2p_version, config_hash, output, issue
       FROM reports WHERE issue IS NOT NULL AND status IN ('new', 'triaged')
       ORDER BY updated, id LIMIT ?`,
    )
    .bind(ASK_PER_QUERY * QUERIES_PER_RUN)
    .all<Row & { issue: number }>();
  let resolved = 0;
  let failed = false;
  for (let at = 0; at < open.length; at += ASK_PER_QUERY) {
    const batch = open.slice(at, at + ASK_PER_QUERY);
    const states = await issueStates(
      repo,
      token,
      batch.map((r) => r.issue),
      fetcher,
    );
    if (states === null) return { resolved, failed: true };
    const byIssue = new Map(batch.map((r) => [r.issue, r]));
    for (const issue of states) {
      const r = byIssue.get(issue.number);
      if (!r || !issue.closed) continue;
      const keep = issue.labels.includes(CORPUS_LABEL);
      const status = STATUS_FOR[issue.reason] ?? "fixed";
      const typed = r.text !== null || r.word !== null || r.note !== null;
      if (typed && !keep) {
        const cleared = issueFor({ ...r, text: null, word: null, note: null }).body;
        const res = await fetcher(`${API}/repos/${repo}/issues/${issue.number}`, {
          method: "PATCH",
          headers: headers(token),
          body: JSON.stringify({ body: `${cleared}\n\n${REMOVED}` }),
          signal: AbortSignal.timeout(10_000),
        }).catch(() => null);
        if (!res?.ok) {
          failed = true;
          continue;
        }
      }
      const time = now.toISOString();
      const update = keep
        ? db.prepare("UPDATE reports SET status = ?, resolution = ?, updated = ? WHERE id = ?")
        : db.prepare(
            `UPDATE reports SET status = ?, resolution = ?, updated = ?,
               text = NULL, word = NULL, note = NULL WHERE id = ?`,
          );
      await db.batch([
        update.bind(status, keep ? `${issue.reason}+${CORPUS_LABEL}` : issue.reason, time, r.id),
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
  }
  return { resolved, failed };
}
