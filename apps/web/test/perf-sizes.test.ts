// SPDX-License-Identifier: GPL-2.0-only
// WP-QA-04 BM-SIZ-01..04: the size checks on the built site.
import { describe, expect, test } from "bun:test";
import { brotliCompressSync, brotliDecompressSync } from "node:zlib";
import { BUDGET, brotli, type BuiltFile, overBudget, siteSizes } from "../perf/sizes.ts";

const file = (path: string, bytes: Uint8Array | string = path): BuiltFile => ({
  path,
  bytes: typeof bytes === "string" ? new TextEncoder().encode(bytes) : bytes,
});

describe("WP-QA-04 BM-SIZ-01..04: sizes", () => {
  test("brotli measures what decompresses back to the bytes", () => {
    const b = new TextEncoder().encode("دل ناداں ".repeat(500));
    const n = brotli(b);
    expect(n).toBeLessThan(b.length);
    // Quality 11 never does worse than the default quality.
    expect(n).toBeLessThanOrEqual(brotliCompressSync(b).length);
    expect(new Uint8Array(brotliDecompressSync(brotliCompressSync(b)))).toEqual(b);
  });

  test("each part is measured from its own files; a build missing one is a problem", () => {
    const font = new Uint8Array(1000);
    const site = [
      file("index.html", "<html>".repeat(100)),
      file("404.html", "x".repeat(5000)),
      file("assets/worker-Ab1.js", "engine();".repeat(200)),
      file("assets/Noto.x.woff2", font),
      file("assets/Noto.y.woff2", font),
      file("artefacts/lexicon.abc.bin", new Uint8Array(4000)),
      file("artefacts/catalogue.abc.json", "{}"),
    ];
    const s = siteSizes(site);
    if (typeof s === "string") throw new Error(s);
    expect(s.engine).toBe(brotli(site[2]?.bytes ?? new Uint8Array()));
    expect(s.lexicon).toBe(brotli(new Uint8Array(4000)));
    // Fonts are not compressed again.
    expect(s.fonts).toBe(2000);
    expect(s.files).toBe(7);
    // Every file but the 404 page and the headers file, each at its download size.
    const expected = site
      .filter((f) => f.path !== "404.html")
      .reduce((n, f) => n + (f.path.endsWith(".woff2") ? f.bytes.length : brotli(f.bytes)), 0);
    expect(s.firstVisit).toBe(expected);
    const headers = siteSizes([...site, file("_headers", "x".repeat(900))]);
    expect(typeof headers !== "string" && headers.firstVisit).toBe(expected);
    const licences = siteSizes([...site, file("licences.txt", "MIT License ".repeat(90))]);
    expect(typeof licences !== "string" && licences.firstVisit).toBe(expected);
    const agents = ["llms.txt", "llms-full.txt", "metres.json"].map((p) =>
      file(p, "metre ".repeat(90)),
    );
    const withAgents = siteSizes([...site, ...agents]);
    expect(typeof withAgents !== "string" && withAgents.firstVisit).toBe(expected);
    const page = siteSizes([...site, file("privacy/index.html", "<p>".repeat(90))]);
    expect(typeof page !== "string" && page.firstVisit).toBeGreaterThan(expected);
    expect(siteSizes(site.filter((f) => !f.path.includes("worker")))).toMatch(/engine worker/);
    expect(siteSizes([...site, file("assets/worker-Cd2.js")])).toMatch(/found 2/);
    expect(siteSizes(site.filter((f) => !f.path.includes("lexicon")))).toMatch(/lexicon/);
  });

  test("a size over its budget is named; one at the budget passes", () => {
    const at = { ...BUDGET, firstVisit: 0 };
    expect(overBudget(at)).toEqual([]);
    expect(overBudget({ ...at, engine: BUDGET.engine + 1, files: BUDGET.files + 1 })).toEqual([
      `engine: ${BUDGET.engine + 1} is over its budget of ${BUDGET.engine}`,
      `files: ${BUDGET.files + 1} is over its budget of ${BUDGET.files}`,
    ]);
  });
});
