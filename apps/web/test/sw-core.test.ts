// SPDX-License-Identifier: GPL-2.0-only
// FR-UI-03, §10 "Offline and caching": the service worker's strategies,
// driven with a fake network and Cache Storage. QR-08: after one visit the
// pages and the shell work with the network gone.
import { describe, expect, test } from "bun:test";
import {
  activate,
  install,
  respond,
  route,
  SHELL_PREFIX,
  type ShellBuild,
  shellCache,
  type SwDeps,
} from "../src/offline/sw-core.ts";

const ORIGIN = "https://zihaf.test";
const BUILD: ShellBuild = { version: "b1", precache: ["/", "/404.html", "/assets/a.js"] };

/** A request as the browser makes it: a navigation or a subresource. */
const req = (path: string, mode: RequestMode | "navigate" = "cors", method = "GET"): Request =>
  ({ url: `${ORIGIN}${path}`, method, mode }) as unknown as Request;

function fakeCaches() {
  const stores = new Map<string, Map<string, string>>();
  const open = async (name: string) => {
    const s = stores.get(name) ?? new Map<string, string>();
    stores.set(name, s);
    return {
      match: async (url: string) => (s.has(url) ? new Response(s.get(url)) : undefined),
      put: async (url: string, res: Response) => {
        s.set(url, await res.text());
      },
    } as unknown as Cache;
  };
  const caches = {
    open,
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
  };
  return { caches, stores };
}

/** A site whose pages say which version served them; `online` can be switched off. */
function fakeNetwork(pages: Record<string, string>) {
  const net = { online: true, fetched: [] as string[] };
  const fetch = async (r: Request): Promise<Response> => {
    if (!net.online) throw new TypeError("Failed to fetch");
    const path = new URL(r.url).pathname;
    net.fetched.push(path);
    const body = pages[path];
    return body === undefined ? new Response("missing", { status: 404 }) : new Response(body);
  };
  return { net, fetch };
}

function setup(
  pages: Record<string, string> = { "/": "home v1", "/404.html": "404", "/assets/a.js": "js" },
) {
  const { caches, stores } = fakeCaches();
  const { net, fetch } = fakeNetwork(pages);
  const deps: SwDeps = { caches, fetch, origin: ORIGIN };
  return { deps, stores, net };
}

describe("WP-WEB-07: routes", () => {
  test("pages and the hashed shell are the service worker's; the rest passes", () => {
    expect(route(req("/", "navigate"), ORIGIN)).toBe("page");
    expect(route(req("/metres/hazaj?x=1", "navigate"), ORIGIN)).toBe("page");
    expect(route(req("/assets/index.abc123.js"), ORIGIN)).toBe("asset");
    // The manifest is never cached (§10); the artefacts are the loader's.
    expect(route(req("/version.json"), ORIGIN)).toBe("pass");
    expect(route(req("/artefacts/lexicon.0.bin"), ORIGIN)).toBe("pass");
    expect(route(req("/sw.js"), ORIGIN)).toBe("pass");
    expect(route(req("/assets/a.js", "cors", "POST"), ORIGIN)).toBe("pass");
    expect(
      route({ url: "https://elsewhere.test/assets/a.js", method: "GET", mode: "cors" }, ORIGIN),
    ).toBe("pass");
    expect(route(req("/favicon.svg"), ORIGIN)).toBe("pass");
  });
});

describe("FR-UI-03: install and activate", () => {
  test("install fills this build's shell: pages past the HTTP cache, hashed files from it", async () => {
    const { deps, stores } = setup();
    const modes = new Map<string, RequestCache>();
    const fetch = deps.fetch;
    await install(
      { ...deps, fetch: (r) => (modes.set(new URL(r.url).pathname, r.cache), fetch(r)) },
      BUILD,
    );
    expect([...(stores.get(shellCache(BUILD))?.keys() ?? [])].sort()).toEqual(
      BUILD.precache.map((p) => `${ORIGIN}${p}`).sort(),
    );
    // The page has just loaded the scripts and fonts: they are not downloaded twice.
    expect(Object.fromEntries(modes)).toEqual({
      "/": "reload",
      "/404.html": "reload",
      "/assets/a.js": "default",
    });
  });

  test("a redirected response is stored as a plain one, usable for a navigation", async () => {
    const { deps, stores } = setup();
    const fetch = async (r: Request): Promise<Response> => {
      const res = await deps.fetch(r);
      Object.defineProperty(res, "redirected", { value: true });
      return res;
    };
    const seen: Response[] = [];
    const caches: SwDeps["caches"] = {
      keys: () => deps.caches.keys(),
      delete: (name) => deps.caches.delete(name),
      open: async (name) => {
        const c = await deps.caches.open(name);
        return {
          match: (k: string) => c.match(k),
          put: async (k: string, res: Response) => {
            seen.push(res);
            await c.put(k, res);
          },
        } as unknown as Cache;
      },
    };
    await install({ ...deps, fetch, caches }, BUILD);
    await respond(req("/", "navigate"), { ...deps, fetch, caches }, BUILD);
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((r) => !r.redirected)).toBe(true);
    expect(stores.get(shellCache(BUILD))?.size).toBe(BUILD.precache.length);
  });

  test("a file that fails to download fails the install", async () => {
    const { deps } = setup({ "/": "home", "/404.html": "404" });
    await expect(install(deps, BUILD)).rejects.toThrow("/assets/a.js: HTTP 404");
  });

  test("activate drops earlier shells and keeps the artefact cache", async () => {
    const { deps, stores } = setup();
    for (const name of [`${SHELL_PREFIX}old`, shellCache(BUILD), "zihaf-artefacts"])
      await deps.caches.open(name);
    await activate(deps, BUILD);
    expect([...stores.keys()].sort()).toEqual([shellCache(BUILD), "zihaf-artefacts"].sort());
  });
});

