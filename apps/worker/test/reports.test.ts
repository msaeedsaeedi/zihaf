// SPDX-License-Identifier: GPL-2.0-only
// FR-REP-01/02 (WP-API-01): report intake through the Worker's router, on a
// real SQLite with the committed migration, and the hourly triage job
// against a stand-in for GitHub.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { catalogueArtefact, readFeet, readMetres } from "@zihaf/data/catalogue";
import { createApp } from "../src/app.ts";
import type { Env } from "../src/env.ts";
import { MAX_BODY, ulid } from "../src/report.ts";
import {
  ASK_PER_QUERY,
  CALLS_PER_RUN,
  fenced,
  issueFor,
  PER_RUN,
  QUERIES_PER_RUN,
  EDITS_PER_RUN,
  TEXT_DAYS,
  triage,
} from "../src/triage.ts";
import { REPORT_ACTION, TURNSTILE_TEST_SECRETS, verifyTurnstile } from "../src/turnstile.ts";
import { testDb } from "./d1.ts";

const SITE = "https://zihaf.test";
const NOW = new Date("2026-12-13T10:00:00Z");

// The catalogue as the build writes it (packages/data/scripts/build-catalogue.ts).
const CATALOGUE_DIR = join(import.meta.dir, "..", "..", "..", "data", "catalogue");
const CATALOGUE = catalogueArtefact(
  readMetres(readFileSync(join(CATALOGUE_DIR, "metres.tsv"), "utf8")),
  readFeet(readFileSync(join(CATALOGUE_DIR, "feet.tsv"), "utf8")),
);

/** The site's static assets, as far as intake reads them: the manifest and the catalogue. */
function siteAssets(catalogue: unknown = CATALOGUE) {
  const asked: string[] = [];
  const assets = {
    asked,
    fetch: async (req: Request) => {
      const path = new URL(req.url).pathname;
      asked.push(path);
      if (path === "/version.json")
        return Response.json({ catalogue: { file: "artefacts/catalogue.0123456789abcdef.json" } });
      if (path === "/artefacts/catalogue.0123456789abcdef.json") return Response.json(catalogue);
      return new Response("not found", { status: 404 });
    },
  };
  return assets;
}
const report = (over: Record<string, unknown> = {}) => ({
  kind: "line",
  versions: { engine: "0.0.0", lexicon: "abc", catalogue: "def", g2p: null, config: "c0ffee" },
  output: { level: "noFit", matches: [], words: [["=-"], ["==", "=x"]] },
  consent: false,
  expected: "ramal-musamman-mahzuf",
  turnstile: "token",
  ...over,
});

function setup(env: Partial<Env> = {}, turnstileOk = true, without: (keyof Env)[] = []) {
  const { db, sqlite } = testDb();
  const verified: string[] = [];
  const app = createApp({
    now: () => NOW,
    // The error lines are tested in log.test.ts; these tests keep the console quiet.
    log: () => {},
    fetch: async (_url, init) => {
      verified.push(typeof init.body === "string" ? init.body : "");
      return Response.json({ success: turnstileOk, action: "report", hostname: "zihaf.test" });
    },
  });
  const allow = { limit: async () => ({ success: true }) };
  const full: Env = Object.fromEntries(
    Object.entries({
      DB: db,
      TURNSTILE_SECRET: "secret",
      REPORT_LIMIT: allow,
      ASSETS: siteAssets(),
      ...env,
    }).filter(([k]) => !without.includes(k as keyof Env)),
  ) as Env;
  const send = (body: unknown, headers: Record<string, string> = {}) =>
    app.fetch(
      new Request(`${SITE}/api/v1/reports`, {
        method: "POST",
        headers: { origin: SITE, "content-type": "application/json", ...headers },
        body: typeof body === "string" ? body : JSON.stringify(body),
      }),
      full,
    );
  return { send, sqlite, verified, app, env: full };
}

describe("QR-10 FR-REP-02: no verse without consent", () => {
  test("a note needs consent; expected is a metre ID or weights, never free text", async () => {
    expect((await setup().send(report({ note: "یہ مصرع غلط ہے" }))).status).toBe(400);
    expect((await setup().send(report({ consent: true, note: "یہ مصرع غلط ہے" }))).status).toBe(
      201,
    );
    expect((await setup().send(report({ expected: "کوئی امید بر نہیں آتی" }))).status).toBe(400);
    expect((await setup().send(report({ expected: "=-==-" }))).status).toBe(201);
    expect(
      (await setup().send(report({ versions: { ...report().versions, engine: "دل ناداں" } })))
        .status,
    ).toBe(400);
  });
});

describe("QR-10 FR-REP-02: an expected metre is one the catalogue has (#154)", () => {
  const stored = (sqlite: ReturnType<typeof setup>["sqlite"]) =>
    sqlite.query("SELECT expected FROM reports").all() as { expected: string | null }[];

  test("a made-up slug without consent is refused and nothing is stored", async () => {
    for (const expected of ["meet-ali-at-home", "ramal", "ramal-musamman-mahzuf-x", "0"]) {
      const { send, sqlite } = setup();
      const res = await send(report({ expected }));
      expect({ expected, status: res.status }).toEqual({ expected, status: 400 });
      expect(((await res.json()) as { detail?: string }).detail).toContain("catalogue");
      expect(stored(sqlite)).toEqual([]);
    }
  });

  test("every catalogue ID is accepted", async () => {
    expect(CATALOGUE.metres.length).toBeGreaterThan(100);
    const { send, sqlite } = setup();
    for (const m of CATALOGUE.metres) {
      const res = await send(report({ expected: m.id }));
      expect({ id: m.id, status: res.status }).toEqual({ id: m.id, status: 201 });
    }
    expect(stored(sqlite).map((r) => r.expected)).toEqual(CATALOGUE.metres.map((m) => m.id));
  });

  test("weights, or no expected at all, need no catalogue", async () => {
    for (const expected of ["= - =", "=-x", "x", "-", undefined]) {
      const { send } = setup({}, true, ["ASSETS"]);
      const res = await send(report({ expected }));
      expect({ expected, status: res.status }).toEqual({ expected, status: 201 });
    }
  });

  test("without a readable catalogue, a metre is refused as unavailable, not taken on trust", async () => {
    const broken = [
      setup({}, true, ["ASSETS"]),
      setup({ ASSETS: siteAssets({ format: 0 }) }),
      setup({ ASSETS: { fetch: async () => new Response("down", { status: 500 }) } }),
      setup({ ASSETS: { fetch: async () => Promise.reject(new Error("no assets")) } }),
      setup({ ASSETS: { fetch: async () => Response.json({ catalogue: { file: "../x.json" } }) } }),
    ];
    for (const [i, { send, sqlite }] of broken.entries()) {
      const res = await send(report());
      expect({ i, status: res.status }).toEqual({ i, status: 503 });
      expect(stored(sqlite)).toEqual([]);
    }
  });

  test("a request that fails the bot check costs no catalogue read", async () => {
    const assets = siteAssets();
    const { send, sqlite } = setup({ ASSETS: assets }, false);
    expect((await send(report({ expected: "meet-ali-at-home" }))).status).toBe(403);
    expect((await send(report())).status).toBe(403);
    expect(assets.asked).toEqual([]);
    expect(stored(sqlite)).toEqual([]);
  });

  test("the catalogue is read once, not for every report", async () => {
    const assets = siteAssets();
    const { send } = setup({ ASSETS: assets });
    for (let i = 0; i < 3; i++) expect((await send(report())).status).toBe(201);
    expect(assets.asked).toEqual(["/version.json", "/artefacts/catalogue.0123456789abcdef.json"]);
  });
});

