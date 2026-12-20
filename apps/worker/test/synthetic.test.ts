// SPDX-License-Identifier: GPL-2.0-only
// WP-OPS-02 (QR-13): the synthetic check of the live site and API, and the
// GitHub issue that tells the maintainer when it fails. These tests drive the
// failure path with a stand-in for the site and for GitHub: a failing check
// is named, a network error is a failed check rather than a crash, the check
// never sends a report, and the issue is opened once and closed on recovery.
import { describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { type Check, type Fetcher, runChecks, syncIssue } from "../scripts/synthetic-check.ts";

const SITE = "https://zihaf.example";
const ARTEFACT = Buffer.from('{"lexicon":"stand-in"}');
const SUM = createHash("sha256").update(ARTEFACT).digest("hex");

/** A healthy site: the home page, a manifest naming one artefact, and an intake that refuses. */
function healthy(over: Partial<Record<string, () => Response>> = {}): Fetcher {
  const routes: Record<string, () => Response> = {
    "/": () =>
      new Response("<!doctype html><html></html>", { headers: { "content-type": "text/html" } }),
    "/version.json": () =>
      Response.json({
        commit: "0123456789abcdef0123456789abcdef01234567",
        lexicon: { file: "artefacts/lexicon.0123.json", sha256: SUM, bytes: ARTEFACT.length },
      }),
    "/artefacts/lexicon.0123.json": () => new Response(ARTEFACT),
    ...over,
  };
  return async (url) => {
    const path = new URL(url).pathname;
    if (path === "/api/v1/reports") {
      return new Response(
        JSON.stringify({
          type: "about:blank",
          title: "Reports come from the site only",
          status: 403,
        }),
        {
          status: 403,
          headers: { "content-type": "application/problem+json" },
        },
      );
    }
    const route = routes[path];
    return route ? route() : new Response("not found", { status: 404 });
  };
}

const byName = (checks: Check[], name: string) => checks.find((c) => c.name === name);

describe("WP-OPS-02: a healthy site passes every check", () => {
  test("the home page, the manifest, each artefact and the intake's refusal all pass", async () => {
    const checks = await runChecks(SITE, healthy());
    expect(checks.map((c) => c.name)).toEqual([
      "site: home page",
      "site: version.json",
      "site: artefact lexicon",
      "api: intake refuses a request from another origin",
    ]);
    expect(checks.filter((c) => !c.ok)).toEqual([]);
  });
});

describe("WP-OPS-02: the failure path names what failed and why", () => {
  test("a server error on the home page fails that check, with the status and no response body", async () => {
    const checks = await runChecks(
      SITE,
      healthy({ "/": () => new Response("POEM-TEXT-LEAK", { status: 500 }) }),
    );
    const home = byName(checks, "site: home page");
    expect(home).toEqual({ name: "site: home page", ok: false, detail: "HTTP 500" });
    expect(JSON.stringify(checks)).not.toContain("POEM-TEXT-LEAK");
  });

  test("a network error is a failed check, not a crash, and says which error", async () => {
    const down: Fetcher = async (url, init) => {
      if (new URL(url).pathname === "/version.json") throw new TypeError("fetch failed");
      return healthy()(url, init);
    };
    const checks = await runChecks(SITE, down);
    expect(byName(checks, "site: version.json")).toEqual({
      name: "site: version.json",
      ok: false,
      detail: "network error (TypeError)",
    });
    expect(checks.filter((c) => c.ok).length).toBe(checks.length - 1);
  });

  test("an artefact whose bytes differ from the manifest's SHA-256 fails", async () => {
    const checks = await runChecks(
      SITE,
      healthy({ "/artefacts/lexicon.0123.json": () => new Response('{"lexicon":"changed"}') }),
    );
    const artefact = byName(checks, "site: artefact lexicon");
    expect(artefact?.ok).toBe(false);
    expect(artefact?.detail).toBe("bytes or SHA-256 differ from the manifest");
  });

  test("an intake that accepts a request from another origin fails the API check", async () => {
    const open: Fetcher = async (url, init) => {
      if (new URL(url).pathname === "/api/v1/reports") return new Response("{}", { status: 201 });
      return healthy()(url, init);
    };
    const checks = await runChecks(SITE, open);
    expect(byName(checks, "api: intake refuses a request from another origin")).toEqual({
      name: "api: intake refuses a request from another origin",
      ok: false,
      detail: "HTTP 201",
    });
  });

  test("a manifest that is not a JSON object fails, and the artefact checks are not invented", async () => {
    const checks = await runChecks(
      SITE,
      healthy({ "/version.json": () => new Response("<html>oops</html>") }),
    );
    expect(byName(checks, "site: version.json")?.ok).toBe(false);
    expect(checks.some((c) => c.name.startsWith("site: artefact"))).toBe(false);
  });
});

describe("WP-OPS-02: the check never sends a report", () => {
  test("the only request that is not a GET is the intake probe, with no body and no origin", async () => {
    const sent: { method: string; path: string; origin: string | null; body: unknown }[] = [];
    const record: Fetcher = async (url, init) => {
      const headers = new Headers(init.headers);
      sent.push({
        method: init.method ?? "GET",
        path: new URL(url).pathname,
        origin: headers.get("origin"),
        body: init.body ?? null,
      });
      return healthy()(url, init);
    };
    await runChecks(SITE, record);
    const posts = sent.filter((r) => r.method !== "GET");
    expect(posts).toEqual([{ method: "POST", path: "/api/v1/reports", origin: null, body: null }]);
  });
});

/** A GitHub stand-in: the open issues it lists and the calls it receives. */
function github(opts: { open?: unknown[]; refuseCreate?: boolean } = {}) {
  const calls: { method: string; path: string; body: Record<string, unknown> | null }[] = [];
  const fetch: Fetcher = async (url, init) => {
    const u = new URL(url);
    const method = init.method ?? "GET";
    const body =
      typeof init.body === "string" ? (JSON.parse(init.body) as Record<string, unknown>) : null;
    calls.push({ method, path: u.pathname, body });
    if (method === "GET") return Response.json(opts.open ?? []);
    if (method === "POST" && u.pathname.endsWith("/issues") && opts.refuseCreate)
      return new Response("{}", { status: 500 });
    if (method === "POST" && u.pathname.endsWith("/issues"))
      return Response.json({ number: 42 }, { status: 201 });
    return Response.json({ ok: true });
  };
  return { calls, fetch };
}

const failing: Check[] = [{ name: "site: home page", ok: false, detail: "HTTP 500" }];
const passing: Check[] = [{ name: "site: home page", ok: true, detail: "HTTP 200" }];
const repo = { repo: "owner/name", token: "t", site: SITE, runUrl: "https://example.test/run/1" };

describe("WP-OPS-02: the maintainer hears of a failure once, and of its end", () => {
  test("a failure with no open issue opens one, labelled, naming the failed check", async () => {
    const gh = github();
    const out = await syncIssue({ ...repo, results: failing, fetch: gh.fetch });
    expect(out).toEqual({ action: "opened", number: 42 });
    const create = gh.calls.find((c) => c.method === "POST" && c.path.endsWith("/issues"));
    expect(create?.body?.labels).toEqual(["synthetic-check"]);
    expect(String(create?.body?.title)).toContain("site: home page");
    expect(String(create?.body?.body)).toContain("HTTP 500");
    expect(String(create?.body?.body)).toContain(repo.runUrl);
  });

  test("a failure while an issue is open adds nothing: one issue per outage", async () => {
    const gh = github({ open: [{ number: 9 }] });
    expect(await syncIssue({ ...repo, results: failing, fetch: gh.fetch })).toEqual({
      action: "none",
    });
    expect(gh.calls.filter((c) => c.method !== "GET")).toEqual([]);
  });

  test("a pull request in the list is not taken for the open issue", async () => {
    const gh = github({ open: [{ number: 5, pull_request: {} }] });
    expect(await syncIssue({ ...repo, results: failing, fetch: gh.fetch })).toEqual({
      action: "opened",
      number: 42,
    });
  });

  test("a pass with an open issue comments and closes it", async () => {
    const gh = github({ open: [{ number: 9 }] });
    expect(await syncIssue({ ...repo, results: passing, fetch: gh.fetch })).toEqual({
      action: "closed",
      number: 9,
    });
    expect(gh.calls.map((c) => `${c.method} ${c.path}`)).toEqual([
      "GET /repos/owner/name/issues",
      "POST /repos/owner/name/issues/9/comments",
      "PATCH /repos/owner/name/issues/9",
    ]);
    expect(gh.calls.at(-1)?.body).toEqual({ state: "closed", state_reason: "completed" });
  });

  test("a pass with no open issue does nothing", async () => {
    const gh = github();
    expect(await syncIssue({ ...repo, results: passing, fetch: gh.fetch })).toEqual({
      action: "none",
    });
    expect(gh.calls.map((c) => c.method)).toEqual(["GET"]);
  });

  test("GitHub refusing to open the issue is an error, so the run stays red", async () => {
    const gh = github({ refuseCreate: true });
    const error = await syncIssue({ ...repo, results: failing, fetch: gh.fetch }).then(
      () => null,
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("HTTP 500");
  });
});
