// SPDX-License-Identifier: GPL-2.0-only
// Serves and ships the data artefacts with the site (WP-WEB-01, §7
// "Versioning"). The dev server gives /version.json and /artefacts/* from
// packages/data/dist; after a build they are copied into the output and the
// result is checked (check-site.ts). Build the data first:
// Turborepo does, since the site's build depends on the data package's.
import { createHash } from "node:crypto";
import { copyFile, mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { DIST, readManifest } from "@zihaf/data/version";
import type { Plugin } from "vite";
import { overBudget, siteSizes } from "../perf/sizes.ts";
import { checkSite, type SiteFile } from "./check-site.ts";

/**
 * The site's manifest: the data manifest with paths under /artefacts/, and
 * the commit it was built from when CI builds it (GITHUB_SHA), so the deploy
 * can check the live site is that commit (#106). Site and script deploy as
 * one Worker version, so the manifest names the script too.
 */
export async function siteManifest(
  dist: string = DIST,
  // null for none; a default applies to an explicit undefined too.
  commit: string | null = process.env.GITHUB_SHA ?? null,
): Promise<string> {
  const text = await readFile(join(dist, "version.json"), "utf8");
  const manifest = JSON.parse(text) as Record<string, { file: string }>;
  for (const entry of Object.values(manifest)) entry.file = `artefacts/${entry.file}`;
  const named =
    commit !== null && /^[0-9a-f]{40}$/.test(commit) ? { ...manifest, commit } : manifest;
  return `${JSON.stringify(named, null, 2)}\n`;
}

/**
 * The files with content-hashed names: the same name is always the same
 * content. `_astro/` is where the site kept them before ADR-043: the first
 * deploy after the move keeps the live version's files through its changeover.
 */
export const HASHED_FILE = /^(?:assets|_astro|artefacts)\/(?!\.+$)[\w.-]+$/;

/** The other files the site serves: pages, the manifest, the service worker. */
export const PAGE_FILE =
  /^(?!(?:assets|_astro|artefacts)\/|files\.json$)(?:[\w-]+\/)*[\w-]+(?:\.[\w-]+)+$/;

/**
 * Every file the build serves with its SHA-256, for /files.json: the next
 * deploy keeps the hashed ones through its changeover and copies the pages
 * for its first step (scripts/keep-previous.ts, #166). No page reads it. The
 * host's _headers is not served, and the list does not name itself.
 */
export async function servedFiles(out: string): Promise<Record<string, string>> {
  const paths = (await siteFiles(out))
    .map((f) => f.path)
    .filter((p) => p !== "_headers" && p !== "files.json");
  const hash = async (p: string): Promise<string> =>
    createHash("sha256")
      .update(await readFile(join(out, p)))
      .digest("hex");
  return Object.fromEntries(
    await Promise.all(paths.sort().map(async (p) => [p, await hash(p)] as const)),
  );
}

async function siteFiles(dir: string, root: string = dir): Promise<SiteFile[]> {
  const out: SiteFile[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await siteFiles(full, root)));
    else {
      const textual = /\.(html|css|js)$/.test(entry.name) || entry.name === "_headers";
      out.push({
        path: relative(root, full).split(sep).join("/"),
        text: textual ? await readFile(full, "utf8") : "",
        bytes: (await stat(full)).size,
      });
    }
  }
  return out;
}

/**
 * Every check on a built site, in one place so the tests run what the build
 * runs: the site check and the size budgets (QR-06, QR-15).
 */
export async function siteProblems(out: string): Promise<{ files: number; problems: string[] }> {
  const files = await siteFiles(out);
  const problems = checkSite(files);
  const sizes = siteSizes(
    await Promise.all(
      files.map(async (f) => ({ path: f.path, bytes: await readFile(join(out, f.path)) })),
    ),
  );
  if (typeof sizes === "string") problems.push(`sizes: ${sizes}`);
  else problems.push(...overBudget(sizes).map((p) => `size: ${p}`));
  return { files: files.length, problems };
}

/** The dev server's /version.json and /artefacts/*. */
export function artefactServer(): Plugin {
  return {
    name: "zihaf:data-artefacts",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url ?? "";
        if (url === "/version.json") {
          siteManifest().then(
            (body) => res.setHeader("content-type", "application/json").end(body),
            next,
          );
        } else if (url.startsWith("/artefacts/")) {
          const name = url.slice("/artefacts/".length);
          if (name.includes("/") || name.includes("..")) return next();
          readFile(join(DIST, name)).then(
            (body) => res.end(body),
            () => next(),
          );
        } else next();
      });
    },
  };
}

/** Copies the artefacts into a built site and checks the whole; throws with every problem. */
export async function shipArtefacts(out: string): Promise<void> {
  const manifest = await readManifest();
  await mkdir(join(out, "artefacts"), { recursive: true });
  for (const { file } of Object.values(manifest))
    await copyFile(join(DIST, file), join(out, "artefacts", file));
  await writeFile(join(out, "version.json"), await siteManifest());
  await writeFile(join(out, "files.json"), `${JSON.stringify(await servedFiles(out), null, 2)}\n`);
  const { files, problems } = await siteProblems(out);
  if (problems.length > 0) throw new Error(`site check failed:\n  ${problems.join("\n  ")}`);
  console.log(`${files} files, site check passed`);
}
