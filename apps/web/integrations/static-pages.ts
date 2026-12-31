// SPDX-License-Identifier: GPL-2.0-only
// Renders every page to HTML (ADR-043). `vite build` builds the browser's
// scripts and a copy of the pages that runs in Node, writes one file per page,
// then builds the service worker over them and adds and checks the data. The
// dev server renders a page when it is asked for.
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import type { Plugin, Rolldown } from "vite";
import { type Bundled, LICENCES_FILE } from "../src/pages/Credits.tsx";
import type { Entry, Page } from "../src/pages/page.ts";
import type { Content } from "../src/pages/plain.tsx";
import { fileOf, SITE_PAGES } from "../src/pages/site.ts";
import { writeAgentFiles } from "./agent-files.ts";
import { CHANGELOG_DIR, readChangelog } from "./changelog.ts";
import { policyFor, withPolicy } from "./csp.ts";
import { shipArtefacts } from "./data-artefacts.ts";
import { buildServiceWorker } from "./service-worker.ts";

const ENTRY: Readonly<Record<Entry, string>> = {
  home: "src/client/home.tsx",
  page: "src/client/page.tsx",
};
const RENDER = "src/render.tsx";
/** Where Vite writes what the browser build bundled, with licence texts; not deployed. */
const LICENCES_JSON = ".vite/licences.json";

export interface Assets {
  readonly script: string;
  /** Scripts the entry imports, fetched with it and not after it. */
  readonly imports: readonly string[];
  readonly styles: readonly string[];
}

/** The document around a page: one shape for the build and the dev server. */
export function documentOf(page: Page, assets: Assets): string {
  return `<!doctype html>
<html lang="ur" dir="rtl">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex" />
    <title>${page.title}</title>
    <link rel="icon" href="data:," />
    <script>${page.before}</script>
${assets.styles.map((s) => `    <link rel="stylesheet" href="/${s}" />\n`).join("")}${assets.imports
    .map((s) => `    <link rel="modulepreload" href="/${s}" />\n`)
    .join("")}    <script type="module" src="/${assets.script}"></script>
  </head>
  <body>${page.body}</body>
</html>
`;
}

/** What each entry needs, from the browser build's own output. */
export function assetsOf(output: Rolldown.RolldownOutput, name: Entry): Assets {
  const chunks = new Map(
    output.output.flatMap((o) => (o.type === "chunk" ? [[o.fileName, o] as const] : [])),
  );
  const entry = [...chunks.values()].find((c) => c.isEntry && c.name === name);
  if (!entry) throw new Error(`the build has no ${name} entry`);
  const all = new Set<string>();
  const styles = new Set<string>();
  const visit = (file: string): void => {
    const c = chunks.get(file);
    if (!c || all.has(file)) return;
    all.add(file);
    c.imports.forEach(visit);
    for (const s of c.viteMetadata?.importedCss ?? []) styles.add(s);
  };
  visit(entry.fileName);
  all.delete(entry.fileName);
  return { script: entry.fileName, imports: [...all], styles: [...styles] };
}

interface Licence extends Bundled {
  readonly text?: string;
}

/**
 * The packages the browser build carries, as Vite's `build.license` lists
 * them. Fails if it lists none: the site's scripts carry React, so an empty
 * list means the list was not made.
 */
export function licencesOf(output: Rolldown.RolldownOutput): Licence[] {
  const asset = output.output.find((o) => o.type === "asset" && o.fileName === LICENCES_JSON);
  if (!asset || asset.type !== "asset") throw new Error(`the build wrote no ${LICENCES_JSON}`);
  const text =
    typeof asset.source === "string" ? asset.source : new TextDecoder().decode(asset.source);
  const list = JSON.parse(text) as Licence[];
  if (!Array.isArray(list) || list.length === 0)
    throw new Error(`${LICENCES_JSON} lists no packages`);
  return list;
}

/** A font's licence, as the fonts script keeps it beside the font (`OFL-<font>.txt`). */
export interface FontLicence {
  readonly font: string;
  readonly text: string;
}

