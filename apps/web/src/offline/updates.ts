// SPDX-License-Identifier: GPL-2.0-only
// Offline use and version checks on the page (WP-WEB-07, FR-UI-03, §10
// "Offline and caching"). The page registers the service worker and checks
// the manifest on load and hourly. A new version is never swapped in under
// the user: a quiet notice offers a reload, and the reload applies it. A
// poet's screen does not change while they write.
import type { ArtefactHashes } from "../engine/protocol.ts";
import type { Status } from "../engine/client.ts";
import { createStore, type Store } from "../store.ts";

/** A new version is ready; the notice offers a reload. */
export const updateReady = createStore(false);

export const CHECK_EVERY_MS = 60 * 60 * 1000;

/** The SHA-256 of each artefact a manifest names, or null if it names them badly. */
export function manifestHashes(manifest: unknown): ArtefactHashes | null {
  if (typeof manifest !== "object" || manifest === null) return null;
  const m = manifest as Record<string, { sha256?: unknown } | null | undefined>;
  const catalogue = m.catalogue?.sha256;
  const lexicon = m.lexicon?.sha256;
  const g2p = m.g2p === undefined ? null : m.g2p?.sha256;
  const sha = /^[0-9a-f]{64}$/;
  return typeof catalogue === "string" &&
    typeof lexicon === "string" &&
    sha.test(catalogue) &&
    sha.test(lexicon) &&
    (g2p === null || (typeof g2p === "string" && sha.test(g2p)))
    ? { catalogue, lexicon, g2p }
    : null;
}

/** Whether the site now serves other artefacts than the ones in use. */
export const newerArtefacts = (inUse: ArtefactHashes, served: ArtefactHashes): boolean =>
  inUse.catalogue !== served.catalogue ||
  inUse.lexicon !== served.lexicon ||
  inUse.g2p !== served.g2p;

/** What the update check needs of a service worker registration. */
export interface Registration {
  readonly waiting: { postMessage(message: unknown): void } | null;
  readonly installing: {
    readonly state: string;
    addEventListener(type: "statechange", fn: () => void): void;
  } | null;
  addEventListener(type: "updatefound", fn: () => void): void;
  update(): Promise<unknown>;
}

export interface OfflineDeps {
  /** Absent where service workers are (private windows, old browsers, dev). */
  readonly register?: (() => Promise<Registration>) | undefined;
  /** Whether a service worker already controls this page (so a new one is an update). */
  readonly controlled: () => boolean;
  readonly fetchManifest: () => Promise<unknown>;
  /** The hashes the engine was loaded from, once it is ready. */
  readonly inUse: () => ArtefactHashes | null;
  /** When the page first looks at the manifest. */
  readonly first: (check: () => void) => void;
  readonly every: (fn: () => void, ms: number) => void;
  /** Called when another service worker takes control of the page. */
  readonly onControllerChange?: ((fn: () => void) => void) | undefined;
}

export interface Offline {
  /** Runs one manifest check now; the timer runs it hourly. */
  check(): Promise<void>;
  /** The waiting service worker, if a new one is installed. */
  readonly registration: () => Registration | null;
}

export function startOffline(deps: OfflineDeps): Offline {
  let reg: Registration | null = null;
  /** The manifest first seen, for a page whose engine has not loaded. */
  let seen: ArtefactHashes | null = null;

  const watch = (r: Registration): void => {
    // A worker installed while another controls the page is an update.
    if (r.waiting && deps.controlled()) updateReady.value = true;
    r.addEventListener("updatefound", () => {
      const w = r.installing;
      // Asked now, not once installed: the first install claims the page, and
      // on a slow page that can come before the event.
      const update = deps.controlled();
      w?.addEventListener("statechange", () => {
        if (w.state === "installed" && update) updateReady.value = true;
      });
    });
  };

  async function check(): Promise<void> {
    await reg?.update().catch(() => undefined);
    await look();
  }
  async function look(): Promise<void> {
    let served: ArtefactHashes | null;
    try {
      served = manifestHashes(await deps.fetchManifest());
    } catch {
      return; // Offline: nothing to compare with, and nothing to say.
    }
    if (served === null) return;
    const base = deps.inUse() ?? seen ?? served;
    seen ??= served;
    if (newerArtefacts(base, served)) updateReady.value = true;
  }

  // Another tab applied an update: this page still runs the old version, and
  // its old shell is gone, so it gets the notice (the first install's claim
  // of an uncontrolled page is not an update).
  const wasControlled = deps.controlled();
  deps.onControllerChange?.(() => {
    if (wasControlled) updateReady.value = true;
  });
  if (deps.register)
    deps.register().then(
      (r) => {
        reg = r;
        watch(r);
      },
      () => undefined, // Without a service worker the site still works online.
    );
  // The browser has just looked for a new service worker itself, with the page.
  deps.first(() => void look());
  deps.every(() => void check(), CHECK_EVERY_MS);
  return { check, registration: () => reg };
}

/** The longest the offline copy waits for the engine's data. */
const DATA_FIRST_MS = 30_000;

export interface PageDeps {
  /** The page and its files have loaded already. */
  readonly loaded: boolean;
  readonly onLoad: (fn: () => void) => void;
  readonly after: (fn: () => void, ms: number) => void;
}

/**
 * Settles once the engine has its data, or has failed to get it, or, on a page
 * that does not start it, once the page has loaded. The offline copy of the
 * whole site is fetched after that: on a first visit the two would share the
 * connection, and the first result would wait for pages nobody asked for. An
 * engine whose script never came says nothing at all, so the wait has an end.
 */
export function dataFirst(engine: Store<Status>, page: PageDeps): Promise<void> {
  return new Promise((done) => {
    const look = (loaded: boolean): boolean => {
      const { state } = engine.value;
      const free = state === "ready" || state === "failed" || (state === "idle" && loaded);
      if (free) done();
      return free;
    };
    if (look(page.loaded)) return;
    const stop = engine.subscribe(() => {
      if (look(false)) stop();
    });
    page.onLoad(() => look(true));
    page.after(done, DATA_FIRST_MS);
  });
}

/**
 * The page's first look at the manifest: once the engine has its data, when it
 * is known which artefacts are in use, or once `free` settles without that.
 */
export function checkAfterData(
  engine: Store<Status>,
  free: Promise<void>,
  check: () => void,
): void {
  engine.subscribe((s) => {
    if (s.state === "ready") check();
  });
  void free.then(() => {
    if (engine.value.state !== "ready") check();
  });
}

/** What applying an update needs of the browser. */
export interface UpdateDeps {
  /** Calls `fn` once, when another service worker takes control of the page. */
  readonly onceControlled: (fn: () => void) => void;
  readonly reload: () => void;
}

/**
 * Reloads into the new version. The saved pages are served first (ADR-044), so
 * a reload while the new version still installs would bring the old one back:
 * it is looked for and waited for, takes over, and only then the page reloads.
 * If none is found, as when the edge still answers with the old one (#166), it
 * is a plain reload, and the notice comes back at a later check.
 */
export async function takeUpdate(reg: Registration | null, deps: UpdateDeps): Promise<void> {
  if (reg && !reg.waiting && !reg.installing) await reg.update().catch(() => undefined);
  const next = reg?.installing;
  if (next)
    await new Promise<void>((done) => {
      const look = (): void => {
        if (next.state !== "installing") done();
      };
      next.addEventListener("statechange", look);
      look();
    });
  const waiting = reg?.waiting;
  if (!waiting) return deps.reload();
  await new Promise<void>((done) => {
    deps.onceControlled(done);
    waiting.postMessage({ type: "skipWaiting" });
  });
  deps.reload();
}
