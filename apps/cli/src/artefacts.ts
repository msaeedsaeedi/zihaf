// SPDX-License-Identifier: GPL-2.0-only
// Reads the artefacts a build left (§7 "Artefacts", "Versioning"):
// version.json names each file with its size and SHA-256, and a file that
// does not match them is refused before the engine sees it.

import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { EngineArtefacts } from "@zihaf/engine";

/** Where `zihaf build-data` writes (packages/data/scripts/build-*.ts). */
export const DEFAULT_DATA = join(import.meta.dir, "..", "..", "..", "packages", "data", "dist");

/** A failure the user can act on; the CLI prints it and exits 1. */
export class CliError extends Error {}

interface Entry {
  readonly file: string;
  readonly sha256: string;
  readonly bytes: number;
}

function entry(manifest: unknown, key: string): Entry {
  const e = (manifest as Record<string, unknown> | null)?.[key] as Partial<Entry> | undefined;
  if (
    typeof e?.file !== "string" ||
    e.file.includes("/") ||
    e.file.includes("\\") ||
    typeof e.sha256 !== "string" ||
    typeof e.bytes !== "number"
  )
    throw new CliError(`version.json has no valid "${key}" entry`);
  return { file: e.file, sha256: e.sha256, bytes: e.bytes };
}

async function read(dir: string, e: Entry): Promise<Uint8Array> {
  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await readFile(join(dir, e.file)));
  } catch {
    throw new CliError(`cannot read ${join(dir, e.file)}; run \`zihaf build-data\``);
  }
  const sha = createHash("sha256").update(bytes).digest("hex");
  if (bytes.length !== e.bytes || sha !== e.sha256)
    throw new CliError(`${e.file} does not match version.json; run \`zihaf build-data\``);
  return bytes;
}

export async function loadArtefacts(dir: string): Promise<EngineArtefacts> {
  let manifest: unknown;
  try {
    manifest = JSON.parse(await readFile(join(dir, "version.json"), "utf8"));
  } catch {
    throw new CliError(`no artefacts in ${dir}; run \`zihaf build-data\` or pass --data`);
  }
  const lexicon = await read(dir, entry(manifest, "lexicon"));
  const catalogue = await read(dir, entry(manifest, "catalogue"));
  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder().decode(catalogue));
  } catch {
    throw new CliError("the catalogue artefact is not JSON");
  }
  // Data built before WP-ENG-10 has no unknown-word model; the engine runs without it.
  const g2p =
    typeof manifest === "object" && manifest !== null && "g2p" in manifest
      ? { g2p: await read(dir, entry(manifest, "g2p")) }
      : {};
  return { lexicon, catalogue: parsed, ...g2p };
}
