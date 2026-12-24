// SPDX-License-Identifier: GPL-2.0-only
// The data files this build ships with, as a module the engine worker imports:
// it starts by them without asking for the manifest (ADR-044). The commit is
// left out, or every deploy would change the worker's script.
import { join } from "node:path";
import { DIST } from "@zihaf/data/version";
import type { Plugin } from "vite";
import { siteManifest } from "./data-artefacts.ts";

const ID = "virtual:zihaf-artefacts";
const RESOLVED = `\0${ID}`;

export function ownArtefacts(): Plugin {
  return {
    name: "zihaf:own-artefacts",
    resolveId: (id) => (id === ID ? RESOLVED : undefined),
    async load(id) {
      if (id !== RESOLVED) return undefined;
      this.addWatchFile(join(DIST, "version.json"));
      const manifest: unknown = JSON.parse(await siteManifest(DIST, null));
      return `export const artefacts = ${JSON.stringify(manifest)};\n`;
    },
  };
}
