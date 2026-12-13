// SPDX-License-Identifier: GPL-2.0-only
// Serves and ships the data artefacts with the site (WP-WEB-01, §7
// "Versioning"). Under `astro dev` it serves /version.json and /artefacts/*
// from packages/data/dist; after `astro build` it copies them into the
// output and checks the result (check-site.ts). Build the data first:
// Turborepo does, since the site's build depends on the data package's.
import { copyFile, mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { DIST, readManifest } from "@zihaf/data/version";
import type { AstroIntegration } from "astro";
import { overBudget, siteSizes } from "../perf/sizes.ts";
import { builtPageProblems, loadMetrePages } from "../src/metres/catalogue.ts";
import { checkSite, type SiteFile } from "./check-site.ts";

/** The site's manifest: the data manifest with paths under /artefacts/. */
export async function siteManifest(dist: string = DIST): Promise<string> {
  const text = await readFile(join(dist, "version.json"), "utf8");
  const manifest = JSON.parse(text) as Record<string, { file: string }>;
  for (const entry of Object.values(manifest)) entry.file = `artefacts/${entry.file}`;
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

async function siteFiles(dir: string, root: string = dir): Promise<SiteFile[]> {
  const out: SiteFile[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await siteFiles(full, root)));
    else {
      const textual = /\.(html|css|js)$/.test(entry.name);
      out.push({
        path: relative(root, full),
        text: textual ? await readFile(full, "utf8") : "",
        bytes: (await stat(full)).size,
      });
    }
  }
  return out;
}

export function dataArtefacts(): AstroIntegration {
  return {
    name: "zihaf:data-artefacts",
    hooks: {
      "astro:server:setup": ({ server }) => {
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
      "astro:build:done": async ({ dir, logger }) => {
        const out = fileURLToPath(dir);
        const manifest = await readManifest();
        await mkdir(join(out, "artefacts"), { recursive: true });
        for (const { file } of Object.values(manifest))
          await copyFile(join(DIST, file), join(out, "artefacts", file));
        await writeFile(join(out, "version.json"), await siteManifest());
        const files = await siteFiles(out);
        const problems = checkSite(files);
        // FR-MTR-01: exactly one page per catalogue entry, and the index.
        problems.push(
          ...builtPageProblems(
            files.map((f) => f.path),
            loadMetrePages().map((p) => p.id),
          ),
        );
        // QR-06, QR-15 on what the site ships (WP-QA-04, BM-SIZ-01..04).
        const sizes = siteSizes(
          await Promise.all(
            files.map(async (f) => ({ path: f.path, bytes: await readFile(join(out, f.path)) })),
          ),
        );
        if (typeof sizes === "string") problems.push(`sizes: ${sizes}`);
        else problems.push(...overBudget(sizes).map((p) => `size: ${p}`));
        if (problems.length > 0) throw new Error(`site check failed:\n  ${problems.join("\n  ")}`);
        logger.info(`${files.length} files, site check passed`);
      },
    },
  };
}