describe("FR-UI-03 QR-08: offline after one visit", () => {
  test("#145: a saved page is served without the network, online or offline", async () => {
    const pages = { "/": "home v1", "/404.html": "404", "/assets/a.js": "js" };
    const { deps, net } = setup(pages);
    await install(deps, BUILD);
    // A deploy: the saved version stays until the update is applied.
    pages["/"] = "home v2";
    net.fetched.length = 0;
    const online = await respond(req("/?mode=live", "navigate"), deps, BUILD);
    expect(await online?.text()).toBe("home v1");
    expect(net.fetched).toEqual([]);
    net.online = false;
    expect(await (await respond(req("/", "navigate"), deps, BUILD))?.text()).toBe("home v1");
  });

  test("#145: a saved page that is gone from the store comes from the network", async () => {
    const { deps, net } = setup();
    expect(await (await respond(req("/", "navigate"), deps, BUILD))?.text()).toBe("home v1");
    expect(net.fetched).toEqual(["/"]);
  });

  test("an address that is not a page of the build is asked for each time", async () => {
    const pages: Record<string, string> = { "/": "home", "/404.html": "404", "/assets/a.js": "js" };
    const { deps, net } = setup(pages);
    await install(deps, BUILD);
    pages["/other"] = "one";
    expect(await (await respond(req("/other", "navigate"), deps, BUILD))?.text()).toBe("one");
    pages["/other"] = "two";
    expect(await (await respond(req("/other", "navigate"), deps, BUILD))?.text()).toBe("two");
    net.online = false;
    expect(await (await respond(req("/other", "navigate"), deps, BUILD))?.text()).toBe("two");
  });

  test("offline, a page never saved falls back to the home page, or says it is offline", async () => {
    const { deps, net } = setup();
    await install(deps, BUILD);
    net.online = false;
    expect(await (await respond(req("/metres", "navigate"), deps, BUILD))?.text()).toBe("home v1");
    const empty = setup();
    empty.net.online = false;
    const r = await respond(req("/", "navigate"), empty.deps, BUILD);
    expect(r?.status).toBe(503);
  });

  test("an error page from the server is shown and not saved over the copy", async () => {
    const { deps, net, stores } = setup();
    await install(deps, BUILD);
    const r = await respond(req("/nowhere", "navigate"), deps, BUILD);
    expect(r?.status).toBe(404);
    expect(stores.get(shellCache(BUILD))?.has(`${ORIGIN}/nowhere`)).toBe(false);
    net.online = false;
    expect(await (await respond(req("/", "navigate"), deps, BUILD))?.text()).toBe("home v1");
  });

  test("hashed assets are served from the shell without the network", async () => {
    const { deps, net } = setup();
    await install(deps, BUILD);
    net.fetched.length = 0;
    expect(await (await respond(req("/assets/a.js"), deps, BUILD))?.text()).toBe("js");
    expect(net.fetched).toEqual([]);
    // One not in the shell is fetched once and kept.
    const pages = setup({ "/assets/b.js": "b" });
    expect(await (await respond(req("/assets/b.js"), pages.deps, BUILD))?.text()).toBe("b");
    pages.net.online = false;
    expect(await (await respond(req("/assets/b.js"), pages.deps, BUILD))?.text()).toBe("b");
  });

  test("the manifest and artefacts are left to the browser and the loader", async () => {
    const { deps } = setup();
    expect(await respond(req("/version.json"), deps, BUILD)).toBeUndefined();
    expect(await respond(req("/artefacts/x.bin"), deps, BUILD)).toBeUndefined();
  });
});
