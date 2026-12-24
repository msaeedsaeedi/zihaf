// SPDX-License-Identifier: GPL-2.0-only
// WP-WEB-07, §10 "Offline and caching": the version checks. A new version is
// noticed from the manifest or from a new service worker, and only offered.
import { beforeEach, describe, expect, test } from "bun:test";
import {
  CHECK_EVERY_MS,
  manifestHashes,
  newerArtefacts,
  type OfflineDeps,
  type Registration,
  startOffline,
  updateReady,
} from "../src/offline/updates.ts";
import { fakeSite } from "./engine-fakes.ts";

const A = { catalogue: "a".repeat(64), lexicon: "b".repeat(64), g2p: "d".repeat(64) };
const B = { catalogue: "a".repeat(64), lexicon: "c".repeat(64), g2p: "d".repeat(64) };
const manifest = (h: typeof A) => ({
  catalogue: { file: "artefacts/c.json", sha256: h.catalogue, bytes: 1 },
  lexicon: { file: "artefacts/l.bin", sha256: h.lexicon, bytes: 1 },
  g2p: { file: "artefacts/g.bin", sha256: h.g2p, bytes: 1 },
});

function deps(over: Partial<OfflineDeps> = {}) {
  let tick: () => void = () => {};
  let interval = 0;
  const d: OfflineDeps = {
    controlled: () => true,
    fetchManifest: async () => manifest(A),
    inUse: () => A,
    every: (fn, ms) => {
      tick = fn;
      interval = ms;
    },
    ...over,
  };
  return { d, tick: () => tick(), interval: () => interval };
}

function fakeRegistration(waiting: boolean) {
  const found: (() => void)[] = [];
  const changed: (() => void)[] = [];
  let updates = 0;
  const installing = {
    state: "installing",
    addEventListener: (_t: "statechange", fn: () => void) => void changed.push(fn),
  };
  const r: Registration & { installing: typeof installing } = {
    waiting: waiting ? { postMessage: () => {} } : null,
    installing,
    addEventListener: (_t, fn) => void found.push(fn),
    update: async () => {
      updates++;
    },
  };
  return {
    r,
    found: () => found.forEach((f) => f()),
    installed: () => {
      installing.state = "installed";
      changed.forEach((f) => f());
    },
    updates: () => updates,
  };
}

const settle = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  updateReady.value = false;
});

describe("WP-WEB-07: the manifest check", () => {
  test("reads the built site's manifest, and rejects one that names artefacts badly", async () => {
    const site = await fakeSite();
    const built = manifestHashes(
      await (await site.fetch("https://zihaf.test/version.json")).json(),
    );
    expect(built?.catalogue).toMatch(/^[0-9a-f]{64}$/);
    for (const bad of [null, 3, {}, { catalogue: { sha256: "x" }, lexicon: { sha256: "y" } }])
      expect(manifestHashes(bad)).toBeNull();
  });

  test("WP-ENG-10: a new or changed unknown-word model is a new version; a bad one is no manifest", () => {
    const { g2p: _, ...old } = manifest(A);
    const before = manifestHashes(old);
    expect(before).toEqual({ ...A, g2p: null });
    if (!before) throw new Error("no hashes");
    expect(newerArtefacts(before, A)).toBe(true);
    expect(newerArtefacts(A, { ...A, g2p: "e".repeat(64) })).toBe(true);
    expect(newerArtefacts(A, { ...A })).toBe(false);
    for (const bad of [{ sha256: "y" }, {}, null, 3])
      expect(manifestHashes({ ...old, g2p: bad })).toBeNull();
  });

  test("the same artefacts: no notice; other artefacts: the notice, hourly too", async () => {
    let served = A;
    const { d, tick, interval } = deps({ fetchManifest: async () => manifest(served) });
    const o = startOffline(d);
    await o.check();
    expect(updateReady.value).toBe(false);
    expect(interval()).toBe(CHECK_EVERY_MS);
    served = B;
    tick();
    await settle();
    expect(updateReady.value).toBe(true);
  });

  test("offline, or with a bad manifest, the check says nothing", async () => {
    const { d } = deps({ fetchManifest: () => Promise.reject(new TypeError("Failed to fetch")) });
    await startOffline(d).check();
    expect(updateReady.value).toBe(false);
    const bad = deps({ fetchManifest: async () => ({ lexicon: 1 }) });
    await startOffline(bad.d).check();
    expect(updateReady.value).toBe(false);
  });

  test("before the engine is ready, the first manifest seen is the baseline", async () => {
    let served = A;
    const { d } = deps({ inUse: () => null, fetchManifest: async () => manifest(served) });
    const o = startOffline(d);
    await o.check();
    expect(updateReady.value).toBe(false);
    served = B;
    await o.check();
    expect(updateReady.value).toBe(true);
  });
});

