// SPDX-License-Identifier: GPL-2.0-only
// The metre IDs of the deployed catalogue, for report intake (#154,
// FR-REP-02, QR-10): an expected metre must be one of them, so a report
// sent without consent cannot carry free text dressed as a slug. The IDs
// come from the catalogue artefact the site itself serves, named by its
// manifest (version.json), and are kept for as long as the same ASSETS
// binding object is handed in. Whether the runtime reuses that object
// across requests is not documented; if it does not, the IDs are read
// once per report, which intake does only after the bot check.
import { decodeCatalogue } from "@zihaf/engine/internal";
import type { Env } from "./env.ts";

type Assets = NonNullable<Env["ASSETS"]>;

const known = new WeakMap<Assets, Promise<ReadonlySet<string>>>();

async function read(assets: Assets, origin: string): Promise<ReadonlySet<string>> {
  const manifest = await assets.fetch(new Request(new URL("/version.json", origin).href));
  if (!manifest.ok) throw new Error(`version.json: ${manifest.status}`);
  const file = ((await manifest.json()) as { catalogue?: { file?: unknown } }).catalogue?.file;
  // As the site's loader checks it: a name under artefacts/, nothing else.
  if (typeof file !== "string" || !/^artefacts\/[\w.-]+$/.test(file) || file.includes(".."))
    throw new Error("version.json: bad catalogue file");
  const res = await assets.fetch(new Request(new URL(`/${file}`, origin).href));
  if (!res.ok) throw new Error(`${file}: ${res.status}`);
  return new Set(decodeCatalogue(await res.json()).metres.map((m) => m.id));
}

/** The deployed catalogue's metre IDs; null when they cannot be read. A failure is not remembered. */
export async function metreIds(
  assets: Assets | undefined,
  origin: string,
): Promise<ReadonlySet<string> | null> {
  if (!assets) return null;
  let ids = known.get(assets);
  if (!ids) {
    ids = read(assets, origin);
    known.set(assets, ids);
  }
  try {
    return await ids;
  } catch {
    known.delete(assets);
    return null;
  }
}
