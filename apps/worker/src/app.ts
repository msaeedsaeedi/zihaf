// SPDX-License-Identifier: GPL-2.0-only
// The Worker's router (WP-API-01, ADR-019). Static assets are served without
// the script (`run_worker_first` covers /api/* only); the script answers the
// API. So far: report intake. The public API's endpoints are WP-API-02.
// Errors are problem details (RFC 9457).
import { Hono } from "hono";
import type { Env } from "./env.ts";
import { metreIds } from "./catalogue.ts";
import { consoleSink, logLine, methodOf, routeOf, safeName, type Sink } from "./log.ts";
import { isWeights, MAX_BODY, ReportInput, storeReport } from "./report.ts";
import { REPORT_ACTION, verifyTurnstile } from "./turnstile.ts";

export interface AppDeps {
  /** For Turnstile's siteverify; a fake in tests. */
  readonly fetch?: (input: string, init: RequestInit) => Promise<Response>;
  readonly now?: () => Date;
  /** Where the request and error lines go; the console by default (WP-OPS-02). */
  readonly log?: Sink;
}

const problem = (status: number, title: string, detail?: string): Response =>
  new Response(JSON.stringify({ type: "about:blank", title, status, ...(detail && { detail }) }), {
    status,
    headers: { "content-type": "application/problem+json" },
  });

/** The body, or null as soon as it passes `max` bytes: a body is never read past the limit. */
async function readCapped(req: Request, max: number): Promise<Uint8Array | null> {
  if (!req.body) return new Uint8Array();
  const reader = req.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      return null;
    }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.byteLength;
  }
  return out;
}

export function createApp(deps: AppDeps = {}) {
  const app = new Hono<{ Bindings: Env }>();
  const emit = deps.log ?? consoleSink;

  // One line per request that reaches the script (WP-OPS-02): route label,
  // method, status and time. Nothing from the request itself is logged.
  app.use("*", async (c, next) => {
    const started = performance.now();
    await next();
    emit(
      logLine({
        event: "request",
        route: routeOf(c.req.path),
        method: methodOf(c.req.method),
        status: c.res.status,
        ms: Math.round(performance.now() - started),
      }),
    );
  });

  // An uncaught error is logged by class name only: its message can carry
  // what the request sent (§10). The caller gets a problem, not the cause.
  app.onError((err, c) => {
    emit(
      logLine({
        event: "error",
        route: routeOf(c.req.path),
        name: safeName(err instanceof Error ? err.name : "unknown"),
      }),
    );
    return problem(500, "Internal error");
  });

  app.post("/api/v1/reports", async (c) => {
    const env = c.env;
    const req = c.req.raw;
    // Only the site sends reports (INT-04): its own origin.
    if (req.headers.get("origin") !== new URL(req.url).origin)
      return problem(403, "Reports come from the site only");
    // Intake opens only with all its protections bound: storage, the bot
    // check and the rate limit (fails closed, §10).
    if (!env.DB || !env.TURNSTILE_SECRET || !env.REPORT_LIMIT)
      return problem(503, "Reports are not available yet");
    const declared = Number(req.headers.get("content-length") ?? "0");
    if (declared > MAX_BODY) return problem(413, "Report too large", `at most ${MAX_BODY} bytes`);
    const raw = await readCapped(req, MAX_BODY);
    if (raw === null) return problem(413, "Report too large", `at most ${MAX_BODY} bytes`);
    // 5 a minute per client (INT-04); the address is a key here, never stored.
    const key = req.headers.get("cf-connecting-ip") ?? "unknown";
    if (!(await env.REPORT_LIMIT.limit({ key })).success)
      return problem(429, "Too many reports", "try again in a minute");
    let body: unknown;
    try {
      body = JSON.parse(new TextDecoder().decode(raw));
    } catch {
      return problem(400, "Report is not JSON");
    }
    const parsed = ReportInput.safeParse(body);
    if (!parsed.success)
      return problem(
        400,
        "Report is malformed",
        parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
      );
    const check = {
      token: parsed.data.turnstile,
      secret: env.TURNSTILE_SECRET,
      action: REPORT_ACTION,
      hostname: new URL(req.url).hostname,
    };
    if (!(await verifyTurnstile(check, deps.fetch))) return problem(403, "Bot check failed");
    // A metre must be one the deployed catalogue has, so a slug cannot carry
    // free text without consent (QR-10, #154). Unreadable: closed, not open.
    // After the bot check, so only a verified request costs a catalogue read.
    const expected = parsed.data.expected;
    if (expected !== undefined && !isWeights(expected)) {
      const ids = await metreIds(env.ASSETS, new URL(req.url).origin);
      if (ids === null)
        return problem(503, "Reports are not available now", "catalogue unreadable");
      if (!ids.has(expected))
        return problem(400, "Report is malformed", "expected: not a metre in the catalogue");
    }
    const id = await storeReport(env.DB, parsed.data, (deps.now ?? (() => new Date()))());
    return c.json({ id }, 201);
  });

  app.all("/api/*", () => problem(404, "No such endpoint"));
  // Anything else that reaches the script is a static asset (or the 404 page).
  app.all("*", (c) => c.env.ASSETS?.fetch(c.req.raw) ?? problem(404, "Not found"));
  return app;
}
