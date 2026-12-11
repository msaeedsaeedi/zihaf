// SPDX-License-Identifier: GPL-2.0-only
// packages/data/dist/version.json names every artefact (§7 "Versioning").
// Each build script replaces only its own entry, so the lexicon and the
// catalogue can be built in either order.

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/** The manifest text with `key` set to `entry` and the other entries kept. */
export async function mergeVersion(dist: string, key: string, entry: object): Promise<string> {
  const f = Bun.file(join(dist, "version.json"));
  const old: unknown = (await f.exists()) ? await f.json() : {};
  if (typeof old !== "object" || old === null || Array.isArray(old))
    throw new Error("packages/data/dist/version.json is not an object");
  return `${JSON.stringify({ ...old, [key]: entry }, null, 2)}\n`;
}

/** Where `bun run --cwd packages/data build` writes the artefacts. */
// A file URL, not import.meta.dir: the site reads this from Node (Astro).
export const DIST = fileURLToPath(new URL("../dist", import.meta.url));

/** One artefact as the manifest names it. */
export interface ArtefactEntry {
  file: string;
  sha256: string;
  bytes: number;
}

/**
 * The built manifest's artefacts by key (`lexicon`, `catalogue`), for the
 * site and other consumers; fails if the data has not been built.
 */
export async function readManifest(dist: string = DIST): Promise<Record<string, ArtefactEntry>> {
  const path = join(dist, "version.json");
  const text = await readFile(path, "utf8").catch(() => {
    throw new Error(`no ${path}: run bun run build`);
  });
  const m: unknown = JSON.parse(text);
  if (typeof m !== "object" || m === null || Array.isArray(m))
    throw new Error("version.json is not an object");
  const out: Record<string, ArtefactEntry> = {};
  for (const [key, v] of Object.entries(m)) {
    if (typeof v !== "object" || v === null)
      throw new Error(`version.json: ${key} is not an object`);
    const { file, sha256, bytes } = v as Partial<ArtefactEntry>;
    if (typeof file !== "string" || typeof sha256 !== "string" || typeof bytes !== "number")
      throw new Error(`version.json: ${key} lacks file, sha256 or bytes`);
    out[key] = { file, sha256, bytes };
  }
  return out;
}
