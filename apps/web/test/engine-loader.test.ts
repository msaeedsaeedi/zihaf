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
      g2p: new Uint8Array(await Bun.file(`${DIST}/${files.g2p?.file}`).arrayBuffer()),
    });
    expect(direct.versions.g2p).not.toBeNull();
    expect(createEngine(artefacts).versions).toEqual(direct.versions);
    expect(createEngine(artefacts).scanPoem(LINES)).toEqual(direct.scanPoem(LINES));
  });

  test("a second load reads the artefacts from the cache and only refetches the manifest", async () => {
    const site = await fakeSite();
    const { caches, store } = fakeCaches();
    await loadArtefacts(BASE, { fetch: site.fetch, caches });
    // The three artefacts and the manifest they were loaded by (for offline use).
    expect(store.size).toBe(4);
    site.fetched.length = 0;
    const again = await loadArtefacts(BASE, { fetch: site.fetch, caches });
    expect(again.fromCache).toBe(3);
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
    expect(again.fromCache).toBe(2);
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
    // Two artefacts and the manifest copy.
    expect(store.size).toBe(4);
  });

  test("a download that does not match its SHA-256 fails and is not cached", async () => {
    const site = await fakeSite();
    const manifest = JSON.parse(await (await site.fetch(`${BASE}version.json`)).text()) as Record<
      string,
      { file: string }
    >;
    site.override(manifest.lexicon?.file ?? "", new Uint8Array([0, 1, 2]));
    const { caches, store } = fakeCaches();
    await expect(loadArtefacts(BASE, { fetch: site.fetch, caches })).rejects.toThrow(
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
    expect([...store.keys()].filter((u) => u.includes("/artefacts/")).length).toBe(3);
    expect(store.has(`${BASE}version.json`)).toBe(true);
  });

  test("WP-ENG-10: a manifest from before the unknown-word model still loads", async () => {
    const site = await fakeSite();
    const m = JSON.parse(await (await site.fetch(`${BASE}version.json`)).text()) as Record<
      string,
      unknown
    >;
    delete m.g2p;
    site.override("version.json", JSON.stringify(m));
    const { artefacts, manifest } = await loadArtefacts(BASE, { fetch: site.fetch });
    expect(manifest.g2p).toBeUndefined();
    expect(createEngine(artefacts).versions.g2p).toBeNull();
    // One that names it badly is refused, like any other entry.
    site.override("version.json", JSON.stringify({ ...m, g2p: { file: "../x" } }));
    await expect(loadArtefacts(BASE, { fetch: site.fetch })).rejects.toThrow("bad file for g2p");
  });

  test("progress rises to the total of the uncompressed sizes", async () => {
    const site = await fakeSite();
    const seen: [number, number][] = [];
    const { manifest } = await loadArtefacts(BASE, { fetch: site.fetch }, (l, t) =>
      seen.push([l, t]),
    );
    const total = manifest.lexicon.bytes + manifest.catalogue.bytes + (manifest.g2p?.bytes ?? 0);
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
      await expect(loadArtefacts(BASE, { fetch })).rejects.toThrow(error);
    } else {
      site.override("version.json", body);
      await expect(loadArtefacts(BASE, { fetch: site.fetch })).rejects.toThrow(error);
    }
  });

  test("FR-UI-03: offline, the last manifest loads the engine from the cache", async () => {
    const site = await fakeSite();
    const { caches } = fakeCaches();
    const online = await loadArtefacts(BASE, { fetch: site.fetch, caches });
    expect(online.manifestFrom).toBe("network");
    const offline = (): Promise<Response> => Promise.reject(new TypeError("Failed to fetch"));
    const r = await loadArtefacts(BASE, { fetch: offline, caches });
    expect(r.manifestFrom).toBe("cache");
    expect(r.fromCache).toBe(3);
    expect(r.manifest).toEqual(online.manifest);
    expect(createEngine(r.artefacts).scanPoem(LINES)).toEqual(
      createEngine(online.artefacts).scanPoem(LINES),
    );
    // A server error on the manifest falls back the same way.
    const broken = async (): Promise<Response> => new Response("", { status: 503 });
    expect((await loadArtefacts(BASE, { fetch: broken, caches })).manifestFrom).toBe("cache");
  });

  test("FR-UI-03: offline with nothing stored is a failed load, not a hang", async () => {
    const offline = (): Promise<Response> => Promise.reject(new TypeError("Failed to fetch"));
    await expect(
      loadArtefacts(BASE, { fetch: offline, caches: fakeCaches().caches }),
    ).rejects.toThrow("Failed to fetch");
    await expect(loadArtefacts(BASE, { fetch: offline })).rejects.toThrow("Failed to fetch");
  });

  test("FR-UI-03: a damaged stored manifest is not used", async () => {
    const site = await fakeSite();
    const { caches, store } = fakeCaches();
    await loadArtefacts(BASE, { fetch: site.fetch, caches });
    store.set(`${BASE}version.json`, new TextEncoder().encode('{"lexicon": 1}'));
    const offline = (): Promise<Response> => Promise.reject(new TypeError("Failed to fetch"));
    await expect(loadArtefacts(BASE, { fetch: offline, caches })).rejects.toThrow("version.json");
  });
});

