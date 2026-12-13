// SPDX-License-Identifier: GPL-2.0-only
// WP-QA-04: the parts of the browser harness that can be checked without a
// browser: percentiles, and the server's compression and shaping.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { FAST_4G, type Served, serve } from "../perf/serve.ts";
import { percentile, summarise } from "../perf/stats.ts";

describe("WP-QA-04: percentiles", () => {
  test("nearest rank: a reported value is one that was measured", () => {
    const v = [5, 1, 4, 2, 3, 6, 7, 8, 9, 10];
    expect([percentile(v, 50), percentile(v, 95), percentile(v, 100)]).toEqual([5, 10, 10]);
    expect(percentile([7], 95)).toBe(7);
    const twenty = Array.from({ length: 20 }, (_, i) => i + 1);
    expect(percentile(twenty, 95)).toBe(19);
    expect(summarise(twenty)).toEqual({ n: 20, median: 10, p95: 19, max: 20 });
    expect(() => percentile([], 50)).toThrow(RangeError);
    expect(() => percentile([1], 0)).toThrow(RangeError);
  });

  test("Fast 4G is DevTools' preset", () => {
    expect(FAST_4G).toEqual({ bytesPerSecond: 1_012_500, latencyMs: 165 });
  });
});

describe("WP-QA-04: the shaped server", () => {
  let dir = "";
  let s: Served;
  const text = "دل ناداں تجھے ہوا کیا ہے\n".repeat(2000);
  const blob = new Uint8Array(40_000).map((_, i) => (i * 7919) % 251);
  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), "zihaf-perf-"));
    await writeFile(join(dir, "index.html"), text);
    await writeFile(join(dir, "a.woff2"), blob);
    await writeFile(join(dir, "b.woff2"), blob);
    s = await serve(dir);
  });
  afterAll(async () => {
    s.stop();
    await rm(dir, { recursive: true });
  });

  test("text is sent brotli-compressed and arrives whole; missing files and escapes are refused", async () => {
    const raw = await fetch(`${s.url}/`, {
      headers: { "accept-encoding": "br" },
      decompress: false,
    });
    expect(raw.headers.get("content-encoding")).toBe("br");
    expect((await raw.arrayBuffer()).byteLength).toBeLessThan(
      new TextEncoder().encode(text).length / 10,
    );
    expect(await (await fetch(`${s.url}/`)).text()).toBe(text);
    expect((await fetch(`${s.url}/nope.js`)).status).toBe(404);
    expect((await fetch(`${s.url}/..%2f..%2fetc%2fpasswd`)).status).not.toBe(200);
  });

  test("a shaped response takes its round trip plus its bytes over the bandwidth", async () => {
    s.shape({ bytesPerSecond: 400_000, latencyMs: 50 });
    const t = performance.now();
    const b = new Uint8Array(await (await fetch(`${s.url}/a.woff2`)).arrayBuffer());
    const ms = performance.now() - t;
    expect(b).toEqual(blob);
    // 50 ms + 40,000 / 400,000 s = 150 ms.
    expect(ms).toBeGreaterThan(140);
    // Loose: only the lower bound tests the shaping; this one catches a hang.
    expect(ms).toBeLessThan(2_000);
    s.shape(null);
  });

  test("two responses at once share the link", async () => {
    s.shape({ bytesPerSecond: 400_000, latencyMs: 0 });
    const t = performance.now();
    await Promise.all(
      ["a", "b"].map(async (f) => (await fetch(`${s.url}/${f}.woff2`)).arrayBuffer()),
    );
    const ms = performance.now() - t;
    // 80,000 bytes over one 400,000 B/s link: 200 ms, not 100.
    expect(ms).toBeGreaterThan(185);
    s.shape(null);
  });
});