describe("FR-REP-01 §10: limits that cannot be skipped", () => {
  test("a body without a length is cut off at the limit, not read whole", async () => {
    const { app, env } = setup();
    let pulled = 0;
    const chunk = new Uint8Array(1024).fill(32);
    const body = new ReadableStream<Uint8Array>({
      pull(c) {
        pulled += chunk.length;
        if (pulled > 1024 * 1024) c.close();
        else c.enqueue(chunk);
      },
    });
    const res = await app.fetch(
      new Request(`${SITE}/api/v1/reports`, {
        method: "POST",
        headers: { origin: SITE },
        body,
        duplex: "half",
      } as RequestInit),
      env,
    );
    expect(res.status).toBe(413);
    expect(pulled).toBeLessThan(64 * 1024);
  });

  test("without the rate limiter, intake is closed, not open", async () => {
    expect((await setup({}, true, ["REPORT_LIMIT"]).send(report())).status).toBe(503);
  });
});

describe("FR-REP-01/02: report intake", () => {
  test("a report is stored with its versions and output, and audited", async () => {
    const { send, sqlite, verified } = setup();
    const res = await send(report());
    expect(res.status).toBe(201);
    const { id } = (await res.json()) as { id: string };
    expect(id).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/);
    const row = sqlite.query("SELECT * FROM reports WHERE id = ?").get(id) as Record<
      string,
      unknown
    >;
    expect(row).toMatchObject({
      kind: "line",
      text: null,
      word: null,
      consent: 0,
      engine_version: "0.0.0",
      config_hash: "c0ffee",
      status: "new",
      issue: null,
      time: NOW.toISOString(),
    });
    expect(JSON.parse(row.output as string)).toEqual(report().output);
    expect(sqlite.query("SELECT action, target FROM audit_log").all()).toEqual([
      { action: "report.created", target: id },
    ]);
    // The bot check got the token and the secret, and no address.
    expect(Object.fromEntries(new URLSearchParams(verified[0] ?? ""))).toEqual({
      secret: "secret",
      response: "token",
    });
  });

  test("the text and the word are kept only with consent", async () => {
    const { send, sqlite } = setup();
    expect((await send(report({ text: "دل ناداں", word: "دل" }))).status).toBe(400);
    const res = await send(report({ consent: true, text: "دل ناداں", word: "دل" }));
    expect(res.status).toBe(201);
    expect(sqlite.query("SELECT text, word, consent FROM reports").get()).toEqual({
      text: "دل ناداں",
      word: "دل",
      consent: 1,
    });
    // The database refuses text without consent too, whatever the code does.
    expect(() =>
      sqlite
        .query(
          `INSERT INTO reports (id, time, kind, text, engine_version, lexicon_version, catalogue_version,
             config_hash, output, consent, updated) VALUES ('x', 't', 'line', 'دل', 'e', 'l', 'c', 'h', '{}', 0, 't')`,
        )
        .run(),
    ).toThrow();
  });

  test("an engine output that carries text is refused (FR-REP-02 contract)", async () => {
    const { send } = setup();
    // A line result's own fields: the input and each word's surface.
    for (const output of [
      { ...report().output, input: "دل ناداں تجھے ہوا کیا ہے" },
      { ...report().output, words: [{ surface: "دل", readings: ["="] }] },
      {
        ...report().output,
        matches: [{ metreId: "x", variant: "base", weights: "=", note: "دل" }],
      },
    ])
      expect((await send(report({ output }))).status).toBe(400);
  });

  test("refused: another origin, too large, not JSON, malformed, failed bot check, over the limit", async () => {
    expect((await setup().send(report(), { origin: "https://elsewhere.test" })).status).toBe(403);
    const big = report({ note: "x".repeat(MAX_BODY) });
    expect((await setup().send(big)).status).toBe(413);
    expect((await setup().send("{not json")).status).toBe(400);
    expect((await setup().send(report({ kind: "poem" }))).status).toBe(400);
    expect((await setup().send(report({ turnstile: undefined }))).status).toBe(400);
    expect((await setup({}, false).send(report())).status).toBe(403);
    const limited = setup({ REPORT_LIMIT: { limit: async () => ({ success: false }) } });
    expect((await limited.send(report())).status).toBe(429);
    expect(limited.sqlite.query("SELECT count(*) AS n FROM reports").get()).toEqual({ n: 0 });
  });

  test("refused: no origin at all, before storage, the limit or the bot check is touched", async () => {
    const touched: string[] = [];
    const { app, env, sqlite, verified } = setup({
      REPORT_LIMIT: {
        limit: async () => {
          touched.push("limit");
          return { success: true };
        },
      },
    });
    // The same request with the site's origin is stored (the tests above).
    const req = new Request(`${SITE}/api/v1/reports`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(report()),
    });
    expect((await app.fetch(req, env)).status).toBe(403);
    expect([touched, verified]).toEqual([[], []]);
    expect(sqlite.query("SELECT count(*) AS n FROM reports").get()).toEqual({ n: 0 });
  });

  test("the limit is keyed by client, and the key is not stored", async () => {
    const keys: string[] = [];
    const s = setup({
      REPORT_LIMIT: { limit: async ({ key }) => (keys.push(key), { success: true }) },
    });
    expect((await s.send(report(), { "cf-connecting-ip": "203.0.113.7" })).status).toBe(201);
    expect(keys).toEqual(["203.0.113.7"]);
    const dump =
      JSON.stringify(s.sqlite.query("SELECT * FROM reports").all()) +
      JSON.stringify(s.sqlite.query("SELECT * FROM audit_log").all());
    expect(dump).not.toContain("203.0.113.7");
  });

  test("until the database and the Turnstile secret exist, intake says so", async () => {
    expect((await setup({}, true, ["DB"]).send(report())).status).toBe(503);
    expect((await setup({}, true, ["TURNSTILE_SECRET"]).send(report())).status).toBe(503);
  });

  test("other API paths are not found; the rest goes to the static assets", async () => {
    const { app, env } = setup({
      ASSETS: { fetch: async (r) => new Response(`asset ${new URL(r.url).pathname}`) },
    });
    const api = await app.fetch(new Request(`${SITE}/api/v1/nope`), env);
    expect(api.status).toBe(404);
    expect(api.headers.get("content-type")).toBe("application/problem+json");
    expect(await (await app.fetch(new Request(`${SITE}/metres/`), env)).text()).toBe(
      "asset /metres/",
    );
  });

  test("IDs sort by time", () => {
    const a = ulid(1_000);
    const b = ulid(2_000);
    expect(a < b).toBe(true);
    expect(ulid(0, () => new Uint8Array(16))).toBe("0".repeat(26));
  });
});