describe("#166: the minutes after a deploy, when either version may answer", () => {
  const waits = (): { wait: (ms: number) => Promise<void>; waited: number[] } => {
    const waited: number[] = [];
    return { waited, wait: async (ms) => void waited.push(ms) };
  };
  /** The site, with a manifest that names another lexicon until `turn` reads of it. */
  async function changeover(turn: number, change: (lexicon: Record<string, unknown>) => void) {
    const site = await fakeSite();
    const manifest = await (await site.fetch(`${BASE}version.json`)).text();
    const old = JSON.parse(manifest) as { lexicon: Record<string, unknown> };
    change(old.lexicon);
    let reads = 0;
    const asked: (RequestInit | undefined)[] = [];
    const fetch = async (url: string, init?: RequestInit): Promise<Response> => {
      asked.push(init);
      if (url === `${BASE}version.json` && ++reads < turn) return new Response(JSON.stringify(old));
      return site.fetch(url);
    };
    return { fetch, asked, reads: () => reads };
  }
  const gone = (l: Record<string, unknown>): void => void (l.file = "artefacts/lexicon.old.bin");

  test("an old manifest whose file is gone is read again until the new one answers", async () => {
    const site = await changeover(3, gone);
    const { wait, waited } = waits();
    const shown: number[] = [];
    const r = await loadArtefacts(BASE, { fetch: site.fetch, wait }, (n) => shown.push(n));
    // The catalogue was counted before the first try failed.
    expect(shown.some((n) => n > 0)).toBe(true);
    expect(shown).toEqual([...shown].sort((a, b) => a - b));
    expect(createEngine(r.artefacts).scanPoem(LINES).lines.length).toBe(LINES.length);
    expect(site.reads()).toBe(3);
    expect(waited).toEqual([1000, 2000]);
  });

  test("so is one whose artefact has a format this script cannot read, before downloading it", async () => {
    const site = await changeover(2, (l) => {
      l.format = 2;
      l.file = "artefacts/lexicon.never-asked-for.bin";
      l.sha256 = "0".repeat(64);
    });
    const { wait, waited } = waits();
    const asked: string[] = [];
    const fetch = (url: string, init?: RequestInit): Promise<Response> => {
      asked.push(url);
      return site.fetch(url, init);
    };
    await loadArtefacts(BASE, { fetch, wait });
    expect(waited).toEqual([1000]);
    expect(asked.some((u) => u.includes("never-asked-for"))).toBe(false);
  });

  test("a file that stays missing is an error after the last wait, and the store is kept", async () => {
    const site = await changeover(Infinity, gone);
    const { caches, store } = fakeCaches();
    await loadArtefacts(BASE, { fetch: (await fakeSite()).fetch, caches });
    const before = [...store.keys()].sort();
    const { wait, waited } = waits();
    await expect(loadArtefacts(BASE, { fetch: site.fetch, caches, wait })).rejects.toThrow(
      "artefacts/lexicon.old.bin: HTTP 404",
    );
    await Bun.sleep(50);
    expect(waited).toEqual([1000, 2000, 4000, 8000, 15000, 30000]);
    expect([...store.keys()].sort()).toEqual(before);
  });

  test("other failures, and an offline start, are not tried again", async () => {
    const { wait, waited } = waits();
    const site = await fakeSite();
    const broken = async (url: string): Promise<Response> =>
      url.includes("lexicon") ? new Response("", { status: 500 }) : site.fetch(url);
    await expect(loadArtefacts(BASE, { fetch: broken, wait })).rejects.toThrow("HTTP 500");
    // The stored manifest is of another format, and there is no network.
    const { caches, store } = fakeCaches();
    const { fetch } = await changeover(Infinity, (l) => void (l.format = 2));
    const text = await (await fetch(`${BASE}version.json`)).text();
    store.set(`${BASE}version.json`, new TextEncoder().encode(text));
    const offline = (): Promise<Response> => Promise.reject(new TypeError("Failed to fetch"));
    await expect(loadArtefacts(BASE, { fetch: offline, caches, wait })).rejects.toThrow("format 2");
    await Bun.sleep(50);
    expect(waited).toEqual([]);
  });

  test("a 404 the browser kept is never trusted: artefacts are asked for again", async () => {
    // The host marks /artefacts/* immutable for a year, its 404s included.
    const site = await changeover(1, () => {});
    await loadArtefacts(BASE, { fetch: site.fetch });
    expect(site.asked.length).toBe(4);
    for (const init of site.asked) expect(init?.cache).toBe("no-cache");
  });
});

