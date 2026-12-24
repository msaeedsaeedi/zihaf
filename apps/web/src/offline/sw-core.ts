// SPDX-License-Identifier: GPL-2.0-only
// The service worker's logic (WP-WEB-07, FR-UI-03, §10 "Offline and
// caching"), apart from the worker's events so the tests can drive it.
// The build's pages and its content-hashed scripts, styles and fonts are
// cache-first (ADR-044): a new version is installed beside this one and
// offered (updates.ts). Any other address is network-first. The manifest and the data
// artefacts are the engine loader's (it checks each against its SHA-256 and
// keeps its own cache), so they pass through untouched.

/** Shell caches are named by build; the artefact cache is the loader's. */
export const SHELL_PREFIX = "zihaf-shell-";

export interface ShellBuild {
  /** Changes whenever any precached file does, HTML included. */
  readonly version: string;
  /** Root-relative paths: every page and every file under /assets/. */
  readonly precache: readonly string[];
}

export interface SwDeps {
  readonly caches: Pick<CacheStorage, "open" | "keys" | "delete">;
  readonly fetch: (request: Request) => Promise<Response>;
  /** The site's origin, e.g. https://zihaf.example. */
  readonly origin: string;
}

export const shellCache = (build: ShellBuild): string => `${SHELL_PREFIX}${build.version}`;

/**
 * A response fit to keep: one that followed a redirect is copied without
 * that mark, because browsers refuse a redirected response as the answer to
 * a navigation.
 */
const plain = (res: Response): Response =>
  res.redirected
    ? new Response(res.body, {
        status: res.status,
        statusText: res.statusText,
        headers: res.headers,
      })
    : res;

/**
 * Fills this build's cache. Pages bypass the HTTP cache; a hashed file is the
 * same wherever it comes from, and the page has often just loaded it. Any failure fails the
 * install, so a half-filled shell never takes over from a whole one.
 */
export async function install(deps: SwDeps, build: ShellBuild): Promise<void> {
  const responses = await Promise.all(
    build.precache.map(async (path) => {
      const cache = path.startsWith("/assets/") ? "default" : "reload";
      const res = await deps.fetch(new Request(new URL(path, deps.origin), { cache }));
      if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
      return [path, res] as const;
    }),
  );
  const cache = await deps.caches.open(shellCache(build));
  for (const [path, res] of responses) await cache.put(new URL(path, deps.origin).href, plain(res));
}

/** Drops earlier builds' shells; leaves every other cache (the artefacts) alone. */
export async function activate(deps: SwDeps, build: ShellBuild): Promise<void> {
  const current = shellCache(build);
  for (const name of await deps.caches.keys())
    if (name.startsWith(SHELL_PREFIX) && name !== current) await deps.caches.delete(name);
}

export type Route = "page" | "asset" | "pass";

/** Which strategy a request gets; "pass" leaves it to the browser. */
export function route(request: Pick<Request, "method" | "url" | "mode">, origin: string): Route {
  if (request.method !== "GET") return "pass";
  const url = new URL(request.url);
  if (url.origin !== origin) return "pass";
  // The manifest is never cached (§10) and artefacts are the loader's.
  if (url.pathname === "/version.json" || url.pathname.startsWith("/artefacts/")) return "pass";
  if (url.pathname === "/sw.js") return "pass";
  if (request.mode === "navigate") return "page";
  if (url.pathname.startsWith("/assets/")) return "asset";
  return "pass";
}

/** A page's cache key: its URL without query or fragment. */
const pageKey = (url: string): string => {
  const u = new URL(url);
  return `${u.origin}${u.pathname}`;
};

/** The response for a request, or undefined to let the browser handle it. */
export async function respond(
  request: Request,
  deps: SwDeps,
  build: ShellBuild,
): Promise<Response | undefined> {
  const kind = route(request, deps.origin);
  if (kind === "pass") return undefined;
  const cache = await deps.caches.open(shellCache(build));
  if (kind === "asset") {
    // Content-hashed: a cached copy is always right.
    const hit = await cache.match(request.url);
    if (hit) return hit;
    const res = await deps.fetch(request);
    if (res.ok) await cache.put(request.url, res.clone());
    return res;
  }
  // A page of this build: its saved copy goes with the saved scripts. The page
  // of a later version comes with that version's service worker.
  if (build.precache.includes(new URL(request.url).pathname)) {
    const saved = await cache.match(pageKey(request.url));
    if (saved) return saved;
  }
  try {
    const res = await deps.fetch(request);
    if (res.ok) await cache.put(pageKey(request.url), plain(res.clone()));
    return res;
  } catch {
    const copy =
      (await cache.match(pageKey(request.url))) ?? (await cache.match(`${deps.origin}/`));
    return (
      copy ??
      new Response("Offline, and this page was not saved for offline use.", {
        status: 503,
        headers: { "content-type": "text/plain; charset=utf-8" },
      })
    );
  }
}
