// SPDX-License-Identifier: GPL-2.0-only
// WP-OPS-02 (privacy §10): the lines the Worker writes itself have one fixed
// shape each. No poem text, reporter's note, address, header or query reaches
// them, not even through an error. Cloudflare's own log of each request, which
// can hold the IP address, is off by configuration (QR-10): the last test.
import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import { createApp } from "../src/app.ts";
import type { Env } from "../src/env.ts";
import { logLine } from "../src/log.ts";
import { REPORT_ACTION } from "../src/turnstile.ts";
import { testDb } from "./d1.ts";

const SITE = "https://zihaf.test";
const NOTE = "یہ مصرع غلط ہے";

const parse = (line: string): Record<string, unknown> =>
  JSON.parse(line) as Record<string, unknown>;

describe("WP-OPS-02: each log line has a fixed shape", () => {
  test("fields outside the shape are dropped, so text or an address cannot ride along", () => {
    const extra = {
      event: "error",
      route: "asset",
      name: "TypeError",
      note: NOTE,
      ip: "203.0.113.7",
    } as never;
    expect(parse(logLine(extra))).toEqual({ event: "error", route: "asset", name: "TypeError" });
  });

  test("a scheduled triage run logs its counts and nothing else", () => {
    const line = logLine({ event: "triage", opened: 2, resolved: 1, failed: false });
    expect(parse(line)).toEqual({ event: "triage", opened: 2, resolved: 1, failed: false });
  });

  test("an error line carries the error's class name, sanitised, never its message", () => {
    expect(parse(logLine({ event: "error", route: "/api/v1/reports", name: "TypeError" }))).toEqual(
      { event: "error", route: "/api/v1/reports", name: "TypeError" },
    );
    // A name with text in it is reduced to ASCII letters, digits and underscores.
    const odd = logLine({ event: "error", route: "asset", name: "Error: ص" });
    expect(parse(odd).name).toBe("Error___");
    expect(odd).not.toContain("ص");
    const long = logLine({ event: "error", route: "asset", name: "E".repeat(200) });
    expect((parse(long).name as string).length).toBe(40);
  });

  test("an unknown event is refused, so a new kind of line is a reviewed change", () => {
    expect(() => logLine({ event: "poem", text: NOTE } as never)).toThrow("unknown log event");
    // Requests are not logged (ch. 10).
    const request = { event: "request", route: "asset", method: "GET", status: 200, ms: 1 };
    expect(() => logLine(request as never)).toThrow("unknown log event");
  });
});

describe("WP-OPS-02: a request that stores a report logs no text, note or address", () => {
  function intake(db = testDb().db) {
    const lines: string[] = [];
    const app = createApp({
      now: () => new Date("2026-12-20T10:00:00Z"),
      log: (line) => lines.push(line),
      fetch: async () =>
        Response.json({ success: true, action: REPORT_ACTION, hostname: "zihaf.test" }),
    });
    const env = {
      DB: db,
      TURNSTILE_SECRET: "secret",
      REPORT_LIMIT: { limit: async () => ({ success: true }) },
    } as unknown as Env;
    const send = (body: unknown) =>
      app.fetch(
        new Request(`${SITE}/api/v1/reports`, {
          method: "POST",
          headers: {
            origin: SITE,
            "content-type": "application/json",
            "cf-connecting-ip": "203.0.113.7",
            "user-agent": "UA-SECRET",
          },
          body: JSON.stringify(body),
        }),
        env,
      );
    return { lines, send, app };
  }

  const report = {
    kind: "line",
    versions: { engine: "0.0.0", lexicon: "abc", catalogue: "def", g2p: null, config: "c0ffee" },
    output: { level: "noFit", matches: [], words: [["=-"], ["==", "=x"]] },
    consent: true,
    note: NOTE,
    expected: "=-==-",
    turnstile: "token",
  };

  test("a stored report and an unknown path leave no line of ours", async () => {
    const { lines, send, app } = intake();
    expect((await send(report)).status).toBe(201);
    expect((await app.fetch(new Request(`${SITE}/api/v1/none?text=${NOTE}`))).status).toBe(404);
    expect(lines).toEqual([]);
  });

  test("a failing store is logged as an error by class name only, and the answer is a 500 problem", async () => {
    const broken = {
      prepare: () => {
        throw new TypeError(`database refused ${NOTE}`);
      },
      batch: async () => [],
    };
    const { lines, send } = intake(broken as never);
    const res = await send(report);
    expect(res.status).toBe(500);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
    const all = lines.join("\n");
    expect(all).not.toContain(NOTE);
    expect(lines.map(parse)).toEqual([
      { event: "error", route: "/api/v1/reports", name: "TypeError" },
    ]);
  });
});

describe("WP-OPS-02 QR-10: Cloudflare stores our lines, not its own log of each request", () => {
  test("logs are on, request logs off, and the values after ? in a URL are hidden", async () => {
    const file = join(import.meta.dir, "..", "wrangler.jsonc");
    const config = Bun.JSONC.parse(await Bun.file(file).text()) as { observability?: unknown };
    expect(config.observability).toEqual({
      redact_query_string: true,
      logs: { enabled: true, invocation_logs: false },
    });
  });
});
