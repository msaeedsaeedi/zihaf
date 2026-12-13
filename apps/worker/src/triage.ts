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
/** Issues asked about per GraphQL query, and queries per run: 500 open reports a run. */
export const ASK_PER_QUERY = 100;
export const QUERIES_PER_RUN = 5;
/**
 * Issue bodies rewritten per run. With PER_RUN openings and the queries,
 * a run makes at most 45 requests, inside the 50 a Worker invocation may
 * make on the Free plan.
 */
export const EDITS_PER_RUN = 20;
/** Labels read per issue; an issue with more is left open, not guessed at. */
const LABELS = 100;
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

type IssueState =
  | { kind: "open" }
  | { kind: "unknown" }
  | { kind: "tooManyLabels" }
  | { kind: "missing" }
  | { kind: "closed"; reason: string; labels: string[] };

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
    .map(
      (n) =>
        `i${n}: issue(number: ${n}) { number state stateReason labels(first: ${LABELS}) { totalCount nodes { name } } }`,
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
  if (typeof found !== "object" || found === null) return null;
  const nodes = found as Record<string, unknown>;
  const out = new Map<number, IssueState>();
  for (const n of numbers) {
    const node = nodes[`i${n}`];
    if (node === null) {
      out.set(n, { kind: "missing" });
      continue;
    }
    const i = node as { state?: unknown; stateReason?: unknown; labels?: unknown } | undefined;
    if (typeof i !== "object" || i.state === undefined) {
      out.set(n, { kind: "unknown" });
      continue;
    }
    if (i.state !== "CLOSED") {
      out.set(n, { kind: "open" });
      continue;
    }
    const labels = i.labels as { totalCount?: unknown; nodes?: unknown } | null;
    const list = Array.isArray(labels?.nodes) ? labels.nodes : [];
    if (typeof labels?.totalCount !== "number" || labels.totalCount > list.length) {
      out.set(n, { kind: "tooManyLabels" });
      continue;
    }
    out.set(n, {
      kind: "closed",
      reason: typeof i.stateReason === "string" ? i.stateReason.toLowerCase() : "completed",
      labels: list.flatMap((l) =>
        typeof (l as { name?: unknown })?.name === "string" ? [(l as { name: string }).name] : [],
      ),
    });
  }
  return out;
}

export interface TriageDeps {
  readonly fetch?: (input: string, init: RequestInit) => Promise<Response>;
  readonly now?: () => Date;
}

/**
 * One run: issues for untriaged reports, resolutions, then retention.
 * Each stage is guarded on its own: a database or GitHub failure fails
 * the run (the next one tries again), never the Worker, and retention
 * runs whatever happened before it.
 */
export async function triage(
  env: Env,
  deps: TriageDeps = {},
): Promise<{ opened: number; resolved: number; failed: boolean }> {
  const db: Db | undefined = env.DB;
  const repo = env.TRIAGE_REPO;
  const token = env.TRIAGE_TOKEN;
  if (!db || !repo || !token) return { opened: 0, resolved: 0, failed: false };
  const fetcher = deps.fetch ?? fetch;
  const now = (deps.now ?? (() => new Date()))();
  const lost = { opened: 0, resolved: 0, failed: true };
  const o = await openIssues(db, repo, token, fetcher, now).catch(() => lost);
  // GitHub refusing to open issues will not answer questions either.
  const r = o.failed ? lost : await resolve(db, repo, token, fetcher, now).catch(() => lost);
  const kept = await retain(db, now).then(
    () => true,
    () => false,
  );
  return { opened: o.opened, resolved: r.resolved, failed: o.failed || r.failed || !kept };
}

/** Opens an issue for each untriaged report, oldest first, PER_RUN a run. */
async function openIssues(
  db: Db,
  repo: string,
  token: string,
  fetcher: NonNullable<TriageDeps["fetch"]>,
  now: Date,
): Promise<{ opened: number; failed: boolean }> {
  const { results } = await db
    .prepare(
      `SELECT id, time, kind, text, word, expected, note, engine_version, lexicon_version,
         catalogue_version, g2p_version, config_hash, output
       FROM reports WHERE issue IS NULL AND status = 'new' ORDER BY time, id LIMIT ?`,
    )
    .bind(PER_RUN)
    .all<Row>();
  let opened = 0;
  for (const r of results) {
    const res = await fetcher(`${API}/repos/${repo}/issues`, {
      method: "POST",
      headers: headers(token),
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
    // GitHub is down or refusing: the next run tries again.
    if (typeof issue !== "number") return { opened, failed: true };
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
  return { opened, failed: false };
}

/** Retention (App. B): resolved reports and audit entries go 24 months after resolution. */
async function retain(db: Db, now: Date): Promise<void> {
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
}

/**
 * Resolves the open reports whose issue is closed or gone (#151). Each
 * open report's own issue is asked about by number, least recently
 * checked first, ASK_PER_QUERY × QUERIES_PER_RUN a run; an issue still
 * open is marked checked and goes to the back. The issue's body is
 * rewritten before the report is marked resolved, so a report is never
 * resolved while its issue still shows text that should be gone. An issue
 * that cannot be edited is retried later and holds up no other.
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
       ORDER BY checked IS NOT NULL, checked, id LIMIT ?`,
    )
    .bind(ASK_PER_QUERY * QUERIES_PER_RUN)
    .all<Row & { issue: number }>();
  const time = now.toISOString();
  let resolved = 0;
  let edits = 0;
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
    const checked: string[] = [];
    for (const r of batch) {
      const state = states.get(r.issue) ?? { kind: "unknown" };
      if (state.kind === "open" || state.kind === "unknown" || state.kind === "tooManyLabels") {
        checked.push(r.id);
        continue;
      }
      // A deleted issue has no body left to clean; its report is done.
      const reason = state.kind === "missing" ? "deleted" : state.reason;
      const keep = state.kind === "closed" && state.labels.includes(CORPUS_LABEL);
      const status = state.kind === "missing" ? "wont_fix" : (STATUS_FOR[reason] ?? "fixed");
      const typed = r.text !== null || r.word !== null || r.note !== null;
      if (state.kind === "closed" && typed && !keep) {
        // Past the run's share, it waits at the front for the next run.
        if (edits >= EDITS_PER_RUN) continue;
        edits++;
        const cleared = issueFor({ ...r, text: null, word: null, note: null }).body;
        const res = await fetcher(`${API}/repos/${repo}/issues/${r.issue}`, {
          method: "PATCH",
          headers: headers(token),
          body: JSON.stringify({ body: `${cleared}\n\n${REMOVED}` }),
          signal: AbortSignal.timeout(10_000),
        }).catch(() => null);
        if (!res?.ok) {
          failed = true;
          checked.push(r.id);
          continue;
        }
      }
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
            `${status} #${r.issue}`,
          ),
      ]);
      resolved++;
    }
    if (checked.length > 0)
      await db.batch(
        checked.map((id) =>
          db.prepare("UPDATE reports SET checked = ? WHERE id = ?").bind(time, id),
        ),
      );
  }
  return { resolved, failed };
}
