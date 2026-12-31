// SPDX-License-Identifier: GPL-2.0-only
// ADR-054 (#166): right after a deploy, a server can have the new page and not
// yet its files. The script then takes the file from KV, where the deploy put
// it before going live.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { bulkFile, CHECK, KEEP_DAYS } from "../scripts/new-files.ts";
import { createApp } from "../src/app.ts";
import type { Env } from "../src/env.ts";

const SITE = "https://zihaf.test";
const JS = "assets/home-B65rRta6.js";

/** A KV namespace with these files, and the keys it was asked for. */
function store(files: Record<string, string>) {
  const asked: string[] = [];
  const kv = {
    get: async (key: string) => {
      asked.push(key);
      const text = files[key];
      return text === undefined ? null : new Response(text).body;
    },
  };
  return { asked, kv };
}
const ASSETS = { fetch: async () => new Response("the 404 page", { status: 404 }) };
const ask = (path: string, env: Partial<Env>, init: RequestInit = {}) =>
  createApp({ log: () => {} }).fetch(new Request(`${SITE}/${path}`, init), { ASSETS, ...env });

describe("ADR-054: a file missing on this server comes from KV", () => {
  test("with its type, a short cache time and a policy of its own", async () => {
    const { kv } = store({ [JS]: "code" });
    const r = await ask(JS, { FILES: kv });
    expect([r.status, await r.text()]).toEqual([200, "code"]);
    expect(r.headers.get("content-type")).toBe("text/javascript; charset=utf-8");
    expect(r.headers.get("cache-control")).toBe("public, max-age=300");
    // The engine's worker is held by the policy its own script is sent with.
    expect(r.headers.get("content-security-policy")).toBe(
      "default-src 'none'; script-src 'self'; connect-src 'self'",
    );
  });

  test("each kind of file has its type", async () => {
    const types: Record<string, string> = {
      "assets/page-A.css": "text/css; charset=utf-8",
      "assets/font-A.woff2": "font/woff2",
      "artefacts/catalogue.0a.json": "application/json",
      // As public/_headers has it, so that it is sent compressed.
      "artefacts/lexicon.0a.bin": "application/x-protobuf",
      "help/fits-en-dark.webp": "image/webp",
    };
    for (const [path, type] of Object.entries(types)) {
      const r = await ask(path, { FILES: store({ [path]: "x" }).kv });
      expect([path, r.status, r.headers.get("content-type")]).toEqual([path, 200, type]);
    }
  });

  test("a file KV does not have gets the 404 page", async () => {
    const { kv, asked } = store({});
    const r = await ask(JS, { FILES: kv });
    expect([r.status, await r.text()]).toEqual([404, "the 404 page"]);
    expect(asked).toEqual([JS]);
  });

  test("so does every file when KV is absent or fails: over its limit, say", async () => {
    const down = { get: () => Promise.reject(new Error("daily limit")) };
    const broken = {
      get: () => {
        throw new Error("no such namespace");
      },
    };
    for (const env of [{}, { FILES: down }, { FILES: broken }])
      expect((await ask(JS, env)).status).toBe(404);
  });

  test("KV is asked for nothing but the site's own kinds of file", async () => {
    const paths = [
      "wp-login.php",
      "assets/x.php",
      "assets/a/b.js",
      "assets/%2e%2e/secret.js",
      "help/index.html",
      "help/",
      "sw.js",
      "version.json",
      "toString.js",
      "assets/x.toString",
    ];
    const { kv, asked } = store({});
    for (const p of paths) expect((await ask(p, { FILES: kv })).status).toBe(404);
    expect(asked).toEqual([]);
  });

  test("only for reading: a POST is not answered from KV", async () => {
    const { kv, asked } = store({ [JS]: "code" });
    expect((await ask(JS, { FILES: kv }, { method: "POST" })).status).toBe(404);
    expect(asked).toEqual([]);
    expect((await ask(JS, { FILES: kv }, { method: "HEAD" })).status).toBe(200);
  });
});

describe("ADR-054: what a deploy puts in KV", () => {
  let dist = "";
  beforeAll(async () => {
    dist = await mkdtemp(join(tmpdir(), "zihaf-new-files-"));
    for (const d of ["assets", "artefacts", "help"]) await mkdir(join(dist, d));
    await writeFile(join(dist, JS), "code: دل");
    await writeFile(join(dist, "artefacts", "lexicon.0a.bin"), new Uint8Array([0, 255, 10]));
    await writeFile(join(dist, "help", "index.html"), "a page");
    await writeFile(join(dist, "help", "a.webp"), "picture");
    await writeFile(join(dist, "assets", "x.odd"), "?");
    await writeFile(join(dist, "index.html"), "a page");
    await writeFile(join(dist, "sw.js"), "worker");
  });
  afterAll(() => rm(dist, { recursive: true }));

  test("every file a page asks for, byte for byte, for a limited time; no page", async () => {
    const { entries } = await bulkFile(dist);
    expect(entries.map((e) => e.key)).toEqual([
      "artefacts/lexicon.0a.bin",
      JS,
      "help/a.webp",
      CHECK,
    ]);
    expect([...Buffer.from(entries[0]?.value ?? "", "base64")]).toEqual([0, 255, 10]);
    expect(Buffer.from(entries[1]?.value ?? "", "base64").toString()).toBe("code: دل");
    for (const e of entries)
      expect([e.base64, e.expiration_ttl]).toEqual([true, KEEP_DAYS * 86_400]);
  });

  test("one more file that no build has, so the deploy can see KV answer on the live site", async () => {
    const { entries } = await bulkFile(dist);
    const text = Buffer.from(entries.at(-1)?.value ?? "", "base64").toString();
    const r = await ask(CHECK, { FILES: store({ [CHECK]: text }).kv });
    expect([r.status, await r.text()]).toEqual([200, "// from KV\n"]);
    const workflow = join(import.meta.dir, "../../../.github/workflows/deploy.yml");
    expect(await Bun.file(workflow).text()).toContain(`$SITE/${CHECK}`);
  });

  test("a kind of file the script would not serve is named", async () => {
    expect((await bulkFile(dist)).skipped).toEqual(["assets/x.odd"]);
  });

  test("a build without files is refused: it is not a build", async () => {
    const empty = await mkdtemp(join(tmpdir(), "zihaf-new-files-"));
    const said = await bulkFile(empty).then(
      () => "accepted",
      (e: Error) => e.message,
    );
    await rm(empty, { recursive: true });
    expect(said).toContain("no files");
  });
});

test("ADR-054: the configuration lets a missing file reach the script, and binds KV", async () => {
  const { assets, kv_namespaces } = Bun.JSONC.parse(
    await Bun.file(join(import.meta.dir, "..", "wrangler.jsonc")).text(),
  ) as { assets: Record<string, unknown>; kv_namespaces?: { binding: string }[] };
  // With `run_worker_first` a list, the host answers every other missing path itself.
  expect(assets).not.toHaveProperty("run_worker_first");
  expect(assets["not_found_handling"]).toBe("404-page");
  expect(kv_namespaces?.map((n) => n.binding)).toEqual(["FILES"]);
});
