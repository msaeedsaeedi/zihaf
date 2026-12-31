// SPDX-License-Identifier: GPL-2.0-only
// WP-WEB-07, §10 "Offline and caching": the version checks. A new version is
// noticed from the manifest or from a new service worker, and only offered.
import { beforeEach, describe, expect, test } from "bun:test";
import {
  CHECK_EVERY_MS,
  checkAfterData,
  dataFirst,
  manifestHashes,
  newerArtefacts,
  type OfflineDeps,
  type Registration,
  startOffline,
  takeUpdate,
  updateReady,
} from "../src/offline/updates.ts";
import type { Status } from "../src/engine/client.ts";
import { createStore } from "../src/store.ts";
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
    first: (check) => check(),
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
    // The page's first check leaves the service worker to the browser.
    expect(reg.updates()).toBe(0);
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

describe("#145: applying the update, with the saved page served first", () => {
  /** A browser's registration: `installing` becomes `waiting`, which takes over when told to. */
  function browser(start: "none" | "installing" | "waiting") {
    const log: string[] = [];
    let onChange = (): void => {};
    const listeners = new Set<() => void>();
    const worker = (state: string) => ({
      state,
      addEventListener: (_t: "statechange", fn: () => void) => void listeners.add(fn),
      postMessage: (m: unknown) => {
        log.push(JSON.stringify(m));
        onChange();
      },
    });
    const next = worker(start === "waiting" ? "installed" : "installing");
    const reg = {
      waiting: start === "waiting" ? next : null,
      installing: start === "installing" ? next : null,
      addEventListener: () => {},
      update: async () => void log.push("update"),
    } as { -readonly [K in keyof Registration]: Registration[K] };
    const finish = (state: "installed" | "redundant"): void => {
      next.state = state;
      reg.installing = null;
      if (state === "installed") reg.waiting = next;
      for (const fn of listeners) fn();
    };
    return {
      log,
      reg,
      next,
      finish,
      env: {
        onceControlled: (fn: () => void) => void (onChange = fn),
        reload: () => void log.push("reload"),
      },
    };
  }
  const SKIP = '{"type":"skipWaiting"}';

  test("a waiting version takes over, then the page reloads, once", async () => {
    const b = browser("waiting");
    await takeUpdate(b.reg, b.env);
    expect(b.log).toEqual([SKIP, "reload"]);
  });

  test("one still installing is waited for: a reload now would bring the old page back", async () => {
    const b = browser("installing");
    const done = takeUpdate(b.reg, b.env);
    await settle();
    expect(b.log).toEqual([]);
    b.finish("installed");
    await done;
    expect(b.log).toEqual([SKIP, "reload"]);
  });

  test("one not found yet is looked for first", async () => {
    const b = browser("none");
    b.reg.update = async () => {
      b.log.push("update");
      b.reg.installing = b.next;
    };
    const done = takeUpdate(b.reg, b.env);
    await settle();
    b.finish("installed");
    await done;
    expect(b.log).toEqual(["update", SKIP, "reload"]);
  });

  test("no newer worker, a failed install, no network, no service worker: a plain reload", async () => {
    const none = browser("none");
    await takeUpdate(none.reg, none.env);
    expect(none.log).toEqual(["update", "reload"]);
    const failed = browser("installing");
    const done = takeUpdate(failed.reg, failed.env);
    failed.finish("redundant");
    await done;
    expect(failed.log).toEqual(["reload"]);
    const offline = browser("none");
    offline.reg.update = () => Promise.reject(new TypeError("Failed to fetch"));
    await takeUpdate(offline.reg, offline.env);
    expect(offline.log).toEqual(["reload"]);
    const without = browser("none");
    await takeUpdate(null, without.env);
    expect(without.log).toEqual(["reload"]);
  });
});

describe("#146: on a first visit the engine's data goes ahead of the offline copy", () => {
  function page(state: Status["state"], loaded = false) {
    const status = createStore<Status>({ state } as Status);
    let load = (): void => {};
    let late = (): void => {};
    let limit = 0;
    let open = false;
    void dataFirst(status, {
      loaded,
      onLoad: (fn) => (load = fn),
      after: (fn, ms) => {
        late = fn;
        limit = ms;
      },
    }).then(() => (open = true));
    return { status, load: () => load(), late: () => late(), limit: () => limit, open: () => open };
  }

  test("it waits while the engine loads, and no longer", async () => {
    const p = page("loading");
    p.load();
    await settle();
    expect(p.open()).toBe(false);
    p.status.value = { state: "loading", loaded: 1, total: 2 };
    await settle();
    expect(p.open()).toBe(false);
    p.status.value = { state: "ready" } as Status;
    await settle();
    expect(p.open()).toBe(true);
  });

  test("an engine that failed does not hold it back", async () => {
    const p = page("loading");
    p.status.value = { state: "failed", message: "x" };
    await settle();
    expect(p.open()).toBe(true);
  });

  test("an engine that never answers holds it back for half a minute at most", async () => {
    const p = page("loading");
    p.load();
    await settle();
    expect(p.open()).toBe(false);
    expect(p.limit()).toBe(30_000);
    p.late();
    await settle();
    expect(p.open()).toBe(true);
  });

  test("a page without the engine waits only for its own files", async () => {
    const p = page("idle");
    await settle();
    expect(p.open()).toBe(false);
    p.load();
    await settle();
    expect(p.open()).toBe(true);
    const late = page("idle", true);
    await settle();
    expect(late.open()).toBe(true);
    const done = page("ready");
    await settle();
    expect(done.open()).toBe(true);
  });
});

describe("#145: one look at the manifest for a page load", () => {
  async function checks(...states: Status["state"][]) {
    const status = createStore<Status>({ state: "loading", loaded: 0, total: 0 });
    let free = (): void => {};
    let n = 0;
    checkAfterData(status, new Promise((r) => (free = r)), () => {
      n++;
    });
    await settle();
    expect(n).toBe(0);
    return {
      n: () => n,
      free: async () => {
        free();
        await settle();
      },
      go: async () => {
        for (const state of states) status.value = { state } as Status;
        await settle();
      },
    };
  }

  test("the engine is ready: once, not once before and once after", async () => {
    const c = await checks("ready");
    await c.go();
    await c.free();
    expect(c.n()).toBe(1);
  });

  test("the engine failed, or the page has none: once", async () => {
    const c = await checks("failed");
    await c.go();
    await c.free();
    expect(c.n()).toBe(1);
  });

  test("an engine that is ready only after the wait ended is looked at again", async () => {
    const c = await checks("ready");
    await c.free();
    expect(c.n()).toBe(1);
    await c.go();
    expect(c.n()).toBe(2);
  });
});
