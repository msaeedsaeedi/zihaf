// SPDX-License-Identifier: GPL-2.0-only
// WP-WEB-07: what the build puts in the service worker's shell, and when a
// new worker is installed.
import { describe, expect, test } from "bun:test";
import { pagePath, shellBuild } from "../integrations/service-worker.ts";

const file = (path: string, text = path) => ({ path, bytes: new TextEncoder().encode(text) });
const SITE = [
  file("index.html"),
  file("404.html"),
  file("metres/index.html"),
  file("assets/index.abc.js"),
  file("assets/Noto.def.woff2"),
  file("version.json"),
  file("artefacts/lexicon.0.bin"),
  file("sw.js"),
  file("_headers"),
];

describe("WP-WEB-07 FR-UI-03: the shell", () => {
  test("the writing page and every hashed file; not the metre pages, the data, the worker or the 404 page", () => {
    // 155 metre pages were fetched for every visitor, and again after every
    // deploy; one is saved when it is opened.
    // The 404 page is served for missing paths, not at a path of its own
    // (the host may redirect /404.html); offline, a missing page gets the home page.
    expect(shellBuild(SITE).precache).toEqual([
      "/assets/Noto.def.woff2",
      "/assets/index.abc.js",
      "/",
    ]);
    expect([pagePath("index.html"), pagePath("a/b/index.html"), pagePath("404.html")]).toEqual([
      "/",
      "/a/b/",
      "/404.html",
    ]);
  });

  test("any change to a shell file, HTML included, is a new version; data is not", () => {
    const v = shellBuild(SITE).version;
    expect(v).toMatch(/^[0-9a-f]{16}$/);
    expect(shellBuild([...SITE].reverse()).version).toBe(v);
    const page = SITE.map((f) => (f.path === "index.html" ? file("index.html", "changed") : f));
    expect(shellBuild(page).version).not.toBe(v);
    const data = SITE.map((f) => (f.path === "version.json" ? file("version.json", "new") : f));
    expect(shellBuild(data).version).toBe(v);
  });
});
