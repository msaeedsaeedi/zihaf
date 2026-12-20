// SPDX-License-Identifier: GPL-2.0-only
// The dependency rules of architecture §5 (docs/chapters/05-architecture-overview.md),
// as data and a pure check. scan.ts reads the repository and feeds this
// module; the tests feed it synthetic workspaces and imports. Change a rule
// here and in §5 in the same pull request.

export type DependencyField =
  | "dependencies"
  | "devDependencies"
  | "peerDependencies"
  | "optionalDependencies";

/** A workspace: a folder with a package.json, listed in the root workspaces. */
export interface Workspace {
  /** Repo-relative folder, posix, e.g. "apps/web". */
  readonly dir: string;
  /** The name in package.json, e.g. "@zihaf/web". */
  readonly name: string;
  /** The dependencies declared in package.json, and the field each sits in. */
  readonly dependencies: readonly { readonly name: string; readonly field: DependencyField }[];
}

/** A source file and the import specifiers it contains. */
export interface SourceFile {
  /** Repo-relative path, posix. */
  readonly path: string;
  /** The workspace folder that owns the file. */
  readonly workspace: string;
  readonly imports: readonly { readonly specifier: string; readonly line: number }[];
}

export interface Violation {
  /** Repo-relative path of the file or manifest. */
  readonly file: string;
  /** Line of the import; absent for a manifest. */
  readonly line?: number;
  /** The §5 rule broken; null for a rule that is not numbered in §5. */
  readonly rule: number | null;
  readonly message: string;
}

interface Layer {
  /** A workspace folder, or "apps/*" / "tools/*" for every folder one level down. */
  readonly match: string;
  /** The §5 rule that governs what this layer may depend on. */
  readonly rule: number;
  /** Workspace folders this layer may depend on. */
  readonly may: readonly string[];
}

/**
 * What each kind of workspace may depend on. A workspace not listed here
 * is a violation, so a new package has to be classified before it merges.
 */
export const LAYERS: readonly Layer[] = [
  { match: "packages/engine", rule: 1, may: [] },
  { match: "packages/data", rule: 2, may: ["packages/engine"] },
  { match: "apps/*", rule: 3, may: ["packages/engine", "packages/data"] },
  { match: "tools/*", rule: 4, may: ["packages/engine", "packages/data"] },
  { match: "docs", rule: 6, may: [] },
  { match: "research", rule: 6, may: ["docs"] },
];

/**
 * Edges the rules forbid but §5 names as allowed. A test may import another
 * application's schema; runtime code may not. A devDependency counts as test
 * scope.
 */
export const EXCEPTIONS: readonly {
  readonly from: string;
  readonly to: string;
  readonly rule: number;
  readonly reason: string;
}[] = [
  {
    from: "apps/web",
    to: "apps/worker",
    rule: 3,
    reason: "the form's payload is checked against the Worker's own schema in a test",
  },
];

/** Packages the engine's test code may import: the test runner and the generator library. */
const ENGINE_TEST_PACKAGES = ["fast-check"];

export function isTestFile(path: string): boolean {
  return /(^|\/)(test|tests)\//.test(path) || /\.test\.[cm]?[jt]sx?$/.test(path);
}

function isKernel(path: string): boolean {
  return path.startsWith("packages/engine/src/kernel/");
}

function layerFor(dir: string): Layer | undefined {
  return (
    LAYERS.find((l) => l.match === dir) ??
    LAYERS.find((l) => l.match.endsWith("/*") && isOneLevelDown(l.match.slice(0, -2), dir))
  );
}

function isOneLevelDown(parent: string, dir: string): boolean {
  return dir.startsWith(`${parent}/`) && !dir.slice(parent.length + 1).includes("/");
}

/**
 * The rule an edge breaks. An application depends on applications under rule
 * 3; an application or tool depends on a tool or application under rule 4;
 * every other importer breaks the rule of its own layer.
 */
function ruleFor(from: Workspace, to: Workspace): number {
  const fromApp = from.dir.startsWith("apps/");
  const fromAppOrTool = fromApp || from.dir.startsWith("tools/");
  const toAppOrTool = to.dir.startsWith("apps/") || to.dir.startsWith("tools/");
  if (fromApp && to.dir.startsWith("apps/")) return 3;
  if (fromAppOrTool && toAppOrTool) return 4;
  return layerFor(from.dir)?.rule ?? 0;
}

function allowed(from: Workspace, to: Workspace, testScope: boolean): boolean {
  if (from.dir === to.dir) return true;
  const layer = layerFor(from.dir);
  if (layer?.may.includes(to.dir)) return true;
  return EXCEPTIONS.some(
    (e) => e.from === from.dir && e.to === to.dir && e.rule === ruleFor(from, to) && testScope,
  );
}

