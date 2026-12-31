// SPDX-License-Identifier: GPL-2.0-only
// §7 "Versioning": the site's manifest names each artefact under
// /artefacts/ and keeps every other field of the data manifest.
import { expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { siteManifest } from "../integrations/data-artefacts.ts";
import { ownArtefacts } from "../integrations/own-artefacts.ts";
import { fakeSite } from "./engine-fakes.ts";

test("the site manifest moves each artefact under artefacts/ and keeps the rest", async () => {
  const dir = await mkdtemp(join(tmpdir(), "zihaf-web-"));
  try {
    const data = {
      lexicon: { file: "lexicon.ab.bin", format: 2, sha256: "ab", bytes: 3 },
      catalogue: { file: "catalogue.cd.json", format: 1, sha256: "cd", bytes: 4, metres: 152 },
    };
    await writeFile(join(dir, "version.json"), JSON.stringify(data));
    const moved = {
      lexicon: { ...data.lexicon, file: "artefacts/lexicon.ab.bin" },
      catalogue: { ...data.catalogue, file: "artefacts/catalogue.cd.json" },
    };
    expect(JSON.parse(await siteManifest(dir, null))).toEqual(moved);
    // #106: a CI build names its commit, so the live site can be checked against it.
    const sha = "0123456789abcdef0123456789abcdef01234567";
    expect(JSON.parse(await siteManifest(dir, sha))).toEqual({ ...moved, commit: sha });
    // Anything that is not a commit hash is left out, not written.
    expect(JSON.parse(await siteManifest(dir, "main; rm -rf /"))).toEqual(moved);
  } finally {
    await rm(dir, { recursive: true });
  }
});

test("#145: the worker's script has the manifest's files, and never the commit", async () => {
  const plugin = ownArtefacts() as unknown as {
    resolveId: (id: string) => string | undefined;
    load: (this: { addWatchFile: () => void }, id: string) => Promise<string | undefined>;
  };
  const id = plugin.resolveId("virtual:zihaf-artefacts") ?? "";
  const was = process.env.GITHUB_SHA;
  process.env.GITHUB_SHA = "0123456789abcdef0123456789abcdef01234567";
  try {
    const code = (await plugin.load.call({ addWatchFile: () => {} }, id)) ?? "";
    const named: unknown = JSON.parse(code.slice(code.indexOf("{"), code.lastIndexOf("}") + 1));
    const served = await (await fakeSite()).fetch("https://zihaf.test/version.json");
    expect(named).toEqual(await served.json());
    expect(named).not.toHaveProperty("commit");
  } finally {
    if (was === undefined) delete process.env.GITHUB_SHA;
    else process.env.GITHUB_SHA = was;
  }
  expect(plugin.resolveId("virtual:other")).toBeUndefined();
});
