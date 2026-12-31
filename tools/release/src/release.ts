// SPDX-License-Identifier: GPL-2.0-only
// The version the published packages share, and what must be true before a tag
// stages them on npm (WP-OPS-06, ADR-053).
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { type Manifest, ROOT, sharedVersion } from "./pack.ts";
import { PUBLISHED } from "./packages.ts";

/** Where the engine keeps the version its results carry (`ENGINE_VERSION`). */
export const VERSION_FILE = "packages/engine/src/api/engine.ts";
const ENGINE = /(export const ENGINE_VERSION = ")([^"]*)(";)/;
const MANIFEST = /(\n {2}"version": ")([^"]*)(",)/;

/** No pre-releases: npm would need another tag for them, and we make none. */
const VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const partsOf = (v: string): number[] | undefined => VERSION.exec(v)?.slice(1).map(Number);

/** The changelog's languages, by the heading each has in a version's entry. */
const LANGUAGES = ["English", "اردو"] as const;

/** What is wrong with a version's entry in CHANGELOG.md, if anything. */
export function changelogProblem(changelog: string, version: string): string | undefined {
  const entries = changelog.split(/^## /m).slice(1);
  const heading = (e: string): string => (e.split("\n", 1)[0] ?? "").trim();
  const at = entries.findIndex((e) => heading(e) === version);
  if (at < 0) return `CHANGELOG.md has no entry "## ${version}"`;
  if (at > 0) return `CHANGELOG.md: ${version} is not the newest entry`;
  const parts = (entries[at] ?? "").split(/^### /m).slice(1);
  for (const language of LANGUAGES) {
    const part = parts.find((p) => heading(p) === language);
    if (!part || !/^- \S/m.test(part))
      return `CHANGELOG.md: ${version} lists nothing under "### ${language}"`;
  }
  return undefined;
}

export interface Release {
  /** The Git tag that asks for the release; none in a rehearsal. */
  readonly tag: string | undefined;
  /** The version the packages share. */
  readonly version: string;
  /** The version the engine says it is. */
  readonly engine: string;
  readonly changelog: string;
}

/** Why these packages may not be released; empty if they may. */
export function releaseProblems(r: Release): string[] {
  const problems: string[] = [];
  if (partsOf(r.version) === undefined || r.version === "0.0.0")
    problems.push(`${r.version} is not a version to release`);
  if (r.tag !== undefined && r.tag !== `v${r.version}`)
    problems.push(`the tag is "${r.tag}", but the packages are ${r.version}`);
  if (r.engine !== r.version)
    problems.push(`ENGINE_VERSION is ${r.engine}, but the packages are ${r.version}`);
  const changelog = changelogProblem(r.changelog, r.version);
  if (changelog !== undefined) problems.push(changelog);
  return problems;
}

/** What a checkout would release. */
export async function stateOf(root: string = ROOT): Promise<Omit<Release, "tag">> {
  const manifests = await Promise.all(
    PUBLISHED.map(
      async (p) =>
        JSON.parse(await readFile(join(root, p.dir, "package.json"), "utf8")) as Manifest,
    ),
  );
  return {
    version: sharedVersion(Object.fromEntries(manifests.map((m) => [m.name, m.version]))),
    engine: ENGINE.exec(await readFile(join(root, VERSION_FILE), "utf8"))?.[2] ?? "missing",
    changelog: await readFile(join(root, "CHANGELOG.md"), "utf8"),
  };
}

/** Gives every published package, and the engine's own constant, a later version. */
export async function setVersion(version: string, root: string = ROOT): Promise<void> {
  const files = [
    { file: VERSION_FILE, at: ENGINE },
    ...PUBLISHED.map((p) => ({ file: join(p.dir, "package.json"), at: MANIFEST })),
  ];
  const next = partsOf(version);
  if (!next) throw new Error(`${version} is not a version: write it as 1.2.3`);
  // All are read and checked before any is written.
  const texts = await Promise.all(files.map((f) => readFile(join(root, f.file), "utf8")));
  files.forEach(({ file, at }, i) => {
    const now = partsOf(at.exec(texts[i] ?? "")?.[2] ?? "");
    if (!now) throw new Error(`${file} has no version`);
    const step = next.map((n, k) => n - (now[k] ?? 0)).find((d) => d !== 0) ?? 0;
    if (step <= 0) throw new Error(`${version} is not later than ${now.join(".")} (${file})`);
  });
  await Promise.all(
    files.map(({ file, at }, i) =>
      writeFile(
        join(root, file),
        (texts[i] ?? "").replace(at, (_, a: string, _old: string, b: string) => a + version + b),
      ),
    ),
  );
}
