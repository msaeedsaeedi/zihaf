// SPDX-License-Identifier: GPL-2.0-only
// Keeps the live version's content-hashed files in the build about to be
// deployed (#166):
//
//   bun run --cwd apps/web keep-previous <site URL>
//
// A deploy replaces every file at once, but for a minute or two the edge may
// still answer with the old page or manifest, and the files those name would
// be gone. The live site's files.json lists its own hashed files, not the
// ones kept from the version before it, so nothing is kept for more than one
// deploy. What cannot be kept is a warning on the run: the deploy goes on.
import { createHash } from "node:crypto";
import { access, mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { HASHED_FILE } from "../integrations/data-artefacts.ts";

export interface Kept {
  readonly kept: string[];
  /** One line for each file, or the list itself, that could not be kept. */
  readonly problems: string[];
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

export async function keepPrevious(
  site: string,
  dist: string,
  fetcher: (url: string) => Promise<Response>,
): Promise<Kept> {
  const kept: string[] = [];
  const problems: string[] = [];
  let list: [string, unknown][];
  try {
    const raw: unknown = JSON.parse(
      new TextDecoder().decode(await get(`${site}/files.json`, fetcher)),
    );
    if (typeof raw !== "object" || raw === null || Array.isArray(raw))
      throw new Error("not an object");
    list = Object.entries(raw);
  } catch (e) {
    return { kept, problems: [`files.json of the live site: ${reason(e)}`] };
  }
  for (const [path, sha] of list.sort(([a], [b]) => (a < b ? -1 : 1))) {
    const to = join(dist, path);
    try {
      if (!HASHED_FILE.test(path) || typeof sha !== "string") throw new Error("not a hashed file");
      // The same name is the same content.
      if (
        await access(to).then(
          () => true,
          () => false,
        )
      )
        continue;
      const bytes = await get(`${site}/${path}`, fetcher);
      if (createHash("sha256").update(bytes).digest("hex") !== sha)
        throw new Error("content does not match its SHA-256");
      await mkdir(dirname(to), { recursive: true });
      await writeFile(to, bytes);
      kept.push(path);
    } catch (e) {
      problems.push(`${path}: ${reason(e)}`);
    }
  }
  return { kept, problems };
}

if (import.meta.main) {
  const site = process.argv[2];
  if (site === undefined || !/^https:\/\/[\w.-]+$/.test(site))
    throw new Error("usage: keep-previous https://<site>");
  const { kept, problems } = await keepPrevious(site, join(import.meta.dir, "..", "dist"), (url) =>
    fetch(url, { signal: AbortSignal.timeout(30_000) }),
  );
  console.log(`kept ${kept.length} files of the live version`);
  for (const p of problems) console.log(warning(p));
}
