// SPDX-License-Identifier: GPL-2.0-only
// A static server for the built site that shapes its own traffic (WP-QA-04):
// every response waits one round trip, then shares one link of a fixed
// bandwidth with every other response in flight. Shaping at the server
// covers every request alike, the page's, the engine worker's and the
// service worker's. Text and artefacts are sent brotli-compressed, as the
// host serves them, with the headers the site's `_headers` gives them.
import { readdir, readFile } from "node:fs/promises";
import { join, normalize } from "node:path";
import { brotliCompressSync, constants } from "node:zlib";
import { headersFor, parseHeaders } from "../integrations/headers.ts";

export interface Link {
  /** Bytes per second, both directions summed into one budget here. */
  readonly bytesPerSecond: number;
  /** Delay before each response starts, in milliseconds. */
  readonly latencyMs: number;
}

/**
 * Chrome DevTools' "Fast 4G" preset (devtools-frontend,
 * front_end/core/sdk/NetworkManager.ts): 9 Mbit/s down at 0.9 of nominal,
 * and its 60 ms target round trip times its factor of 2.75.
 */
export const FAST_4G: Link = { bytesPerSecond: (9_000_000 / 8) * 0.9, latencyMs: 60 * 2.75 };

const TYPES: Record<string, string> = {
  html: "text/html; charset=utf-8",
  js: "text/javascript",
  css: "text/css",
  json: "application/json",
  bin: "application/octet-stream",
  woff2: "font/woff2",
  svg: "image/svg+xml",
  webp: "image/webp",
};
/**
 * The host's own brotli: its sizes for the scripts, the styles and the lexicon
 * were within 3% of this quality's (24 December 2026, #146).
 */
const QUALITY = 4;
const COMPRESS = /\.(html|css|js|json|bin|svg)$/;
const CHUNK = 16 * 1024;

export interface Served {
  readonly url: string;
  /** Requests served, by path. */
  readonly log: string[];
  /** Changes the link for later requests; null serves at full speed. */
  shape(link: Link | null): void;
  stop(): void;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Every compressible file under `dir`, compressed once, before any request is timed. */
async function precompress(dir: string): Promise<Map<string, Uint8Array>> {
  const out = new Map<string, Uint8Array>();
  for (const e of await readdir(dir, { withFileTypes: true, recursive: true })) {
    if (!e.isFile() || !COMPRESS.test(e.name)) continue;
    const file = normalize(join(e.parentPath, e.name));
    out.set(
      file,
      brotliCompressSync(await readFile(file), {
        params: { [constants.BROTLI_PARAM_QUALITY]: QUALITY },
      }),
    );
  }
  return out;
}

export async function serve(dist: string, port = 0): Promise<Served> {
  let link: Link | null = null;
  /** When the shared link is next free, in ms since the epoch. */
  let freeAt = 0;
  const log: string[] = [];
  const compressed = await precompress(dist);
  const rules = parseHeaders(await readFile(join(dist, "_headers"), "utf8").catch(() => ""));

  const server = Bun.serve({
    port,
    async fetch(req) {
      const url = new URL(req.url);
      let path = decodeURIComponent(url.pathname);
      if (path.endsWith("/")) path += "index.html";
      const file = normalize(join(dist, path));
      if (!file.startsWith(normalize(dist))) return new Response("", { status: 403 });
      let body: Uint8Array;
      try {
        body = await readFile(file);
      } catch {
        // As the host's not_found_handling "404-page" (apps/worker/wrangler.jsonc).
        const page = await readFile(join(dist, "404.html")).catch(() => "not found");
        return new Response(page as BodyInit, {
          status: 404,
          headers: headersFor(rules, url.pathname, { "content-type": TYPES["html"] ?? "" }),
        });
      }
      log.push(url.pathname);
      const ext = path.slice(path.lastIndexOf(".") + 1);
      const headers = headersFor(rules, url.pathname, {
        "content-type": TYPES[ext] ?? "application/octet-stream",
      });
      if (COMPRESS.test(path) && (req.headers.get("accept-encoding") ?? "").includes("br")) {
        let br = compressed.get(file);
        if (!br) {
          br = brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: QUALITY } });
          compressed.set(file, br);
        }
        body = br;
        headers.set("content-encoding", "br");
      }
      const l = link;
      if (l === null) return new Response(body as BodyInit, { headers });
      await sleep(l.latencyMs);
      const bytes = body;
      let at = 0;
      const stream = new ReadableStream<Uint8Array>({
        async pull(c) {
          if (at >= bytes.length) return c.close();
          const chunk = bytes.subarray(at, at + CHUNK);
          at += chunk.length;
          // The link is shared: this chunk goes when the link is free.
          const start = Math.max(Date.now(), freeAt);
          freeAt = start + (chunk.length / l.bytesPerSecond) * 1000;
          await sleep(freeAt - Date.now());
          c.enqueue(chunk);
        },
      });
      return new Response(stream, { headers });
    },
  });
  return {
    url: `http://localhost:${server.port}`,
    log,
    shape: (l) => {
      link = l;
      freeAt = 0;
    },
    stop: () => void server.stop(true),
  };
}
