// SPDX-License-Identifier: GPL-2.0-only
// RS-01, §7 "Versioning", §10 "Offline and caching": the worker loads the
// artefacts the manifest names, checks each against its SHA-256, keeps
// them in Cache Storage and drops older ones.
import { describe, expect, test } from "bun:test";
import { createEngine } from "@zihaf/engine";
import { ARTEFACT_CACHE, loadArtefacts } from "../src/engine/loader.ts";
import { BASE, fakeCaches, fakeSite, LINES } from "./engine-fakes.ts";

describe("loadArtefacts", () => {
  test("loads an engine that scans as one created from the files", async () => {
    const site = await fakeSite();
    const { artefacts, fromCache } = await loadArtefacts(BASE, { fetch: site.fetch });
    expect(fromCache).toBe(0);
    const { DIST } = await import("@zihaf/data/version");
    const files = JSON.parse(await Bun.file(`${DIST}/version.json`).text()) as Record<
      string,
      { file: string }
    >;
    const direct = createEngine({
      lexicon: new Uint8Array(await Bun.file(`${DIST}/${files.lexicon?.file}`).arrayBuffer()),
      catalogue: await Bun.file(`${DIST}/${files.catalogue?.file}`).json(),
    });
    expect(createEngine(artefacts).scanPoem(LINES)).toEqual(direct.scanPoem(LINES));
  });

  test("a second load reads the artefacts from the cache and only refetches the manifest", async () => {
    const site = await fakeSite();
    const { caches, store } = fakeCaches();
    await loadArtefacts(BASE, { fetch: site.fetch, caches });
    expect(store.size).toBe(2);
    site.fetched.length = 0;
    const again = await loadArtefacts(BASE, { fetch: site.fetch, caches });
    expect(again.fromCache).toBe(2);
    expect(site.fetched).toEqual([`${BASE}version.json`]);
  });

  test("a damaged cache entry is fetched again and replaced", async () => {
    const site = await fakeSite();
    const { caches, store } = fakeCaches();
    await loadArtefacts(BASE, { fetch: site.fetch, caches });
    const lexicon = [...store.keys()].find((u) => u.includes("lexicon"));
    if (!lexicon) throw new Error("no lexicon cached");
    const good = store.get(lexicon);
    store.set(lexicon, new Uint8Array([1, 2, 3]));
    const again = await loadArtefacts(BASE, { fetch: site.fetch, caches });
    expect(again.fromCache).toBe(1);
    expect(store.get(lexicon)).toEqual(good);
  });

  test("a cache entry that cannot be read is fetched again, not a failed load", async () => {
    const site = await fakeSite();
    const { caches, store } = fakeCaches();
    await loadArtefacts(BASE, { fetch: site.fetch, caches });
    const cache = await caches.open("x");
    const broken = {
      match: async () =>
        new Response(new ReadableStream({ pull: (c) => c.error(new Error("disk")) })),
      put: cache.put.bind(cache),
      keys: cache.keys.bind(cache),
      delete: cache.delete.bind(cache),
    } as unknown as Cache;
    const r = await loadArtefacts(BASE, {
      fetch: site.fetch,
      caches: { open: async () => broken },
    });
    expect(r.fromCache).toBe(0);
    expect(store.size).toBe(2);
  });

  test("a download that does not match its SHA-256 fails and is not cached", async () => {
    const site = await fakeSite();
    const manifest = JSON.parse(await (await site.fetch(`${BASE}version.json`)).text()) as Record<
      string,
      { file: string }
    >;
    site.override(manifest.lexicon?.file ?? "", new Uint8Array([0, 1, 2]));
    const { caches, store } = fakeCaches();
    expect(loadArtefacts(BASE, { fetch: site.fetch, caches })).rejects.toThrow(
      /does not match its SHA-256/,
    );
    await Bun.sleep(0);
    expect([...store.keys()].some((u) => u.includes("lexicon"))).toBe(false);
  });

  test("files the manifest no longer names are dropped from the cache", async () => {
    const site = await fakeSite();
    const { caches, store } = fakeCaches();
    store.set(`${BASE}artefacts/lexicon.0000000000000000.bin`, new Uint8Array([9]));
    await loadArtefacts(BASE, { fetch: site.fetch, caches });
    expect([...store.keys()].some((u) => u.includes("0000000000000000"))).toBe(false);
    expect(store.size).toBe(2);
  });

  test("progress rises to the total of the uncompressed sizes", async () => {
    const site = await fakeSite();
    const seen: [number, number][] = [];
    const { manifest } = await loadArtefacts(BASE, { fetch: site.fetch }, (l, t) =>
      seen.push([l, t]),
    );
    const total = manifest.lexicon.bytes + manifest.catalogue.bytes;
    expect(seen[0]).toEqual([0, total]);
    expect(seen.at(-1)).toEqual([total, total]);
    for (let i = 1; i < seen.length; i++)
      expect(seen[i]?.[0]).toBeGreaterThanOrEqual(seen[i - 1]?.[0] ?? 0);
  });

  test("works without Cache Storage and when opening it fails", async () => {
    const site = await fakeSite();
    const broken = { open: () => Promise.reject(new Error("denied")) };
    const r = await loadArtefacts(BASE, { fetch: site.fetch, caches: broken });
    expect(r.fromCache).toBe(0);
    expect(ARTEFACT_CACHE).toBe("zihaf-artefacts");
  });

  test.each([
    ["no manifest", "", /HTTP 404|not an object|JSON/],
    ["not an object", "[1]", /not an object/],
    ["no lexicon", JSON.stringify({ catalogue: {} }), /no lexicon|bad file/],
    [
      "a file outside artefacts/",
      JSON.stringify({
        catalogue: { file: "https://evil.example/c.json", sha256: "a".repeat(64), bytes: 1 },
        lexicon: { file: "artefacts/l.bin", sha256: "a".repeat(64), bytes: 1 },
      }),
      /bad file for catalogue/,
    ],
    [
      "a parent path",
      JSON.stringify({
        catalogue: { file: "artefacts/../x.json", sha256: "a".repeat(64), bytes: 1 },
        lexicon: { file: "artefacts/l.bin", sha256: "a".repeat(64), bytes: 1 },
      }),
      /bad file for catalogue/,
    ],
    [
      "a malformed hash",
      JSON.stringify({
        catalogue: { file: "artefacts/c.json", sha256: "xyz", bytes: 1 },
        lexicon: { file: "artefacts/l.bin", sha256: "a".repeat(64), bytes: 1 },
      }),
      /bad sha256 for catalogue/,
    ],
  ])("rejects a manifest with %s", async (_name, body, error) => {
    const site = await fakeSite();
    if (body === "") {
      const fetch = (u: string) =>
        u.endsWith("version.json")
          ? Promise.resolve(new Response("", { status: 404 }))
          : site.fetch(u);
      expect(loadArtefacts(BASE, { fetch })).rejects.toThrow(error);
    } else {
      site.override("version.json", body);
      expect(loadArtefacts(BASE, { fetch: site.fetch })).rejects.toThrow(error);
    }
  });
});
