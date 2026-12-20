// SPDX-License-Identifier: GPL-2.0-only
// The synthetic check of the live site and API (WP-OPS-02, QR-13). Run every
// 30 minutes by .github/workflows/synthetic.yml, and by hand:
//
//   SITE=https://zihaf.msaeedsaeedi.workers.dev bun run --cwd apps/worker synthetic
//
// It reads the site and sends one request to the report intake that the
// intake refuses before it reads a body, so no report is ever sent (the
// report intake is not exercised with a body here). When a check fails it
// opens one issue, labelled `synthetic-check`, and closes that issue when the
// checks pass again. The checks' details are status codes and error names
// only: no response body is quoted, so nothing from the site reaches an issue.
import { createHash } from "node:crypto";

/** The production site. A preview or a local run passes SITE instead. */
export const SITE_DEFAULT = "https://zihaf.msaeedsaeedi.workers.dev";
/** The label on the issue the check opens; one open issue at a time. */
export const LABEL = "synthetic-check";
const TIMEOUT_MS = 15_000;

export interface Check {
  readonly name: string;
  readonly ok: boolean;
  readonly detail: string;
}

export type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

interface Outcome {
  readonly ok: boolean;
  readonly detail: string;
}

const errorName = (e: unknown): string => (e instanceof Error ? e.name : "unknown");

/** Runs one check; a network error fails it and says which kind of error it was. */
async function attempt(name: string, run: () => Promise<Outcome>): Promise<Check> {
  try {
    const o = await run();
    return { name, ok: o.ok, detail: o.detail };
  } catch (e) {
    return { name, ok: false, detail: `network error (${errorName(e)})` };
  }
}

const status = (res: Response): Outcome =>
  res.status === 200
    ? { ok: true, detail: "HTTP 200" }
    : { ok: false, detail: `HTTP ${res.status}` };

/**
 * The checks, in order: the home page, the manifest (version.json), each
 * artefact it names (fetched and checked against its SHA-256, which is what
 * the engine checks on a visitor's device), and the report intake's refusal
 * of a request from another origin. A manifest that is not a JSON object
 * ends the artefact checks; they cannot be named without it.
 */
