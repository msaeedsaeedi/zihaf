// SPDX-License-Identifier: GPL-2.0-only
// Reads the artefacts a build left (§7 "Artefacts", "Versioning"):
// version.json names each file with its size and SHA-256, and a file that
// does not match them is refused before the engine sees it. This is what
// @zihaf/data publishes on npm (WP-OPS-06), so it uses Node's modules only.

import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { EngineArtefacts } from "@zihaf/engine";

/** The artefacts' folder: dist/ beside src/ in the repository, and dist/ itself on npm. */
export const ARTEFACTS_DIR: string = fileURLToPath(new URL("../dist", import.meta.url));

/** Artefacts that are missing, or not the ones version.json names. */
export class ArtefactError extends Error {}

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
    throw new ArtefactError(`version.json has no valid "${key}" entry`);
  return { file: e.file, sha256: e.sha256, bytes: e.bytes };
}

async function read(dir: string, e: Entry): Promise<Uint8Array> {
  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await readFile(join(dir, e.file)));
  } catch {
    throw new ArtefactError(`cannot read ${join(dir, e.file)}`);
  }
  const sha = createHash("sha256").update(bytes).digest("hex");
  if (bytes.length !== e.bytes || sha !== e.sha256)
    throw new ArtefactError(`${e.file} does not match version.json`);
  return bytes;
}

/** The lexicon, catalogue and unknown-word model, checked, as `createEngine` takes them. */
export async function loadArtefacts(dir: string = ARTEFACTS_DIR): Promise<EngineArtefacts> {
  let manifest: unknown;
  try {
    manifest = JSON.parse(await readFile(join(dir, "version.json"), "utf8"));
  } catch {
    throw new ArtefactError(`no artefacts in ${dir}`);
  }
  const lexicon = await read(dir, entry(manifest, "lexicon"));
  const catalogue = await read(dir, entry(manifest, "catalogue"));
  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder().decode(catalogue));
  } catch {
    throw new ArtefactError("the catalogue artefact is not JSON");
  }
  // Data built before WP-ENG-10 has no unknown-word model; the engine runs without it.
  const g2p =
    typeof manifest === "object" && manifest !== null && "g2p" in manifest
      ? { g2p: await read(dir, entry(manifest, "g2p")) }
      : {};
  return { lexicon, catalogue: parsed, ...g2p };
}
