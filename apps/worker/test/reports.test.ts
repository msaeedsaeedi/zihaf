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
import { fenced, issueFor, PER_RUN, triage } from "../src/triage.ts";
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
        return fail(calls.length)
          ? new Response("down", { status: 503 })
          : Response.json({ number: 100 + calls.length }, { status: 201 });
      },
    };
  };

  test("opens one issue per untriaged report, records it, and does not open it twice", async () => {
    const s = await stored(3);
    const gh = github();
    expect(await triage(s.env, { fetch: gh.fetch, now: () => NOW })).toEqual({
      opened: 3,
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
      failed: false,
    });
    expect(gh.calls.length).toBe(3);
    expect(
      s.sqlite.query("SELECT count(*) AS n FROM audit_log WHERE action = 'issue.opened'").get(),
    ).toEqual({ n: 3 });
  });

  test("a GitHub failure stops the run and leaves the rest for the next", async () => {
    const s = await stored(3);
    const gh = github((n) => n === 2);
    expect(await triage(s.env, { fetch: gh.fetch, now: () => NOW })).toEqual({
      opened: 1,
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

  test("without the repository or the token, the job does nothing", async () => {
    const s = await stored(1);
    const gh = github();
    const { TRIAGE_TOKEN: _token, ...noToken } = s.env;
    expect(await triage(noToken, { fetch: gh.fetch })).toEqual({
      opened: 0,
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
    expect(r).toEqual({ opened: 0, failed: true });
    expect(s.sqlite.query("SELECT count(*) AS n FROM audit_log WHERE id = 'old'").get()).toEqual({
      n: 0,
    });
  });
});