export async function runChecks(site: string, fetcher: Fetcher = fetch): Promise<Check[]> {
  const get = (path: string) =>
    fetcher(`${site}${path}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  const checks: Check[] = [];

  checks.push(
    await attempt("site: home page", async () => {
      const res = await get("/");
      const out = status(res);
      if (!out.ok) return out;
      const type = res.headers.get("content-type") ?? "";
      return type.startsWith("text/html") ? out : { ok: false, detail: "not an HTML page" };
    }),
  );

  // A holder, so the narrowing below sees what the check wrote.
  const found: { manifest: Record<string, unknown> | null } = { manifest: null };
  checks.push(
    await attempt("site: version.json", async () => {
      const res = await get("/version.json");
      if (!res.ok) return status(res);
      const body: unknown = await res.json().catch(() => null);
      if (typeof body !== "object" || body === null || Array.isArray(body))
        return { ok: false, detail: "not a JSON object" };
      found.manifest = body as Record<string, unknown>;
      return { ok: true, detail: "HTTP 200" };
    }),
  );

  if (found.manifest !== null) {
    for (const [key, entry] of Object.entries(found.manifest)) {
      if (!isEntry(entry)) continue;
      const { file, sha256, bytes } = entry;
      checks.push(
        await attempt(`site: artefact ${key}`, async () => {
          if (!/^artefacts\/[\w.-]+$/.test(file) || file.includes(".."))
            return { ok: false, detail: "file name in the manifest is not an artefact" };
          const res = await get(`/${file}`);
          if (!res.ok) return status(res);
          const bytesOut = new Uint8Array(await res.arrayBuffer());
          const same =
            bytesOut.length === bytes &&
            createHash("sha256").update(bytesOut).digest("hex") === sha256;
          return same
            ? { ok: true, detail: "HTTP 200" }
            : { ok: false, detail: "bytes or SHA-256 differ from the manifest" };
        }),
      );
    }
  }

  checks.push(
    await attempt("api: intake refuses a request from another origin", async () => {
      // No Origin header and no body: the intake answers 403 before it reads a
      // body, so nothing is stored or triaged (app.ts).
      const res = await fetcher(`${site}/api/v1/reports`, {
        method: "POST",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (res.status !== 403) return { ok: false, detail: `HTTP ${res.status}` };
      const type = res.headers.get("content-type") ?? "";
      return type.includes("application/problem+json")
        ? { ok: true, detail: "HTTP 403" }
        : { ok: false, detail: "HTTP 403 without a problem" };
    }),
  );

  return checks;
}

function isEntry(v: unknown): v is { file: string; sha256: string; bytes: number } {
  if (typeof v !== "object" || v === null) return false;
  const e = v as Record<string, unknown>;
  return typeof e.file === "string" && typeof e.sha256 === "string" && typeof e.bytes === "number";
}

export type IssueAction =
  | { readonly action: "none" }
  | { readonly action: "opened"; readonly number: number }
  | { readonly action: "closed"; readonly number: number };

export interface SyncOptions {
  readonly repo: string;
  readonly token: string;
  readonly site: string;
  readonly results: readonly Check[];
  readonly runUrl: string;
  readonly fetch?: Fetcher;
  readonly now?: () => Date;
}

/**
 * Keeps one open issue in step with the checks: a failure with none open
 * opens one; a pass with one open comments and closes it; otherwise nothing.
 * A GitHub refusal throws, so the run stays red.
 */
export async function syncIssue(opts: SyncOptions): Promise<IssueAction> {
  const fetcher = opts.fetch ?? fetch;
  const api = `https://api.github.com/repos/${opts.repo}`;
  const headers = {
    authorization: `Bearer ${opts.token}`,
    accept: "application/vnd.github+json",
    "x-github-api-version": "2022-11-28",
    "user-agent": "zihaf-synthetic-check",
    "content-type": "application/json",
  };
  const send = async (method: string, path: string, body?: unknown): Promise<Response> => {
    const res = await fetcher(`${api}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`GitHub refused ${method} ${path}: HTTP ${res.status}`);
    return res;
  };

  // Issues and pull requests share the list; only an issue counts here.
  const listed = (await (
    await send("GET", `/issues?state=open&labels=${LABEL}&per_page=10`)
  ).json()) as { number?: unknown; pull_request?: unknown }[];
  const open = listed.find((i) => i.pull_request === undefined && typeof i.number === "number");
  const failed = opts.results.filter((c) => !c.ok);
  const now = (opts.now ?? (() => new Date()))().toISOString();

  if (failed.length > 0) {
    if (open) return { action: "none" };
    const lines = failed.map((c) => `- **${c.name}**: ${c.detail}`).join("\n");
    const created = (await (
      await send("POST", "/issues", {
        title: `Synthetic check failed: ${failed.map((c) => c.name).join(", ")}`,
        labels: [LABEL],
        body: [
          `The synthetic check of ${opts.site} failed at ${now} (WP-OPS-02, QR-13).`,
          "",
          lines,
          "",
          `Run: ${opts.runUrl}`,
          "",
          "The check closes this issue when it passes again. Details are status codes and error names only.",
        ].join("\n"),
      })
    ).json()) as { number: number };
    return { action: "opened", number: created.number };
  }

  if (open) {
    const number = open.number as number;
    await send("POST", `/issues/${number}/comments`, {
      body: `The synthetic check passed at ${now}. Closing. Run: ${opts.runUrl}`,
    });
    await send("PATCH", `/issues/${number}`, { state: "closed", state_reason: "completed" });
    return { action: "closed", number };
  }
  return { action: "none" };
}

if (import.meta.main) {
  const env = process.env;
  const site = env.SITE ?? SITE_DEFAULT;
  const results = await runChecks(site);
  for (const c of results) console.log(JSON.stringify(c));
  let failedRun = results.some((c) => !c.ok);
  const token = env.GITHUB_TOKEN;
  const repo = env.GITHUB_REPOSITORY;
  if (token && repo) {
    const runUrl =
      env.GITHUB_RUN_ID && env.GITHUB_SERVER_URL
        ? `${env.GITHUB_SERVER_URL}/${repo}/actions/runs/${env.GITHUB_RUN_ID}`
        : "local run";
    try {
      const out = await syncIssue({ repo, token, site, results, runUrl });
      console.log(JSON.stringify({ issue: out }));
    } catch (e) {
      console.error(`issue: ${errorName(e)}: ${e instanceof Error ? e.message : ""}`);
      failedRun = true;
    }
  } else {
    console.log(JSON.stringify({ issue: "none", reason: "no GITHUB_TOKEN or GITHUB_REPOSITORY" }));
  }
  process.exitCode = failedRun ? 1 : 0;
}
