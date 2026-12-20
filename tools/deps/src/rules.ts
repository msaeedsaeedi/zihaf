// SPDX-License-Identifier: GPL-2.0-only
// The dependency rules of architecture §5 (docs/chapters/05-architecture-overview.md),
// as data. Two checks read this table: dependency-cruiser checks the imports
// of TypeScript and JavaScript (cruiser-config.ts), and checkWorkspaces below
// checks what dependency-cruiser does not read, the manifests and the Astro
// files. Change a rule here and in §5 in the same pull request.
//
// Node imports this file, so it uses erasable syntax only and no Bun API.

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

/** An Astro file and the import specifiers it contains. */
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
  /** Line of the import; absent where it is not known. */
  readonly line?: number;
  /** The rule broken: "rule-3" for rule 3 of §5, or the name of an unnumbered one. */
  readonly rule: string;
  readonly message: string;
}

export interface Layer {
  /** A workspace folder, or "apps/*" / "tools/*" for every folder one level down. */
  readonly match: string;
  /** The §5 rule that says what this layer may depend on. */
  readonly rule: number;
  /** Workspace folders this layer may depend on. */
  readonly may: readonly string[];
  /** Whether it may use npm packages; "tests" allows TEST_PACKAGES in tests only. */
  readonly npm: "any" | "tests";
}

/**
 * What each kind of workspace may depend on. A workspace not listed here
 * is a violation, so a new package has to be classified before it merges.
 */
export const LAYERS: readonly Layer[] = [
  { match: "packages/engine", rule: 1, may: [], npm: "tests" },
  { match: "packages/data", rule: 2, may: ["packages/engine"], npm: "tests" },
  { match: "apps/*", rule: 3, may: ["packages/engine", "packages/data"], npm: "any" },
  { match: "tools/*", rule: 4, may: ["packages/engine", "packages/data"], npm: "any" },
  { match: "docs", rule: 6, may: [], npm: "any" },
  { match: "research", rule: 6, may: ["docs"], npm: "any" },
];

/** npm packages that the tests of a layer with `npm: "tests"` may use. */
export const TEST_PACKAGES: readonly string[] = ["fast-check"];

export interface Exception {
  /** The workspace whose tests may use the import. */
  readonly from: string;
  readonly to: string;
  /** The one import allowed, and the file it resolves to. */
  readonly specifier: string;
  readonly file: string;
}

/**
 * Imports the rules forbid but §5 names as allowed, in tests only. The
 * manifest may then list the package as a devDependency.
 */
export const EXCEPTIONS: readonly Exception[] = [
  // The form's payload is checked against the Worker's own schema.
  {
    from: "apps/web",
    to: "apps/worker",
    specifier: "@zihaf/worker/report",
    file: "apps/worker/src/report.ts",
  },
];

function layerFor(dir: string): Layer | undefined {
  return (
    LAYERS.find((l) => l.match === dir) ??
    LAYERS.find(
      (l) => l.match.endsWith("/*") && dir.slice(0, dir.lastIndexOf("/")) === l.match.slice(0, -2),
    )
  );
}

/** The package name an import specifier refers to: "@zihaf/data" for "@zihaf/data/lexicon". */
function packageName(specifier: string): string {
  return specifier.split("/").slice(0, 2).join("/");
}

/** The path a relative import in `file` leads to; "" or a "../" start when it leaves the repository. */
function resolveRelative(file: string, specifier: string): string {
  const out = file.split("/").slice(0, -1);
  for (const part of specifier.split("/")) {
    if (part === "" || part === ".") continue;
    if (part === ".." && out.length > 0 && out.at(-1) !== "..") out.pop();
    else out.push(part);
  }
  return out.join("/");
}

/** Checks every manifest, and the imports of every Astro file. Pure: it reads nothing from disk. */
export function checkWorkspaces(
  workspaces: readonly Workspace[],
  astroFiles: readonly SourceFile[],
): Violation[] {
  const violations: Violation[] = [];
  const byName = new Map(workspaces.map((w) => [w.name, w]));

  for (const ws of workspaces) {
    const file = `${ws.dir}/package.json`;
    const layer = layerFor(ws.dir);
    if (!layer) {
      violations.push({
        file,
        rule: "classified",
        message: `${ws.dir} is not classified in the dependency rules; add it to LAYERS in tools/deps/src/rules.ts and to §5`,
      });
      continue;
    }
    for (const { name, field } of ws.dependencies) {
      const to = byName.get(name);
      const dev = field === "devDependencies";
      if (!to) {
        if (layer.npm === "tests" && !(dev && TEST_PACKAGES.includes(name))) {
          violations.push({
            file,
            rule: `rule-${layer.rule}-npm`,
            message: `${ws.name} declares ${name} in ${field}; it uses no npm package (§5 rule ${layer.rule})`,
          });
        }
        continue;
      }
      const excepted = dev && EXCEPTIONS.some((e) => e.from === ws.dir && e.to === to.dir);
      if (!layer.may.includes(to.dir) && !excepted) {
        violations.push({
          file,
          rule: `rule-${layer.rule}`,
          message: `${ws.name} may not depend on ${name} (${field}; §5 rule ${layer.rule})`,
        });
      }
    }
  }

  for (const { path, workspace, imports } of astroFiles) {
    const ws = workspaces.find((w) => w.dir === workspace);
    const layer = layerFor(workspace);
    if (!ws || !layer) continue;
    for (const { specifier, line } of imports) {
      if (specifier.startsWith(".")) {
        if (!`${resolveRelative(path, specifier)}/`.startsWith(`${ws.dir}/`)) {
          violations.push({
            file: path,
            line,
            rule: "by-name",
            message: `${specifier} leaves the package; import packages by name (AGENTS.md)`,
          });
        }
        continue;
      }
      if (!specifier.startsWith("@zihaf/")) continue;
      const to = byName.get(packageName(specifier));
      if (!to) {
        violations.push({
          file: path,
          line,
          rule: "resolvable",
          message: `${specifier} is not a workspace package`,
        });
      } else if (to.dir !== ws.dir && !layer.may.includes(to.dir)) {
        violations.push({
          file: path,
          line,
          rule: `rule-${layer.rule}`,
          message: `${ws.name} may not import ${specifier} (§5 rule ${layer.rule})`,
        });
      }
    }
  }

  return violations;
}
