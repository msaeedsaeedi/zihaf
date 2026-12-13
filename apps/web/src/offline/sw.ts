// SPDX-License-Identifier: GPL-2.0-only
// The service worker (WP-WEB-07): wires the worker's events to sw-core.ts.
// Built to /sw.js by integrations/service-worker.ts, which defines
// __ZIHAF_SHELL__ as this build's version and precache list.
import { activate, install, respond, route, type ShellBuild, type SwDeps } from "./sw-core.ts";

declare const __ZIHAF_SHELL__: ShellBuild;

// The page's TypeScript program has the DOM library, not the worker one;
// these are the parts of the service worker scope this file uses.
interface ExtendableEvent extends Event {
  waitUntil(p: Promise<unknown>): void;
}
interface FetchEvent extends ExtendableEvent {
  readonly request: Request;
  respondWith(r: Promise<Response>): void;
}
interface Scope {
  readonly location: Location;
  readonly clients: { claim(): Promise<void> };
  skipWaiting(): Promise<void>;
  addEventListener(type: "install" | "activate", fn: (e: ExtendableEvent) => void): void;
  addEventListener(type: "fetch", fn: (e: FetchEvent) => void): void;
  addEventListener(type: "message", fn: (e: MessageEvent) => void): void;
}
const scope = self as unknown as Scope;

const build = __ZIHAF_SHELL__;
const deps: SwDeps = { caches, fetch: (r) => fetch(r), origin: scope.location.origin };

// No skipWaiting on install: a new version waits until the page asks,
// when the user chooses to reload (updates.ts).
scope.addEventListener("install", (e) => e.waitUntil(install(deps, build)));
scope.addEventListener("activate", (e) =>
  e.waitUntil(activate(deps, build).then(() => scope.clients.claim())),
);
scope.addEventListener("fetch", (e) => {
  if (route(e.request, deps.origin) === "pass") return;
  e.respondWith(respond(e.request, deps, build).then((r) => r ?? fetch(e.request)));
});
scope.addEventListener("message", (e) => {
  if ((e.data as { type?: unknown } | null)?.type === "skipWaiting") void scope.skipWaiting();
});
