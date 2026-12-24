// SPDX-License-Identifier: GPL-2.0-only
// The whole check of a repository: the manifests, read here, and the
// TypeScript and JavaScript, read by dependency-cruiser (cruiser.ts).

import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { runCruiser } from "./cruiser.ts";
import { checkWorkspaces, type DependencyField, type Violation, type Workspace } from "./rules.ts";

const FIELDS: readonly DependencyField[] = [
  "dependencies",
  "devDependencies",
  "peerDependencies",
  "optionalDependencies",
];

type Manifest = Partial<Record<DependencyField | "name" | "workspaces", unknown>>;

/** The parsed package.json of a folder, or undefined when it has none. A file that does not parse is an error, not a missing package. */
async function readManifest(dir: string): Promise<Manifest | undefined> {
  const text = await readFile(join(dir, "package.json"), "utf8").catch((error: unknown) => {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  });
  return text === undefined ? undefined : (JSON.parse(text) as Manifest);
}

/** The workspace folders the root package.json lists: "packages/*" expands to its folders with a package.json. */
async function workspaceDirs(root: string): Promise<string[]> {
  const rootManifest = await readManifest(root);
  const patterns = Array.isArray(rootManifest?.workspaces)
    ? (rootManifest.workspaces as string[])
    : [];
  const dirs: string[] = [];
  for (const pattern of patterns) {
    if (!pattern.endsWith("/*")) {
      dirs.push(pattern);
      continue;
    }
    const parent = pattern.slice(0, -2);
    for (const entry of await readdir(join(root, parent), { withFileTypes: true })) {
      const dir = `${parent}/${entry.name}`;
      if (entry.isDirectory() && (await readManifest(join(root, dir)))) dirs.push(dir);
    }
  }
  return dirs.sort();
}

async function workspaceOf(root: string, dir: string): Promise<Workspace | undefined> {
  const manifest = await readManifest(join(root, dir));
  if (!manifest) return undefined;
  const dependencies = FIELDS.flatMap((field) => {
    const entries = manifest[field];
    if (!entries || typeof entries !== "object") return [];
    return Object.keys(entries).map((name) => ({ name, field }));
  });
  return { dir, name: typeof manifest.name === "string" ? manifest.name : dir, dependencies };
}

export interface RepositoryCheck {
  readonly violations: readonly Violation[];
  readonly workspaces: number;
  /** The source files read. */
  readonly files: readonly string[];
}

/** Runs both parts of the dependency check over the repository at `root`. */
export async function scanRepository(root: string): Promise<RepositoryCheck> {
  const workspaces: Workspace[] = [];
  for (const dir of await workspaceDirs(root)) {
    const ws = await workspaceOf(root, dir);
    if (ws) workspaces.push(ws);
  }

  const cruised = runCruiser(
    root,
    workspaces.map((w) => w.dir),
  );
  const { files } = cruised;
  if (files.length === 0) throw new Error(`no source file found under ${root}`);
  return {
    violations: [...checkWorkspaces(workspaces), ...cruised.violations],
    workspaces: workspaces.length,
    files,
  };
}