describe("ADR-022: the hourly triage job", () => {
  async function stored(n: number, over: Record<string, unknown> = {}) {
    const s = setup({ TRIAGE_REPO: "owner/triage", TRIAGE_TOKEN: "tok" });
    for (let i = 0; i < n; i++) expect((await s.send(report(over))).status).toBe(201);
    return s;
  }
  const github = (fail: (n: number) => boolean = () => false) => {
    const calls: { url: string; init: RequestInit }[] = [];
    return {
      calls,
      fetch: async (url: string, init: RequestInit) => {
        calls.push({ url, init });
        if (fail(calls.length)) return new Response("down", { status: 503 });
        // Asked about open reports' issues: none is closed.
        if (url.endsWith("/graphql")) return Response.json({ data: { repository: {} } });
        return Response.json({ number: 100 + calls.length }, { status: 201 });
      },
    };
  };

  test("opens one issue per untriaged report, records it, and does not open it twice", async () => {
    const s = await stored(3);
    const gh = github();
    expect(await triage(s.env, { fetch: gh.fetch, now: () => NOW })).toEqual({
      opened: 3,
      resolved: 0,
      failed: false,
    });
    expect(gh.calls[0]?.url).toBe("https://api.github.com/repos/owner/triage/issues");
    const headers = (gh.calls[0]?.init.headers ?? {}) as Record<string, string>;
    expect(headers.authorization).toBe("Bearer tok");
    expect(s.sqlite.query("SELECT issue FROM reports ORDER BY time, id").all()).toEqual([
      { issue: 101 },
      { issue: 102 },
      { issue: 103 },
    ]);
    expect(await triage(s.env, { fetch: gh.fetch, now: () => NOW })).toEqual({
      opened: 0,
      resolved: 0,
      failed: false,
    });
    // The second run opens nothing; it only asks about the issues.
    expect(gh.calls.filter((c) => c.url.endsWith("/triage/issues")).length).toBe(3);
    expect(
      s.sqlite.query("SELECT count(*) AS n FROM audit_log WHERE action = 'issue.opened'").get(),
    ).toEqual({ n: 3 });
  });

  test("a GitHub failure stops the run and leaves the rest for the next", async () => {
    const s = await stored(3);
    const gh = github((n) => n === 2);
    expect(await triage(s.env, { fetch: gh.fetch, now: () => NOW })).toEqual({
      opened: 1,
      resolved: 0,
      failed: true,
    });
    expect(s.sqlite.query("SELECT count(*) AS n FROM reports WHERE issue IS NULL").get()).toEqual({
      n: 2,
    });
    expect((await triage(s.env, { fetch: github().fetch, now: () => NOW })).opened).toBe(2);
  });

  test("a run takes at most its share", async () => {
    const s = await stored(PER_RUN + 2);
    expect((await triage(s.env, { fetch: github().fetch, now: () => NOW })).opened).toBe(PER_RUN);
  });

  test("without the repository or the token, the job asks GitHub nothing", async () => {
    const s = await stored(1);
    const gh = github();
    const { TRIAGE_TOKEN: _token, ...noToken } = s.env;
    expect(await triage(noToken, { fetch: gh.fetch })).toEqual({
      opened: 0,
      resolved: 0,
      failed: false,
    });
    expect(gh.calls.length).toBe(0);
  });

  test("what a reporter typed cannot become markup, mentions or links in the issue", () => {
    const typed = "```\n@msaeedsaeedi [x](https://evil.test) ````";
    const block = fenced(typed);
    const fence = block.split("\n")[0] ?? "";
    expect(fence).toBe("`````");
    expect(block.endsWith(`\n${fence}`)).toBe(true);
    const { title, body } = issueFor({
      id: "01J",
      time: "t",
      kind: "line",
      text: typed,
      word: null,
      expected: null,
      note: typed,
      engine_version: "e",
      lexicon_version: "l",
      catalogue_version: "c",
      g2p_version: null,
      config_hash: "h",
      output: "{}",
    });
    expect(title).toBe("Report 01J: line");
    // Outside the fences, nothing the reporter typed appears.
    const outside = body.split(/^(`{3,})[^\n]*\n[\s\S]*?\n\1$/m).join("");
    expect(outside).not.toContain("@msaeedsaeedi");
    expect(outside).not.toContain("evil.test");
  });

  test("retention: resolved reports and audit entries go after 24 months", async () => {
    const s = await stored(2);
    s.sqlite
      .query(
        "UPDATE reports SET status = 'fixed', updated = '2024-11-01T00:00:00.000Z' WHERE rowid = 1",
      )
      .run();
    s.sqlite
      .query(
        "UPDATE reports SET status = 'fixed', updated = '2025-01-01T00:00:00.000Z' WHERE rowid = 2",
      )
      .run();
    s.sqlite
      .query(
        "INSERT INTO audit_log (id, time, actor, action) VALUES ('old', '2024-01-01T00:00:00.000Z', 'x', 'y')",
      )
      .run();
    await triage(s.env, { fetch: github().fetch, now: () => NOW });
    expect(s.sqlite.query("SELECT updated FROM reports").all()).toEqual([
      { updated: "2025-01-01T00:00:00.000Z" },
    ]);
    expect(s.sqlite.query("SELECT count(*) AS n FROM audit_log WHERE id = 'old'").get()).toEqual({
      n: 0,
    });
  });
});

describe("FR-REP-01: the bot check, as Turnstile's integration guide asks", () => {
  const verify = (reply: () => Promise<Response>, over: Partial<{ token: string }> = {}) =>
    verifyTurnstile(
      {
        token: "XXXX.DUMMY.TOKEN.XXXX",
        secret: "s",
        action: REPORT_ACTION,
        hostname: "zihaf.test",
        ...over,
      },
      async () => reply(),
    );
  const ok = { success: true, action: "report", hostname: "zihaf.test" };

  test("a good token for this action on this host passes", async () => {
    expect(await verify(async () => Response.json(ok))).toBe(true);
  });

  test("another host, another action, a failure or no answer is refused", async () => {
    expect(await verify(async () => Response.json({ ...ok, hostname: "evil.example" }))).toBe(
      false,
    );
    expect(await verify(async () => Response.json({ ...ok, action: "signup" }))).toBe(false);
    expect(await verify(async () => Response.json({ ...ok, success: false }))).toBe(false);
    expect(await verify(async () => new Response("<html>", { status: 200 }))).toBe(false);
    expect(await verify(async () => new Response("", { status: 500 }))).toBe(false);
    expect(await verify(() => Promise.reject(new DOMException("timed out", "TimeoutError")))).toBe(
      false,
    );
    expect(await verify(async () => Response.json(ok), { token: "x".repeat(2049) })).toBe(false);
    expect(await verify(async () => Response.json(ok), { token: "" })).toBe(false);
  });

  test("Cloudflare's test secrets (local only) are checked for success alone", async () => {
    // Siteverify with a test secret answers hostname example.com and no
    // action, as of 13 December 2026; the real secret is never one of these.
    const testReply = {
      success: true,
      hostname: "example.com",
      metadata: { result_with_testing_key: true },
    };
    const withSecret = (secret: string, reply: object) =>
      verifyTurnstile(
        { token: "XXXX.DUMMY.TOKEN.XXXX", secret, action: REPORT_ACTION, hostname: "localhost" },
        async () => Response.json(reply),
      );
    for (const secret of TURNSTILE_TEST_SECRETS)
      expect(await withSecret(secret, testReply)).toBe(true);
    expect(await withSecret(TURNSTILE_TEST_SECRETS[0], { ...testReply, success: false })).toBe(
      false,
    );
    // Only for a request to this machine: a test secret set in production by
    // mistake does not turn the bot check off.
    const onHost = (hostname: string) =>
      verifyTurnstile(
        {
          token: "XXXX.DUMMY.TOKEN.XXXX",
          secret: TURNSTILE_TEST_SECRETS[0],
          action: REPORT_ACTION,
          hostname,
        },
        async () => Response.json(testReply),
      );
    for (const h of ["127.0.0.1", "[::1]"]) expect(await onHost(h)).toBe(true);
    for (const h of ["zihaf.msaeedsaeedi.workers.dev", "localhost.evil.test"])
      expect(await onHost(h)).toBe(false);
    // Any other secret still needs the action and this host.
    expect(await withSecret(`${TURNSTILE_TEST_SECRETS[0]}x`, testReply)).toBe(false);
    expect(await withSecret("0x4AAAAAAA-real-looking", testReply)).toBe(false);
  });

  test("intake checks the hostname the request reached", async () => {
    const { send } = setup();
    expect((await send(report())).status).toBe(201);
    const { app, env } = setup();
    const res = await app.fetch(
      new Request("https://other.test/api/v1/reports", {
        method: "POST",
        headers: { origin: "https://other.test", "content-type": "application/json" },
        body: JSON.stringify(report()),
      }),
      env,
    );
    // The stand-in vouches for zihaf.test only.
    expect(res.status).toBe(403);
  });
});

describe("ADR-022: triage survives a bad answer from GitHub", () => {
  test("a reply that is not JSON stops the run without throwing, and retention still runs", async () => {
    const s = setup({ TRIAGE_REPO: "owner/triage", TRIAGE_TOKEN: "tok" });
    expect((await s.send(report())).status).toBe(201);
    s.sqlite
      .query(
        "INSERT INTO audit_log (id, time, actor, action) VALUES ('old', '2020-01-01T00:00:00.000Z', 'x', 'y')",
      )
      .run();
    const r = await triage(s.env, {
      fetch: async () => new Response("<html>", { status: 200 }),
      now: () => NOW,
    });
    expect(r).toEqual({ opened: 0, resolved: 0, failed: true });
    expect(s.sqlite.query("SELECT count(*) AS n FROM audit_log WHERE id = 'old'").get()).toEqual({
      n: 0,
    });
  });
});

describe("App. B, #151: a closed triage issue resolves its report", () => {
  const LATER = new Date("2026-12-14T10:00:00Z");
  interface Issue {
    number: number;
    state: "OPEN" | "CLOSED";
    stateReason: string | null;
    labels: string[];
    body: string;
  }
  /**
   * GitHub for one repository, as far as the job uses it: REST to open and
   * edit issues, GraphQL to read them by number (an unknown number is a
   * null node and an error, as GitHub answers).
   */
  function repo(opts: { refuseEdit?: (n: number) => boolean } = {}) {
    const issues = new Map<number, Issue>();
    const calls: { method: string; url: string; numbers?: number[] }[] = [];
    let next = 1;
    const fetch = async (url: string, init: RequestInit) => {
      const method = init.method ?? "GET";
      const sent = JSON.parse(init.body as string) as { body?: string; query?: string };
      if (url.endsWith("/graphql")) {
        const vars = (sent as { variables?: { owner?: string; name?: string } }).variables;
        if (vars?.owner !== "owner" || vars.name !== "triage")
          return Response.json({ data: { repository: null }, errors: [{ type: "NOT_FOUND" }] });
        const numbers = [...(sent.query ?? "").matchAll(/issue\(number: (\d+)\)/g)].map((m) =>
          Number(m[1]),
        );
        calls.push({ method, url, numbers });
        const repository: Record<string, unknown> = {};
        const errors: object[] = [];
        for (const n of numbers) {
          const i = issues.get(n);
          repository[`i${n}`] = i
            ? {
                number: n,
                state: i.state,
                stateReason: i.stateReason,
                labels: {
                  totalCount: i.labels.length,
                  nodes: i.labels.slice(0, 100).map((name) => ({ name })),
                },
              }
            : null;
          if (!i) errors.push({ type: "NOT_FOUND", path: ["repository", `i${n}`] });
        }
        return Response.json({ data: { repository }, ...(errors.length > 0 && { errors }) });
      }
      calls.push({ method, url });
      if (method === "POST") {
        const n = Math.max(next, Math.max(0, ...issues.keys()) + 1);
        next = n + 1;
        issues.set(n, {
          number: n,
          state: "OPEN",
          stateReason: null,
          labels: [],
          body: sent.body ?? "",
        });
        return Response.json({ number: n }, { status: 201 });
      }
      // PATCH: the issue's body.
      const n = Number(url.split("/").at(-1));
      const issue = issues.get(n);
      if (!issue || opts.refuseEdit?.(n)) return new Response("refused", { status: 403 });
      issue.body = sent.body ?? "";
      return Response.json(issue);
    };
    const close = (n: number, reason: string, labels: string[] = []) => {
      const i = issues.get(n);
      if (!i) throw new Error(`no issue ${n}`);
      Object.assign(i, { state: "CLOSED", stateReason: reason, labels });
    };
    return { issues, calls, fetch, close };
  }
  const env = { TRIAGE_REPO: "owner/triage", TRIAGE_TOKEN: "tok" };
  const consented = { consent: true, text: "دل ہی تو ہے", word: "دل", note: "a note" };
  const rows = (s: ReturnType<typeof setup>) =>
    s.sqlite
      .query("SELECT status, resolution, text, word, note, updated FROM reports ORDER BY time, id")
      .all() as {
      status: string;
      resolution: string | null;
      text: string | null;
      word: string | null;
      note: string | null;
      updated: string;
    }[];

  async function opened(n: number, over: Record<string, unknown> = consented, gh = repo()) {
    const s = setup(env);
    for (let i = 0; i < n; i++) expect((await s.send(report(over))).status).toBe(201);
    let total = 0;
    while (total < n) total += (await triage(s.env, { fetch: gh.fetch, now: () => NOW })).opened;
    return { s, gh };
  }

  test("closed as completed: fixed, text cleared here and in the issue, audited", async () => {
    const { s, gh } = await opened(1);
    expect(gh.issues.get(1)?.body).toContain("دل ہی تو ہے");
    gh.close(1, "COMPLETED");
    expect(await triage(s.env, { fetch: gh.fetch, now: () => LATER })).toEqual({
      opened: 0,
      resolved: 1,
      failed: false,
    });
    expect(rows(s)).toEqual([
      {
        status: "fixed",
        resolution: "completed",
        text: null,
        word: null,
        note: null,
        updated: LATER.toISOString(),
      },
    ]);
    const body = gh.issues.get(1)?.body ?? "";
    for (const typed of ["دل ہی تو ہے", "a note", "**Word"]) expect(body).not.toContain(typed);
    // What is not the reporter's stays, and the issue says what was removed.
    expect(body).toContain("Report `");
    expect(body).toContain("ramal-musamman-mahzuf");
    expect(body).toContain("**Engine output**");
    expect(body).toContain("removed at resolution");
    expect(
      s.sqlite
        .query("SELECT actor, action, detail FROM audit_log WHERE action = 'report.resolved'")
        .all(),
    ).toEqual([{ actor: "triage", action: "report.resolved", detail: "fixed #1" }]);
  });

  test("each close reason has its status; open issues stay open", async () => {
    const { s, gh } = await opened(5);
    gh.close(1, "NOT_PLANNED");
    gh.close(2, "DUPLICATE");
    gh.close(3, "COMPLETED");
    gh.close(4, "SOMETHING_NEW");
    expect((await triage(s.env, { fetch: gh.fetch, now: () => LATER })).resolved).toBe(4);
    expect(
      s.sqlite.query("SELECT issue, status, resolution FROM reports ORDER BY issue").all(),
    ).toEqual([
      { issue: 1, status: "wont_fix", resolution: "not_planned" },
      { issue: 2, status: "duplicate", resolution: "duplicate" },
      { issue: 3, status: "fixed", resolution: "completed" },
      { issue: 4, status: "fixed", resolution: "something_new" },
      { issue: 5, status: "new", resolution: null },
    ]);
    expect(rows(s)[4]?.text).toBe("دل ہی تو ہے");
  });

  test("ADR-050: a closed report with the corpus label is cleared too, here and in the issue", async () => {
    const { s, gh } = await opened(1);
    gh.close(1, "COMPLETED", ["bug", "corpus"]);
    expect((await triage(s.env, { fetch: gh.fetch, now: () => LATER })).resolved).toBe(1);
    expect(rows(s)).toEqual([
      {
        status: "fixed",
        resolution: "completed",
        text: null,
        word: null,
        note: null,
        updated: LATER.toISOString(),
      },
    ]);
    const body = gh.issues.get(1)?.body ?? "";
    for (const typed of ["دل ہی تو ہے", "a note", "**Word"]) expect(body).not.toContain(typed);
    expect(body).toContain("removed at resolution");
  });

  test("a report without text needs no edit of its issue", async () => {
    const { s, gh } = await opened(1, {});
    gh.close(1, "COMPLETED");
    expect((await triage(s.env, { fetch: gh.fetch, now: () => LATER })).resolved).toBe(1);
    expect(gh.calls.filter((c) => c.method === "PATCH")).toEqual([]);
    expect(rows(s)[0]?.status).toBe("fixed");
  });

  test("an issue that cannot be edited stays open, and does not hold up the others", async () => {
    let refuse = true;
    const gh = repo({ refuseEdit: (n) => refuse && n === 1 });
    const { s } = await opened(2, consented, gh);
    gh.close(1, "COMPLETED");
    gh.close(2, "COMPLETED");
    expect(await triage(s.env, { fetch: gh.fetch, now: () => LATER })).toEqual({
      opened: 0,
      resolved: 1,
      failed: true,
    });
    expect(rows(s).map((r) => [r.status, r.text])).toEqual([
      ["new", "دل ہی تو ہے"],
      ["fixed", null],
    ]);
    refuse = false;
    expect((await triage(s.env, { fetch: gh.fetch, now: () => LATER })).resolved).toBe(1);
    expect(rows(s).map((r) => r.status)).toEqual(["fixed", "fixed"]);
  });

  test("each open report's own issue is asked about, 100 at a time, however many others are closed", async () => {
    const { s, gh } = await opened(150, {});
    // Many issues closed by hand do not get in the way.
    for (let n = 1000; n < 1600; n++)
      gh.issues.set(n, {
        number: n,
        state: "CLOSED",
        stateReason: "COMPLETED",
        labels: [],
        body: "",
      });
    gh.close(150, "COMPLETED");
    const from = gh.calls.length;
    expect((await triage(s.env, { fetch: gh.fetch, now: () => LATER })).resolved).toBe(1);
    const asked = gh.calls.slice(from).filter((c) => c.url.endsWith("/graphql"));
    expect(asked.map((c) => c.numbers?.length)).toEqual([100, 50]);
    expect(asked.flatMap((c) => c.numbers).sort((a, b) => (a ?? 0) - (b ?? 0))).toEqual(
      Array.from({ length: 150 }, (_, i) => i + 1),
    );
    expect(gh.calls[from]?.url).toBe("https://api.github.com/graphql");
  });

  test("an issue GitHub no longer has resolves its report as deleted, clearing the text", async () => {
    const { s, gh } = await opened(2);
    gh.issues.delete(1);
    gh.close(2, "COMPLETED");
    expect(await triage(s.env, { fetch: gh.fetch, now: () => LATER })).toEqual({
      opened: 0,
      resolved: 2,
      failed: false,
    });
    expect(rows(s).map((r) => [r.status, r.resolution, r.text])).toEqual([
      ["wont_fix", "deleted", null],
      ["fixed", "completed", null],
    ]);
    // Nothing to edit for the deleted one.
    expect(
      gh.calls.filter((c) => c.method === "PATCH").map((c) => c.url.split("/").at(-1)),
    ).toEqual(["2"]);
  });

  test("GitHub refusing to open an issue does not stop resolutions in the same run", async () => {
    const { s, gh } = await opened(1);
    gh.close(1, "COMPLETED");
    expect((await s.send(report())).status).toBe(201);
    const refuseOpen = async (url: string, init: RequestInit) =>
      init.method === "POST" && url.endsWith("/triage/issues")
        ? new Response("refused", { status: 422 })
        : gh.fetch(url, init);
    expect(await triage(s.env, { fetch: refuseOpen, now: () => LATER })).toEqual({
      opened: 0,
      resolved: 1,
      failed: true,
    });
  });

  test("a null issue with any other error is not taken as deleted: the report stays open", async () => {
    const { s, gh } = await opened(1);
    const flaky = async (url: string, init: RequestInit) =>
      url.endsWith("/graphql")
        ? Response.json({
            data: { repository: { i1: null } },
            errors: [{ type: "RATE_LIMITED", path: ["repository", "i1"] }],
          })
        : gh.fetch(url, init);
    expect((await triage(s.env, { fetch: flaky, now: () => LATER })).resolved).toBe(0);
    const noError = async (url: string, init: RequestInit) =>
      url.endsWith("/graphql")
        ? Response.json({ data: { repository: { i1: null } } })
        : gh.fetch(url, init);
    expect((await triage(s.env, { fetch: noError, now: () => LATER })).resolved).toBe(0);
    expect(rows(s)[0]).toMatchObject({ status: "new", text: "دل ہی تو ہے" });
  });

  test("ADR-050: labels do not matter; a closed issue with any number of them is cleared", async () => {
    const { s, gh } = await opened(1);
    gh.close(1, "COMPLETED", [...Array.from({ length: 100 }, (_, i) => `l${i}`), "corpus"]);
    expect(await triage(s.env, { fetch: gh.fetch, now: () => LATER })).toEqual({
      opened: 0,
      resolved: 1,
      failed: false,
    });
    expect(rows(s)[0]).toMatchObject({ status: "fixed", text: null, word: null, note: null });
    expect(gh.issues.get(1)?.body).not.toContain("دل ہی تو ہے");
  });

  /** Open reports with issues 1..n, put straight into D1. */
  function seeded(n: number, over: Record<string, unknown> = {}) {
    const s = setup(env);
    const gh = repo();
    const insert = s.sqlite.query(
      `INSERT INTO reports (id, time, kind, text, word, note, engine_version, lexicon_version,
         catalogue_version, config_hash, output, issue, updated, consent)
       VALUES (?, ?, 'line', ?, NULL, NULL, 'e', 'l', 'c', 'h', '{}', ?, ?, ?)`,
    );
    for (let n0 = 1; n0 <= n; n0++) {
      const text = (over["text"] as string | undefined) ?? null;
      insert.run(
        `R${String(n0).padStart(5, "0")}`,
        NOW.toISOString(),
        text,
        n0,
        NOW.toISOString(),
        text ? 1 : 0,
      );
      gh.issues.set(n0, {
        number: n0,
        state: "OPEN",
        stateReason: null,
        labels: [],
        body: text ?? "",
      });
    }
    return { s, gh };
  }

  test("issues still open go to the back: past the run's share, newer ones are reached", async () => {
    const share = ASK_PER_QUERY * QUERIES_PER_RUN;
    const { s, gh } = seeded(share + 100);
    gh.close(share + 100, "COMPLETED");
    expect((await triage(s.env, { fetch: gh.fetch, now: () => LATER })).resolved).toBe(0);
    expect((await triage(s.env, { fetch: gh.fetch, now: () => LATER })).resolved).toBe(1);
    expect(s.sqlite.query("SELECT status FROM reports WHERE issue = ?").get(share + 100)).toEqual({
      status: "fixed",
    });
  });

  test("a run makes at most CALLS_PER_RUN calls to GitHub and D1 together, and the rest follow", async () => {
    // 600 open consented reports whose issues are all closed, and 30 new ones to open.
    const { s, gh } = seeded(600, { text: "دل" });
    for (let n = 1; n <= 600; n++) gh.close(n, "COMPLETED");
    for (let i = 0; i < 30; i++) expect((await s.send(report())).status).toBe(201);
    const db = s.env.DB as NonNullable<Env["DB"]>;
    let calls = 0;
    let inBatch = false;
    const counted: Env = {
      ...s.env,
      DB: {
        prepare: (sql) => {
          const st = db.prepare(sql);
          const wrap = (x: typeof st): typeof st => ({
            bind: (...v) => wrap(x.bind(...v)),
            // A statement run inside a batch is part of the batch's one call.
            run: () => {
              if (!inBatch) calls++;
              return x.run();
            },
            all: <T>() => {
              calls++;
              return x.all<T>();
            },
          });
          return wrap(st);
        },
        batch: async (statements) => {
          calls++;
          inBatch = true;
          try {
            return await db.batch(statements);
          } finally {
            inBatch = false;
          }
        },
      },
    };
    const fetch = (url: string, init: RequestInit) => {
      calls++;
      return gh.fetch(url, init);
    };
    let runs = 0;
    for (;;) {
      calls = 0;
      const r = await triage(counted, { fetch, now: () => LATER });
      runs++;
      expect({ runs, calls: calls <= CALLS_PER_RUN, failed: r.failed }).toEqual({
        runs,
        calls: true,
        failed: false,
      });
      const open = s.sqlite
        .query("SELECT count(*) AS n FROM reports WHERE issue IS NULL")
        .get() as { n: number };
      const unresolved = s.sqlite
        .query("SELECT count(*) AS n FROM reports WHERE issue <= 600 AND status = 'new'")
        .get() as { n: number };
      if (open.n === 0 && unresolved.n === 0) break;
      expect(runs).toBeLessThan(100);
    }
    // Every closed issue's text was removed from GitHub too.
    expect([...gh.issues.values()].filter((i) => i.number <= 600 && i.body.includes("دل"))).toEqual(
      [],
    );
  });

  test("GitHub failing to answer fails the run without resolving anything; retention still runs", async () => {
    const { s, gh } = await opened(1);
    gh.close(1, "COMPLETED");
    s.sqlite
      .query(
        "INSERT INTO audit_log (id, time, actor, action) VALUES ('old', '2020-01-01T00:00:00.000Z', 'x', 'y')",
      )
      .run();
    for (const answer of [
      () => new Response("down", { status: 502 }),
      () => Response.json({ errors: [{ message: "Bad credentials" }] }),
      () => new Response("<html>", { status: 200 }),
    ]) {
      const r = await triage(s.env, { fetch: async () => answer(), now: () => LATER });
      expect(r).toEqual({ opened: 0, resolved: 0, failed: true });
    }
    expect(rows(s)[0]?.status).toBe("new");
    expect(s.sqlite.query("SELECT count(*) AS n FROM audit_log WHERE id = 'old'").get()).toEqual({
      n: 0,
    });
  });

  test("a database failure at any stage fails the run instead of throwing", async () => {
    const { s } = await opened(1);
    const db = s.env.DB as NonNullable<Env["DB"]>;
    const failing = (when: (sql: string) => boolean): Env => ({
      ...s.env,
      DB: {
        prepare: (sql) => {
          if (when(sql)) throw new Error("D1 is down");
          return db.prepare(sql);
        },
        batch: (statements) => db.batch(statements),
      },
    });
    for (const stage of ["WHERE issue IS NULL", "WHERE issue IS NOT NULL", "DELETE FROM reports"]) {
      const r = await triage(
        failing((sql) => sql.includes(stage)),
        {
          fetch: repo().fetch,
          now: () => LATER,
        },
      );
      expect({ stage, failed: r.failed }).toEqual({ stage, failed: true });
    }
  });

  test("a database failure while resolving fails the run instead of throwing", async () => {
    const { s, gh } = await opened(1);
    gh.close(1, "COMPLETED");
    const db = s.env.DB as NonNullable<Env["DB"]>;
    let batches = 0;
    const broken: Env = {
      ...s.env,
      DB: {
        prepare: (sql) => db.prepare(sql),
        // The first batch is retention's; the resolution's comes after.
        batch: async (statements) => {
          if (++batches === 2) throw new Error("D1 is down");
          return db.batch(statements);
        },
      },
    };
    expect(await triage(broken, { fetch: gh.fetch, now: () => LATER })).toEqual({
      opened: 0,
      resolved: 0,
      failed: true,
    });
    // The edit is repeated harmlessly on the next run.
    expect((await triage(s.env, { fetch: gh.fetch, now: () => LATER })).resolved).toBe(1);
  });

  test("resolved once: a later run neither edits nor audits it again", async () => {
    const { s, gh } = await opened(1);
    gh.close(1, "COMPLETED");
    await triage(s.env, { fetch: gh.fetch, now: () => LATER });
    const calls = gh.calls.length;
    expect((await triage(s.env, { fetch: gh.fetch, now: () => LATER })).resolved).toBe(0);
    // No open report has an issue, so GitHub is not asked at all.
    expect(gh.calls.length).toBe(calls);
    expect(
      s.sqlite.query("SELECT count(*) AS n FROM audit_log WHERE action = 'report.resolved'").get(),
    ).toEqual({ n: 1 });
  });

  test("retention counts 24 months from resolution, not from the report", async () => {
    const { s, gh } = await opened(1);
    s.sqlite.query("UPDATE reports SET time = '2020-01-01T00:00:00.000Z'").run();
    gh.close(1, "COMPLETED");
    await triage(s.env, { fetch: gh.fetch, now: () => LATER });
    await triage(s.env, { fetch: gh.fetch, now: () => new Date("2028-11-14T10:00:00Z") });
    expect(s.sqlite.query("SELECT count(*) AS n FROM reports").get()).toEqual({ n: 1 });
    await triage(s.env, { fetch: gh.fetch, now: () => new Date("2029-01-14T10:00:00Z") });
    expect(s.sqlite.query("SELECT count(*) AS n FROM reports").get()).toEqual({ n: 0 });
  });

  describe("ADR-050: the text goes 90 days after a report is sent, even while it is open", () => {
    const DAY = 86_400_000;
    const DUE = new Date(NOW.getTime() + TEXT_DAYS * DAY);
    const typed = ["دل ہی تو ہے", "a note", "**Word"];
    const uncleared = (s: ReturnType<typeof setup>) =>
      s.sqlite.query("SELECT issue FROM reports WHERE uncleared IS NOT NULL ORDER BY issue").all();
    const patched = (gh: ReturnType<typeof repo>) =>
      gh.calls.filter((c) => c.method === "PATCH").map((c) => Number(c.url.split("/").at(-1)));

    test("kept until the 90th day, then cleared here and in the issue; the report stays open", async () => {
      expect(TEXT_DAYS).toBe(90);
      const { s, gh } = await opened(1);
      await triage(s.env, { fetch: gh.fetch, now: () => new Date(DUE.getTime() - 1) });
      expect(rows(s)[0]).toMatchObject({ text: "دل ہی تو ہے", word: "دل", note: "a note" });
      expect(gh.issues.get(1)?.body).toContain("دل ہی تو ہے");

      expect(await triage(s.env, { fetch: gh.fetch, now: () => DUE })).toEqual({
        opened: 0,
        resolved: 0,
        failed: false,
      });
      expect(rows(s)).toEqual([
        {
          status: "new",
          resolution: null,
          text: null,
          word: null,
          note: null,
          updated: NOW.toISOString(),
        },
      ]);
      const body = gh.issues.get(1)?.body ?? "";
      for (const t of typed) expect(body).not.toContain(t);
      expect(body).toContain("Report `");
      expect(body).toContain("ramal-musamman-mahzuf");
      expect(body).toContain("**Engine output**");
      expect(body).toContain("removed 90 days after the report was sent");
      expect(gh.issues.get(1)?.state).toBe("OPEN");
      expect(
        s.sqlite
          .query("SELECT actor, action, detail FROM audit_log WHERE action = 'issue.cleared'")
          .all(),
      ).toEqual([{ actor: "triage", action: "issue.cleared", detail: "#1" }]);

      // Edited once; closing it later resolves it with no second edit.
      gh.close(1, "COMPLETED");
      expect((await triage(s.env, { fetch: gh.fetch, now: () => DUE })).resolved).toBe(1);
      expect(patched(gh)).toEqual([1]);
    });

    test("each of the three alone is cleared; a report without text is not edited", async () => {
      for (const over of [{ text: "دل ہی تو ہے" }, { word: "دل" }, { note: "a note" }]) {
        const { s, gh } = await opened(1, { consent: true, ...over });
        await triage(s.env, { fetch: gh.fetch, now: () => DUE });
        expect(rows(s)[0]).toMatchObject({ text: null, word: null, note: null });
        expect(patched(gh)).toEqual([1]);
      }
      const { s, gh } = await opened(1, {});
      await triage(s.env, { fetch: gh.fetch, now: () => DUE });
      expect(patched(gh)).toEqual([]);
    });

    test("GitHub refusing the edit does not keep the text in D1; the edit is tried again", async () => {
      let refuse = true;
      const gh = repo({ refuseEdit: (n) => refuse && n === 1 });
      const { s } = await opened(2, consented, gh);
      expect((await triage(s.env, { fetch: gh.fetch, now: () => DUE })).failed).toBe(true);
      expect(rows(s).map((r) => [r.text, r.word, r.note])).toEqual([
        [null, null, null],
        [null, null, null],
      ]);
      expect(gh.issues.get(2)?.body).not.toContain("دل ہی تو ہے");
      expect(uncleared(s)).toEqual([{ issue: 1 }]);
      refuse = false;
      expect((await triage(s.env, { fetch: gh.fetch, now: () => DUE })).failed).toBe(false);
      expect(gh.issues.get(1)?.body).not.toContain("دل ہی تو ہے");
      expect(uncleared(s)).toEqual([]);
    });

    test("closed while its edit is still owed: not resolved until the issue is clean", async () => {
      let refuse = true;
      const gh = repo({ refuseEdit: () => refuse });
      const { s } = await opened(1, consented, gh);
      await triage(s.env, { fetch: gh.fetch, now: () => DUE });
      gh.close(1, "COMPLETED");
      expect((await triage(s.env, { fetch: gh.fetch, now: () => DUE })).resolved).toBe(0);
      expect(rows(s)[0]?.status).toBe("new");
      refuse = false;
      expect((await triage(s.env, { fetch: gh.fetch, now: () => DUE })).resolved).toBe(1);
      expect(gh.issues.get(1)?.body).not.toContain("دل ہی تو ہے");
      expect(uncleared(s)).toEqual([]);
    });

    test("an issue deleted while its edit is owed is owed no more", async () => {
      const gh = repo({ refuseEdit: () => true });
      const { s } = await opened(1, consented, gh);
      await triage(s.env, { fetch: gh.fetch, now: () => DUE });
      expect(uncleared(s)).toEqual([{ issue: 1 }]);
      gh.issues.delete(1);
      expect((await triage(s.env, { fetch: gh.fetch, now: () => DUE })).resolved).toBe(1);
      expect(uncleared(s)).toEqual([]);
    });

    test("issues that refuse every edit do not hold up the others", async () => {
      const gh = repo({ refuseEdit: (n) => n <= EDITS_PER_RUN });
      const { s } = await opened(EDITS_PER_RUN + 3, consented, gh);
      for (let hour = 0; hour < 2; hour++)
        await triage(s.env, {
          fetch: gh.fetch,
          now: () => new Date(DUE.getTime() + hour * 3_600_000),
        });
      expect(uncleared(s)).toEqual(
        Array.from({ length: EDITS_PER_RUN }, (_, i) => ({ issue: i + 1 })),
      );
    });

    test("a report no issue was opened for is cleared, and its late issue has no text", async () => {
      const s = setup(env);
      expect((await s.send(report(consented))).status).toBe(201);
      const { TRIAGE_TOKEN: _token, ...noToken } = s.env;
      const gh = repo();
      // Without the token too: clearing D1 needs nothing from GitHub.
      expect((await triage(noToken, { fetch: gh.fetch, now: () => DUE })).failed).toBe(false);
      expect(rows(s)[0]).toMatchObject({ text: null, word: null, note: null });
      expect(gh.calls).toEqual([]);

      const late = setup(env);
      expect((await late.send(report(consented))).status).toBe(201);
      expect((await triage(late.env, { fetch: gh.fetch, now: () => DUE })).opened).toBe(1);
      for (const t of typed) expect(gh.issues.get(1)?.body).not.toContain(t);
      expect(patched(gh)).toEqual([]);
    });

    test("D1 is cleared when GitHub is down, and again after a failed record of the edit", async () => {
      const { s, gh } = await opened(1);
      const down = async () => new Response("down", { status: 502 });
      expect((await triage(s.env, { fetch: down, now: () => DUE })).failed).toBe(true);
      expect(rows(s)[0]?.text).toBeNull();
      const db = s.env.DB as NonNullable<Env["DB"]>;
      let batches = 0;
      const broken: Env = {
        ...s.env,
        DB: {
          prepare: (sql) => db.prepare(sql),
          batch: async (statements) => {
            if (++batches === 2) throw new Error("D1 is down");
            return db.batch(statements);
          },
        },
      };
      expect((await triage(broken, { fetch: gh.fetch, now: () => DUE })).failed).toBe(true);
      expect(uncleared(s)).toEqual([{ issue: 1 }]);
      expect((await triage(s.env, { fetch: gh.fetch, now: () => DUE })).failed).toBe(false);
      expect(uncleared(s)).toEqual([]);
    });

    /** A run's calls to GitHub and D1 together, as CALLS_PER_RUN counts them. */
    function counting(s: ReturnType<typeof setup>, gh: ReturnType<typeof repo>) {
      const db = s.env.DB as NonNullable<Env["DB"]>;
      const count = { calls: 0 };
      const env: Env = {
        ...s.env,
        DB: {
          prepare: (sql) => {
            const st = db.prepare(sql);
            const wrap = (x: typeof st, raw: typeof st): typeof st =>
              Object.assign(Object.create(raw) as typeof st, {
                bind: (...v: (string | number | null)[]) => {
                  const b = x.bind(...v);
                  return wrap(b, b);
                },
                all: <T>() => {
                  count.calls++;
                  return x.all<T>();
                },
              });
            return wrap(st, st);
          },
          batch: (statements) => {
            count.calls++;
            return db.batch(statements);
          },
        },
      };
      const fetch = (url: string, init: RequestInit) => {
        count.calls++;
        return gh.fetch(url, init);
      };
      return { count, env, fetch };
    }

    test("a backlog of due and closed reports stays within CALLS_PER_RUN", async () => {
      const { s, gh } = seeded(120, { text: "دل" });
      for (let n = 61; n <= 120; n++) gh.close(n, "COMPLETED");
      const { count, env: counted, fetch } = counting(s, gh);
      let runs = 0;
      do {
        count.calls = 0;
        const r = await triage(counted, {
          fetch,
          now: () => new Date(DUE.getTime() + runs * 3_600_000),
        });
        expect({ runs, within: count.calls <= CALLS_PER_RUN, failed: r.failed }).toEqual({
          runs,
          within: true,
          failed: false,
        });
        expect(++runs).toBeLessThan(40);
      } while (uncleared(s).length > 0);
      expect([...gh.issues.values()].filter((i) => i.body.includes("دل"))).toEqual([]);
    });

    test("refused edits, new reports and closed issues in one run stay within CALLS_PER_RUN", async () => {
      const refused = EDITS_PER_RUN;
      const { s, gh } = seeded(470, { text: "دل" });
      // Ten owe an edit that GitHub refuses; the others are not due yet. Few are closed,
      // so the run goes on to all five queries, each with a batch of its own.
      s.sqlite.query("UPDATE reports SET time = ?").run(DUE.toISOString());
      s.sqlite
        .query("UPDATE reports SET time = ? WHERE issue <= ?")
        .run(NOW.toISOString(), refused);
      for (let n = refused + 1; n <= refused + 8; n++) gh.close(n, "COMPLETED");
      const insert = s.sqlite.query(
        `INSERT INTO reports (id, time, kind, engine_version, lexicon_version, catalogue_version,
           config_hash, output, updated, consent) VALUES (?, ?, 'line', 'e', 'l', 'c', 'h', '{}', ?, 0)`,
      );
      for (let i = 0; i < PER_RUN; i++) insert.run(`N${i}`, DUE.toISOString(), DUE.toISOString());
      const { count, env: counted, fetch } = counting(s, gh);
      const refusing = (url: string, init: RequestInit) => {
        if (init.method === "PATCH" && Number(url.split("/").at(-1)) <= refused) {
          count.calls++;
          return Promise.resolve(new Response("refused", { status: 403 }));
        }
        return fetch(url, init);
      };
      const r = await triage(counted, { fetch: refusing, now: () => DUE });
      expect({ opened: r.opened, failed: r.failed }).toEqual({ opened: PER_RUN, failed: true });
      expect(r.resolved).toBeGreaterThan(0);
      expect(count.calls).toBeLessThanOrEqual(CALLS_PER_RUN);
    });
  });
});