describe("WP-WEB-07: the engine loaded older artefacts than the site serves", () => {
  test("a check once the engine is ready compares with what it loaded", async () => {
    // The page saw the new manifest first; the engine then loaded the old
    // artefacts by its kept manifest (its own fetch failed).
    let inUse: typeof A | null = null;
    const { d } = deps({ inUse: () => inUse, fetchManifest: async () => manifest(B) });
    const o = startOffline(d);
    await o.check();
    expect(updateReady.value).toBe(false);
    inUse = A;
    await o.check();
    expect(updateReady.value).toBe(true);
  });
});

describe("WP-WEB-07: another tab applied the update", () => {
  test("a new controller this page did not ask for is a notice, not a reload", async () => {
    let change: () => void = () => {};
    const { d } = deps({ onControllerChange: (fn) => (change = fn) });
    startOffline(d);
    await settle();
    expect(updateReady.value).toBe(false);
    change();
    expect(updateReady.value).toBe(true);
  });

  test("the first controller (the first install claiming the page) is not an update", async () => {
    let change: () => void = () => {};
    let controlled = false;
    const { d } = deps({ controlled: () => controlled, onControllerChange: (fn) => (change = fn) });
    startOffline(d);
    controlled = true;
    change();
    expect(updateReady.value).toBe(false);
  });
});

describe("WP-WEB-07: a new service worker", () => {
  test("one waiting while another controls the page is an update", async () => {
    const reg = fakeRegistration(true);
    const o = startOffline(deps({ register: async () => reg.r }).d);
    await settle();
    expect(updateReady.value).toBe(true);
    expect(o.registration()).toBe(reg.r);
  });

  test("the first install is not an update", async () => {
    const reg = fakeRegistration(true);
    startOffline(deps({ register: async () => reg.r, controlled: () => false }).d);
    await settle();
    reg.found();
    reg.installed();
    expect(updateReady.value).toBe(false);
  });

  test("the first install is not an update, even heard of after it claims the page", async () => {
    const reg = fakeRegistration(false);
    let controlled = false;
    startOffline(deps({ register: async () => reg.r, controlled: () => controlled }).d);
    await settle();
    reg.found();
    // A slow page: the claim comes first, then the event of the install.
    controlled = true;
    reg.installed();
    expect(updateReady.value).toBe(false);
  });

  test("one found later becomes an update once installed, and the check asks for it", async () => {
    const reg = fakeRegistration(false);
    const o = startOffline(deps({ register: async () => reg.r }).d);
    await settle();
    reg.found();
    expect(updateReady.value).toBe(false);
    reg.installed();
    expect(updateReady.value).toBe(true);
    await o.check();
    expect(reg.updates()).toBeGreaterThan(0);
  });

  test("a failed registration leaves the site working", async () => {
    const o = startOffline(deps({ register: () => Promise.reject(new Error("blocked")) }).d);
    await settle();
    expect(o.registration()).toBeNull();
    expect(updateReady.value).toBe(false);
  });
});
