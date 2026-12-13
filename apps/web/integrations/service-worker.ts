// SPDX-License-Identifier: GPL-2.0-only
// Builds the service worker (WP-WEB-07) after the site: it lists every page
// and every content-hashed file under /_astro/ for the precache, names the
// build by a hash of those files, and bundles src/offline/sw.ts with Vite,
// the build tool the site already uses, to /sw.js.
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";
import { build } from "vite";
import type { ShellBuild } from "../src/offline/sw-core.ts";

const ENTRY = fileURLToPath(new URL("../src/offline/sw.ts", import.meta.url));

/** A built file: its path relative to the site root, with / separators. */
export interface BuiltFile {
  readonly path: string;
  readonly bytes: Uint8Array;
}

/** The URL path a page is served at: index.html is its folder. */
export function pagePath(file: string): string {
  if (file === "index.html") return "/";
  if (file.endsWith("/index.html")) return `/${file.slice(0, -"index.html".length)}`;
  return `/${file}`;
}

/**
 * The precache and version for a build. Pages are cached as they are
 * served; the manifest, the artefacts and the service worker are not part
 * of the shell (§10). The version hashes every precached file's path and
 * content, so any change, HTML included, installs a new worker.
 */
export function shellBuild(files: readonly BuiltFile[]): ShellBuild {
  // The 404 page is served for missing paths, not at a path of its own (the
  // host may redirect /404.html); offline, a missing page gets the home page.
  const shell = files
    .filter(
      (f) => (f.path.endsWith(".html") && f.path !== "404.html") || f.path.startsWith("_astro/"),
    )
    .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  const hash = createHash("sha256");
  for (const f of shell) hash.update(f.path).update("\0").update(f.bytes).update("\0");
  return {
    version: hash.digest("hex").slice(0, 16),
    precache: shell.map((f) => (f.path.endsWith(".html") ? pagePath(f.path) : `/${f.path}`)),
  };
}

async function builtFiles(dir: string, root: string = dir): Promise<BuiltFile[]> {
  const out: BuiltFile[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await builtFiles(full, root)));
    else out.push({ path: relative(root, full).split(sep).join("/"), bytes: await readFile(full) });
  }
  return out;
}

export function serviceWorker(): AstroIntegration {
  return {
    name: "zihaf:service-worker",
    hooks: {
      "astro:build:done": async ({ dir, logger }) => {
        const out = fileURLToPath(dir);
        const shell = shellBuild(await builtFiles(out));
        await build({
          configFile: false,
          logLevel: "warn",
          publicDir: false,
          define: {
            __ZIHAF_SHELL__: JSON.stringify(shell),
            "process.env.NODE_ENV": JSON.stringify("production"),
          },
          build: {
            outDir: out,
            emptyOutDir: false,
            copyPublicDir: false,
            minify: true,
            lib: {
              entry: ENTRY,
              formats: ["iife"],
              name: "zihafServiceWorker",
              fileName: () => "sw.js",
            },
          },
        });
        logger.info(`sw.js: ${shell.precache.length} files, shell ${shell.version}`);
      },
    },
  };
}
