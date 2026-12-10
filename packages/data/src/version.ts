// SPDX-License-Identifier: GPL-2.0-only
// packages/data/dist/version.json names every artefact (§7 "Versioning").
// Each build script replaces only its own entry, so the lexicon and the
// catalogue can be built in either order.

import { join } from "node:path";

/** The manifest text with `key` set to `entry` and the other entries kept. */
export async function mergeVersion(dist: string, key: string, entry: object): Promise<string> {
  const f = Bun.file(join(dist, "version.json"));
  const old: unknown = (await f.exists()) ? await f.json() : {};
  if (typeof old !== "object" || old === null || Array.isArray(old))
    throw new Error("packages/data/dist/version.json is not an object");
  return `${JSON.stringify({ ...old, [key]: entry }, null, 2)}\n`;
}