describe("#145: the script names its own data files", () => {
  const built = async (site: Awaited<ReturnType<typeof fakeSite>>): Promise<unknown> =>
    (await site.fetch(`${BASE}version.json`)).json();
  const noWait = { wait: async () => {} };

  test("the engine starts without asking for the manifest", async () => {
    const site = await fakeSite();
    const manifest = await built(site);
    const { caches, store } = fakeCaches();
    site.fetched.length = 0;
    const r = await loadArtefacts(BASE, { fetch: site.fetch, caches, built: manifest });
    expect(r.manifestFrom).toBe("build");
    expect(site.fetched.some((u) => u.endsWith("version.json"))).toBe(false);
    expect(site.fetched.length).toBe(3);
    // A second visit asks for nothing at all.
    site.fetched.length = 0;
    const again = await loadArtefacts(BASE, { fetch: site.fetch, caches, built: manifest });
    expect(again.fromCache).toBe(3);
    expect(site.fetched).toEqual([]);
    expect(createEngine(again.artefacts).scanPoem(LINES).lines.length).toBe(LINES.length);
    // The manifest is kept beside them, for a script whose own files are not here yet.
    expect(store.has(`${BASE}version.json`)).toBe(true);
  });

  test("#166: a file of its own that is gone: the manifest is read, at once", async () => {
    const site = await fakeSite();
    const old = (await built(site)) as { lexicon: { file: string } };
    old.lexicon.file = "artefacts/lexicon.old.bin";
    const waited: number[] = [];
    const wait = async (ms: number): Promise<void> => void waited.push(ms);
    const r = await loadArtefacts(BASE, { fetch: site.fetch, wait, built: old });
    expect(r.manifestFrom).toBe("network");
    expect(waited).toEqual([]);
  });

  test("FR-UI-03: offline, before its own files were ever loaded, the kept manifest starts it", async () => {
    const site = await fakeSite();
    const { caches } = fakeCaches();
    await loadArtefacts(BASE, { fetch: site.fetch, caches });
    const next = (await built(site)) as { lexicon: { file: string } };
    next.lexicon.file = "artefacts/lexicon.next.bin";
    const offline = (): Promise<Response> => Promise.reject(new TypeError("Failed to fetch"));
    const r = await loadArtefacts(BASE, { fetch: offline, caches, built: next });
    expect(r.manifestFrom).toBe("cache");
    expect(r.fromCache).toBe(3);
  });

  test("a damaged file is fetched again, and a wrong download is still refused", async () => {
    const site = await fakeSite();
    const manifest = (await built(site)) as { lexicon: { file: string } };
    const { caches, store } = fakeCaches();
    await loadArtefacts(BASE, { fetch: site.fetch, caches, built: manifest });
    const at = `${BASE}${manifest.lexicon.file}`;
    const good = store.get(at);
    store.set(at, new Uint8Array([1, 2, 3]));
    const r = await loadArtefacts(BASE, { fetch: site.fetch, caches, built: manifest });
    expect(r.fromCache).toBe(2);
    expect(store.get(at)).toEqual(good);
    store.delete(at);
    site.override(manifest.lexicon.file, new Uint8Array([0, 1, 2]));
    const refused = loadArtefacts(BASE, { fetch: site.fetch, caches, built: manifest, ...noWait });
    await expect(refused).rejects.toThrow("does not match its SHA-256");
    await refused.catch(() => {});
    expect(store.has(at)).toBe(false);
  });

  test("a build that names its files badly is not used", async () => {
    const site = await fakeSite();
    const r = await loadArtefacts(BASE, { fetch: site.fetch, built: { lexicon: 1 } });
    expect(r.manifestFrom).toBe("network");
  });
});

describe("#146: the files load together", () => {
  test("all three are asked for before any has come", async () => {
    const site = await fakeSite();
    const asked: string[] = [];
    let release = (): void => {};
    const gate = new Promise<void>((r) => (release = r));
    const fetch = async (url: string): Promise<Response> => {
      if (url.includes("/artefacts/")) {
        asked.push(url);
        await gate;
      }
      return site.fetch(url);
    };
    const seen: number[] = [];
    const loading = loadArtefacts(BASE, { fetch }, (n) => seen.push(n));
    await Bun.sleep(20);
    const together = asked.length;
    release();
    await loading;
    expect(together).toBe(3);
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
  });
});