function edgeMessage(from: Workspace, to: Workspace, rule: number, specifier: string): string {
  return `${from.name} may not depend on ${to.name} (${specifier}); §5 rule ${rule}`;
}

/** The package name an import specifier refers to: "@zihaf/data" for "@zihaf/data/lexicon", "hono" for "hono/x". */
function packageName(specifier: string): string {
  const parts = specifier.split("/");
  return specifier.startsWith("@") ? parts.slice(0, 2).join("/") : (parts[0] ?? specifier);
}

function owner(path: string, byDir: ReadonlyMap<string, Workspace>): Workspace | undefined {
  let best: Workspace | undefined;
  for (const ws of byDir.values()) {
    if (
      (path === ws.dir || path.startsWith(`${ws.dir}/`)) &&
      (!best || ws.dir.length > best.dir.length)
    ) {
      best = ws;
    }
  }
  return best;
}

function normalise(path: string): string {
  const out: string[] = [];
  for (const part of path.split("/")) {
    if (part === "" || part === ".") continue;
    if (part === "..") out.pop();
    else out.push(part);
  }
  return out.join("/");
}

/** Checks every manifest and every import against the rules. Pure: it reads nothing from disk. */
export function checkDependencyRules(
  workspaces: readonly Workspace[],
  files: readonly SourceFile[],
): Violation[] {
  const violations: Violation[] = [];
  const byDir = new Map(workspaces.map((w) => [w.dir, w]));
  const byName = new Map(workspaces.map((w) => [w.name, w]));

  for (const ws of workspaces) {
    const manifest = `${ws.dir}/package.json`;
    if (!layerFor(ws.dir)) {
      violations.push({
        file: manifest,
        rule: null,
        message: `${ws.dir} is not classified in the dependency rules; add it to LAYERS in tools/deps/src/rules.ts and §5`,
      });
      continue;
    }
    for (const d of ws.dependencies) {
      if (ws.dir === "packages/engine" && d.field !== "devDependencies") {
        violations.push({
          file: manifest,
          rule: 1,
          message: `${ws.name} declares ${d.name} in ${d.field}; the engine depends on nothing (§5 rule 1)`,
        });
        continue;
      }
      const to = byName.get(d.name);
      if (!to) continue;
      if (!allowed(ws, to, d.field === "devDependencies")) {
        const rule = ruleFor(ws, to);
        violations.push({ file: manifest, rule, message: edgeMessage(ws, to, rule, d.name) });
      }
    }
  }

  for (const file of files) {
    const ws = byDir.get(file.workspace);
    if (!ws) continue;
    const testFile = isTestFile(file.path);
    const engine = ws.dir === "packages/engine";
    for (const { specifier, line } of file.imports) {
      const at = (rule: number | null, message: string): void => {
        violations.push({ file: file.path, line, rule, message });
      };

      if (specifier.startsWith(".")) {
        const target = normalise(`${file.path.slice(0, file.path.lastIndexOf("/"))}/${specifier}`);
        const to = owner(target, byDir);
        if (!to) {
          at(
            null,
            `${ws.name} imports ${specifier}, which leaves the workspaces; import packages by name (AGENTS.md)`,
          );
          continue;
        }
        if (to.dir !== ws.dir) {
          at(
            null,
            `${ws.name} imports ${to.name} by relative path (${specifier}); import packages by name (AGENTS.md)`,
          );
        } else if (engine && isKernel(file.path) && !isKernel(target)) {
          at(
            1,
            `the kernel imports the shell (${specifier}); the shell may use the kernel, never the reverse (§5 rule 1)`,
          );
        }
        continue;
      }

      if (specifier.startsWith("bun:") || specifier.startsWith("node:") || specifier === "bun") {
        if (engine && !testFile) {
          at(
            1,
            `the engine imports the runtime (${specifier}); the engine does no I/O (§5 rule 1)`,
          );
        }
        continue;
      }

      const name = packageName(specifier);
      if (name.startsWith("@zihaf/")) {
        const to = byName.get(name);
        if (!to) {
          at(null, `${specifier} is not a workspace package`);
          continue;
        }
        if (engine && isKernel(file.path)) {
          at(
            1,
            `the kernel imports ${specifier} by name; the kernel imports only kernel files (§5 rule 1)`,
          );
          continue;
        }
        if (!allowed(ws, to, testFile)) {
          const rule = ruleFor(ws, to);
          at(rule, edgeMessage(ws, to, rule, specifier));
        }
        continue;
      }

      if (engine && !(testFile && ENGINE_TEST_PACKAGES.includes(name))) {
        at(1, `the engine imports ${name}; the engine depends on no package (§5 rule 1)`);
      }
    }
  }

  return violations;
}
