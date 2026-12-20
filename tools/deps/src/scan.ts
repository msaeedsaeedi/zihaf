// SPDX-License-Identifier: GPL-2.0-only
// Reads the repository for the dependency check: the workspaces named in the
// root package.json, their manifests, and the import specifiers in their
// source. TypeScript and JavaScript are parsed by Bun, so strings and comments
// are not read as imports. Astro files are not parsed, so their import
// statements are matched by pattern; a quoted import in an Astro comment is
// read as an import and the check then fails on it, the safe direction.

import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import {
  checkDependencyRules,
  type DependencyField,
  type SourceFile,
  type Violation,
  type Workspace,
} from "./rules.ts";

const SOURCE = /\.(?:[cm]?[jt]sx?|astro)$/;
/** Folders never read: installed packages and build output. */
const SKIPPED_DIRS = new Set(["node_modules", "dist", "build", ".astro", ".turbo", "coverage"]);
const FIELDS: readonly DependencyField[] = [
  "dependencies",
  "devDependencies",
  "peerDependencies",
  "optionalDependencies",
];

/** Static import and re-export statements, type-only ones included, anchored to the start of a line so that text inside a string is not read. */
const STATIC_STATEMENT = /^[ \t]*(?:import|export)\b[^'"`;]*?\bfrom\s*['"`]([^'"`\n]+)['"`]/gm;
/** Import specifiers in Astro files, which Bun does not parse: any statement or call that names one. */
const ASTRO_PATTERNS: readonly RegExp[] = [
  STATIC_STATEMENT,
  /\bimport\s*['"`]([^'"`\n]+)['"`]/g,
  /\bimport\s*\(\s*['"`]([^'"`\n]+)['"`]\s*\)/g,
  /\brequire\s*\(\s*['"`]([^'"`\n]+)['"`]\s*\)/g,
];

/** The Bun loader for a file, or undefined for a format Bun does not parse. */
function loaderFor(path: string): "ts" | "tsx" | "js" | "jsx" | undefined {
  if (/\.[cm]?ts$/.test(path)) return "ts";
  if (path.endsWith(".tsx")) return "tsx";
  if (path.endsWith(".jsx")) return "jsx";
  if (/\.[cm]?js$/.test(path)) return "js";
  return undefined;
}

function lineAt(text: string, index: number): number {
  return text.slice(0, index).split("\n").length;
}

/**
 * The import specifiers in a file's text, with the line each one is on.
 * TypeScript and JavaScript: Bun's parser finds value, dynamic and require
 * imports (so strings and comments are not read), and a line-anchored pattern
 * adds the type-only statements that the parser drops. Astro: patterns only.
 */
export function extractImports(text: string, path: string): { specifier: string; line: number }[] {
  const found = new Map<string, { specifier: string; line: number }>();
  const add = (specifier: string, line: number): void => {
    found.set(`${line}:${specifier}`, { specifier, line });
  };

  const loader = loaderFor(path);
  if (loader === undefined) {
    for (const pattern of ASTRO_PATTERNS) {
      for (const match of text.matchAll(pattern)) {
        const specifier = match[1];
        if (specifier !== undefined)
          add(specifier, lineAt(text, (match.index ?? 0) + match[0].indexOf(specifier)));
      }
    }
  } else {
    let cursor = 0;
    const transpiler = new Bun.Transpiler({ loader });
    // A shebang is not TypeScript; a comment of the same length keeps the lines.
    const code = text.startsWith("#!") ? `//${text.slice(2)}` : text;
    for (const { path: specifier } of transpiler.scanImports(code)) {
      const quoted = text
        .slice(cursor)
        .search(new RegExp(`['"\`]${escapeRegExp(specifier)}['"\`]`));
      const at = quoted === -1 ? cursor : cursor + quoted + 1;
      cursor = at;
      add(specifier, lineAt(text, at));
    }
    for (const match of text.matchAll(STATIC_STATEMENT)) {
      const specifier = match[1];
      if (specifier !== undefined)
        add(specifier, lineAt(text, (match.index ?? 0) + match[0].indexOf(specifier)));
    }
  }

  return [...found.values()].sort((a, b) => a.line - b.line);
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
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
  if (typeof manifest?.name !== "string") return undefined;
  const dependencies = FIELDS.flatMap((field) => {
    const entries = manifest[field];
    if (!entries || typeof entries !== "object") return [];
    return Object.keys(entries).map((name) => ({ name, field }));
  });
  return { dir, name: manifest.name, dependencies };
}

/**
 * The source files under a workspace, as repo-relative paths. A folder with
 * its own package.json is a nested project, not part of the workspace, and
 * is not descended into.
 */
async function sourceFiles(root: string, dir: string): Promise<string[]> {
  const out: string[] = [];
  const walk = async (rel: string): Promise<void> => {
    const abs = join(root, dir, rel);
    for (const entry of await readdir(abs, { withFileTypes: true })) {
      const child = rel === "" ? entry.name : `${rel}/${entry.name}`;
      if (entry.isDirectory()) {
        if (SKIPPED_DIRS.has(entry.name)) continue;
        if (await readManifest(join(root, dir, child))) continue;
        await walk(child);
      } else if (entry.isFile() && SOURCE.test(entry.name)) {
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
  readonly files: number;
}

/** Runs the dependency check over the workspaces of the repository at `root`. */
export async function scanRepository(root: string): Promise<RepositoryCheck> {
  const workspaces: Workspace[] = [];
  for (const dir of await workspaceDirs(root)) {
    const ws = await workspaceOf(root, dir);
    if (ws) workspaces.push(ws);
  }

  const files: SourceFile[] = [];
  for (const ws of workspaces) {
    for (const path of await sourceFiles(root, ws.dir)) {
      const imports = extractImports(await readFile(join(root, path), "utf8"), path);
      files.push({ path, workspace: ws.dir, imports });
    }
  }

  return {
    violations: checkDependencyRules(workspaces, files),
    workspaces: workspaces.length,
    files: files.length,
  };
}