/** The fonts' licences; fails if there are none, since the site ships fonts (OFL 1.1 §2). */
export async function fontLicences(dir: string): Promise<FontLicence[]> {
  const files = (await readdir(dir)).filter((f) => /^OFL-.+\.txt$/.test(f)).sort();
  if (files.length === 0) throw new Error(`no OFL-*.txt in ${dir}`);
  return Promise.all(
    files.map(async (f) => ({
      font: f.slice("OFL-".length, -".txt".length),
      text: (await readFile(join(dir, f), "utf8")).trim(),
    })),
  );
}

/** The full licence texts the credits page links to: each package, then each font. */
export function licencesText(list: readonly Licence[], fonts: readonly FontLicence[]): string {
  const head =
    "Packages whose code the scripts of this site carry, with their licences.\n" +
    "Zihaf itself is under the GNU General Public License, version 2 only.\n";
  return [
    head,
    ...list.map(
      (l) =>
        `${"=".repeat(72)}\n${l.name} ${l.version} (${l.identifier ?? "licence not stated"})\n\n${
          l.text ?? "No licence file in the package."
        }\n`,
    ),
    ...fonts.map((f) => `${"=".repeat(72)}\nFont: ${f.font} (OFL-1.1)\n\n${f.text}\n`),
  ].join("\n");
}

const outputOf = (built: unknown): Rolldown.RolldownOutput => {
  const one: unknown = Array.isArray(built) ? built[0] : built;
  if (typeof one !== "object" || one === null || !("output" in one))
    throw new Error("the build gave no output");
  return one as Rolldown.RolldownOutput;
};

export function staticPages(): Plugin {
  return {
    name: "zihaf:static-pages",
    config: () => ({
      appType: "mpa",
      environments: {
        client: {
          build: {
            outDir: "dist",
            license: { fileName: LICENCES_JSON },
            rolldownOptions: { input: { ...ENTRY } },
          },
        },
        ssr: {
          build: { outDir: ".ssr", emptyOutDir: true, rolldownOptions: { input: RENDER } },
        },
      },
      builder: {
        async buildApp(builder) {
          const { client, ssr } = builder.environments;
          if (!client || !ssr) throw new Error("no client or ssr environment");
          const output = outputOf(await builder.build(client));
          const server = outputOf(await builder.build(ssr));
          const { root } = builder.config;
          const file = join(root, ".ssr", server.output[0].fileName);
          const { pages } = (await import(pathToFileURL(file).href)) as {
            pages: (content: Content) => Page[];
          };
          const out = join(root, "dist");
          const licences = licencesOf(output);
          await writeFile(
            join(out, LICENCES_FILE),
            licencesText(licences, await fontLicences(join(root, "src", "fonts"))),
          );
          await rm(join(out, ".vite"), { recursive: true });
          const html: string[] = [];
          const changelog = await readChangelog(CHANGELOG_DIR);
          for (const page of pages({ bundled: licences, changelog })) {
            const to = join(out, page.file);
            const text = documentOf(page, assetsOf(output, page.entry));
            await mkdir(dirname(to), { recursive: true });
            await writeFile(to, text);
            html.push(text);
          }
          // The policy names the pages' inline parts by hash (§10, csp.ts).
          const headers = join(out, "_headers");
          await writeFile(headers, withPolicy(await readFile(headers, "utf8"), policyFor(html)));
          await rm(join(root, ".ssr"), { recursive: true });
          // The service worker is built first, so the site check sees it too.
          await buildServiceWorker(out);
          await writeAgentFiles(out);
          await shipArtefacts(out);
        },
      },
    }),
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url ?? "/", "http://localhost");
        const file = `${url.pathname.slice(1).replace(/\/?$/, "/")}index.html`.replace(/^\//, "");
        void (async () => {
          const { pages } = (await server.ssrLoadModule(`/${RENDER}`)) as {
            pages: (content: Content) => Page[];
          };
          // Read for its own page only, so a bad entry does not stop every request.
          const changelog =
            file === fileOf(SITE_PAGES.changelog) ? await readChangelog(CHANGELOG_DIR) : [];
          const page = pages({ bundled: [], changelog }).find((p) => p.file === file);
          if (!page) return next();
          const html = documentOf(page, { script: ENTRY[page.entry], imports: [], styles: [] });
          res.setHeader("content-type", "text/html");
          res.end(await server.transformIndexHtml(url.pathname, html));
        })().catch(next);
      });
    },
  };
}
