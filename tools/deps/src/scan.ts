// SPDX-License-Identifier: GPL-2.0-only
// The whole check of a repository: the manifests and Astro files read here,
// and the TypeScript and JavaScript read by dependency-cruiser (cruiser.ts),
// which reads neither. Astro files are not parsed: their imports are matched
// by pattern, so an import quoted in a comment is read too, and the check
// then fails on it, the safe direction.

import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { runCruiser } from "./cruiser.ts";
import {
  checkWorkspaces,
  type DependencyField,
  type SourceFile,
  type Violation,
  type Workspace,
} from "./rules.ts";

/** Folders never read: installed packages and build output. */
const SKIPPED_DIRS = new Set(["node_modules", "dist", "build", ".astro", ".turbo", "coverage"]);
const FIELDS: readonly DependencyField[] = [
  "dependencies",
  "devDependencies",
  "peerDependencies",
  "optionalDependencies",
];

/** Anything that names a module: "from '…'", "import '…'", "import('…')" (a type too) and "require('…')". */
const IMPORT = /\b(?:from|import|import\s*\(|require\s*\()\s*(['"`])([^'"`\n]+)\1/g;

/** The import specifiers in an Astro file, with the line each one is on. */
export function extractImports(text: string): { specifier: string; line: number }[] {
  return [...text.matchAll(IMPORT)].map((match) => ({
    specifier: match[2] ?? "",
    line: text.slice(0, match.index + match[0].length).split("\n").length,
  }));
}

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

/**
 * The Astro files under a workspace, as repo-relative paths. The committed
 * evidence is skipped, as in cruiser-config.ts.
 */
async function astroFiles(root: string, dir: string): Promise<string[]> {
  const out: string[] = [];
  const walk = async (rel: string): Promise<void> => {
    const abs = join(root, dir, rel);
    for (const entry of await readdir(abs, { withFileTypes: true })) {
      const child = rel === "" ? entry.name : `${rel}/${entry.name}`;
      if (entry.isDirectory()) {
        if (SKIPPED_DIRS.has(entry.name)) continue;
        if (`${dir}/${child}` === "docs/evidence") continue;
        await walk(child);
      } else if (entry.isFile() && entry.name.endsWith(".astro")) {
        out.push(`${dir}/${child}`);
      }
    }
  };
  await walk("");
  return out;
}

export interface RepositoryCheck {
  readonly violations: readonly Violation[];
  readonly workspaces: number;
  /** The source files read, Astro files included. */
  readonly files: readonly string[];
}

/** Runs both parts of the dependency check over the repository at `root`. */
export async function scanRepository(root: string): Promise<RepositoryCheck> {
  const workspaces: Workspace[] = [];
  for (const dir of await workspaceDirs(root)) {
    const ws = await workspaceOf(root, dir);
    if (ws) workspaces.push(ws);
  }

  const astro: SourceFile[] = [];
  for (const { dir } of workspaces) {
    for (const path of await astroFiles(root, dir)) {
      const imports = extractImports(await readFile(join(root, path), "utf8"));
      astro.push({ path, workspace: dir, imports });
    }
  }

  const cruised = runCruiser(
    root,
    workspaces.map((w) => w.dir),
  );
  const files = [...astro.map((f) => f.path), ...cruised.files];
  if (files.length === 0) throw new Error(`no source file found under ${root}`);
  return {
    violations: [...checkWorkspaces(workspaces, astro), ...cruised.violations],
    workspaces: workspaces.length,
    files,
  };
}
