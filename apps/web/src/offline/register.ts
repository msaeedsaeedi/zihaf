// SPDX-License-Identifier: GPL-2.0-only
// Starts offline use and the version checks on every page (WP-WEB-07). Only
// the built site registers the service worker: in development it would
// cache files that change on every save. Nothing happens on import: the pages
// are also rendered at build time, where there is no browser.
import { engine } from "../engine/index.ts";
import {
  checkAfterData,
  dataFirst,
  type Offline,
  type Registration,
  startOffline,
  takeUpdate,
} from "./updates.ts";

let offline: Offline | null = null;

/** Called once, by the script of each page. */
export function startOfflineUse(): void {
  const free = dataFirst(engine.status, {
    loaded: document.readyState === "complete",
    onLoad: (fn) => addEventListener("load", fn, { once: true }),
    after: (fn, ms) => void setTimeout(fn, ms),
  });
  offline = startOffline({
    register:
      import.meta.env.PROD && "serviceWorker" in navigator
        ? async () => {
            // One that is installed already has the site's files.
            if (navigator.serviceWorker.controller === null) await free;
            return (await navigator.serviceWorker.register("/sw.js")) as Registration;
          }
        : undefined,
    controlled: () => navigator.serviceWorker?.controller != null,
    fetchManifest: async () => {
      const res = await fetch("/version.json", { cache: "no-store" });
      if (!res.ok) throw new Error(`version.json: HTTP ${res.status}`);
      return (await res.json()) as unknown;
    },
    inUse: () => {
      const s = engine.status.value;
      return s.state === "ready" ? s.artefacts : null;
    },
    first: (check) => checkAfterData(engine.status, free, check),
    every: (fn, ms) => void setInterval(fn, ms),
    onControllerChange: (fn) => navigator.serviceWorker?.addEventListener("controllerchange", fn),
  });
}

/** Applies the update the notice offers. */
export function applyUpdate(): void {
  const sw = navigator.serviceWorker as ServiceWorkerContainer | undefined;
  void takeUpdate(offline?.registration() ?? null, {
    onceControlled: (fn) => sw?.addEventListener("controllerchange", fn, { once: true }),
    reload: () => location.reload(),
  });
}
