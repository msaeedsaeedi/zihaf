// SPDX-License-Identifier: GPL-2.0-only
// Prepares a deploy's changeover (#166), after the build:
//
//   bun run --cwd apps/web keep-previous <site URL>
//
// A deploy replaces every file at once, but for a minute or two the edge may
// answer with either version, so a page can be served without its files:
//
// 1. An old page or manifest whose files are gone. The live version's
//    content-hashed files are copied into the build (dist).
// 2. A new page whose files are not there yet. The live version's pages, with
//    the hashed files of both versions and any other file that is new, are
//    written to dist-changeover. The workflow deploys that first, waits, and
//    then deploys the build.
//
// The live site's files.json lists its own files, not the ones kept from the
// version before it, so nothing is kept for more than one deploy. What cannot
// be kept is a warning on the run: the deploy goes on. dist-changeover is
// made only when it is complete; its files.json is written last and marks it.
import { createHash } from "node:crypto";
import { copyFile, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { policyFor, withPolicy } from "../integrations/csp.ts";
import { HASHED_FILE, PAGE_FILE } from "../integrations/data-artefacts.ts";

export interface Kept {
  /** The live version's hashed files added to the build. */
  readonly kept: string[];
  /** One line for each file, or the list itself, that could not be kept. */
  readonly problems: string[];
  /** Whether the changeover version was made. */
  readonly staged: boolean;
}

/**
 * A problem as a warning GitHub shows on the run. Its text can come from the
 * live site, so a line break in it must not start a command of its own.
 */
export const warning = (problem: string): string =>
  `::warning::not kept for the changeover: ${problem
    .replaceAll("%", "%25")
    .replaceAll("\r", "%0D")
    .replaceAll("\n", "%0A")}`;

const reason = (e: unknown): string => (e instanceof Error ? e.message : String(e));

async function get(url: string, fetcher: (url: string) => Promise<Response>): Promise<Uint8Array> {
  const res = await fetcher(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return new Uint8Array(await res.arrayBuffer());
}

async function put(dir: string, path: string, bytes: Uint8Array): Promise<void> {
  const to = join(dir, path);
  await mkdir(dirname(to), { recursive: true });
  await writeFile(to, bytes);
}

/** The build's files that a page can ask for, by path: not the pages themselves. */
async function pageFilesIn(dist: string): Promise<string[]> {
  const paths = (await readdir(dist, { recursive: true })).map((p) => p.replaceAll("\\", "/"));
  return paths.filter((p) => (HASHED_FILE.test(p) || PAGE_FILE.test(p)) && !p.endsWith(".html"));
}

/** `rules` is `public/_headers`, to which the build adds its own pages' policy. */
export async function keepPrevious(
  site: string,
  dist: string,
  stage: string,
  rules: string,
  fetcher: (url: string) => Promise<Response>,
): Promise<Kept> {
  const kept: string[] = [];
  const problems: string[] = [];
  await rm(stage, { recursive: true, force: true });
  let listBytes: Uint8Array;
  let list: Map<string, unknown>;
  try {
    listBytes = await get(`${site}/files.json`, fetcher);
    const raw: unknown = JSON.parse(new TextDecoder().decode(listBytes));
    if (typeof raw !== "object" || raw === null || Array.isArray(raw))
      throw new Error("not an object");
    list = new Map(Object.entries(raw).sort(([a], [b]) => (a < b ? -1 : 1)));
  } catch (e) {
    return { kept, problems: [`files.json of the live site: ${reason(e)}`], staged: false };
  }
  const built = await pageFilesIn(dist);
  const hashedHere = new Set(built.filter((p) => HASHED_FILE.test(p)));
  const pages = new Map<string, Uint8Array>();
  for (const [path, sha] of list) {
    try {
      const hashed = HASHED_FILE.test(path);
      if ((!hashed && !PAGE_FILE.test(path)) || typeof sha !== "string")
        throw new Error("not a file of the site");
      // The same name is the same content.
      if (hashedHere.has(path)) continue;
      const bytes = await get(`${site}/${path}`, fetcher);
      if (createHash("sha256").update(bytes).digest("hex") !== sha)
        throw new Error("content does not match its SHA-256");
      if (hashed) {
        await put(dist, path, bytes);
        kept.push(path);
      } else pages.set(path, bytes);
    } catch (e) {
      problems.push(`${path}: ${reason(e)}`);
    }
  }
  // An incomplete old version would break pages that work now.
  if (problems.length > 0) return { kept, problems, staged: false };
  // Without a file under a new name, no new page can miss one.
  const added = built.filter((p) => !list.has(p));
  if (added.length === 0) return { kept, problems, staged: false };
  if (!pages.has("index.html"))
    return { kept, problems: ["files.json of the live site lists no home page"], staged: false };

  for (const path of new Set([...hashedHere, ...added, ...kept])) {
    await mkdir(dirname(join(stage, path)), { recursive: true });
    await copyFile(join(dist, path), join(stage, path));
  }
  for (const [path, bytes] of pages) await put(stage, path, bytes);
  // The live _headers cannot be read. The cache rules are this commit's; the
  // policy names inline scripts by hash, so it is made from the old pages (§10).
  const html = [...pages].filter(([path]) => path.endsWith(".html"));
  const policy = policyFor(html.map(([, bytes]) => new TextDecoder().decode(bytes)));
  await put(stage, "_headers", new TextEncoder().encode(withPolicy(rules, policy)));
  await put(stage, "files.json", listBytes);
  return { kept, problems, staged: true };
}

if (import.meta.main) {
  const site = process.argv[2];
  if (site === undefined || !/^https:\/\/[\w.-]+$/.test(site))
    throw new Error("usage: keep-previous https://<site>");
  const web = join(import.meta.dir, "..");
  const { kept, problems, staged } = await keepPrevious(
    site,
    join(web, "dist"),
    join(web, "dist-changeover"),
    await readFile(join(web, "public", "_headers"), "utf8"),
    (url) => fetch(url, { signal: AbortSignal.timeout(30_000) }),
  );
  console.log(`kept ${kept.length} files of the live version`);
  console.log(staged ? "made the changeover version" : "no changeover version: one deploy");
  for (const p of problems) console.log(warning(p));
}
