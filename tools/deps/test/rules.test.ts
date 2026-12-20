// SPDX-License-Identifier: GPL-2.0-only
// Tests for the part of the §5 check that reads manifests and Astro files.
// Each violation is a synthetic manifest or import that breaks one rule; each
// allowed case is the nearest legal one, so a rule that flags too much fails.
// The imports of TypeScript files are tested in cruiser.test.ts.

import { describe, expect, test } from "bun:test";
import {
  checkWorkspaces,
  type DependencyField,
  type SourceFile,
  type Workspace,
} from "../src/rules.ts";

const WORKSPACES: readonly Workspace[] = [
  "packages/engine",
  "packages/data",
  "apps/web",
  "apps/worker",
  "apps/cli",
  "tools/review",
  "docs",
  "research",
].map((dir) => ({ dir, name: `@zihaf/${dir.split("/").at(-1)}`, dependencies: [] }));

/** The rules broken when the workspace in `dir` declares `name` in `field`. */
function declares(dir: string, name: string, field: DependencyField = "dependencies"): string[] {
  const all = WORKSPACES.map((w) =>
    w.dir === dir ? { ...w, dependencies: [{ name, field }] } : w,
  );
  return checkWorkspaces(all, []).map((v) => v.rule);
}

/** The rules broken when an Astro file of apps/web imports `specifier`. */
function astro(specifier: string, path = "apps/web/src/pages/index.astro"): string[] {
  const file: SourceFile = { path, workspace: "apps/web", imports: [{ specifier, line: 2 }] };
  return checkWorkspaces(WORKSPACES, [file]).map((v) => v.rule);
}

describe("§5: what a package.json may declare", () => {
  test("rule 1: the engine declares no package, but may test with fast-check", () => {
    expect(declares("packages/engine", "hono")).toEqual(["rule-1-npm"]);
    expect(declares("packages/engine", "hono", "devDependencies")).toEqual(["rule-1-npm"]);
    expect(declares("packages/engine", "fast-check")).toEqual(["rule-1-npm"]);
    expect(declares("packages/engine", "fast-check", "devDependencies")).toEqual([]);
    expect(declares("packages/engine", "@zihaf/data", "devDependencies")).toEqual(["rule-1"]);
  });

  test("rule 2: data declares the engine, and no npm package in any field", () => {
    expect(declares("packages/data", "@zihaf/engine")).toEqual([]);
    expect(declares("packages/data", "@zihaf/docs")).toEqual(["rule-2"]);
    for (const field of [
      "dependencies",
      "devDependencies",
      "peerDependencies",
      "optionalDependencies",
    ] as const) {
      expect(declares("packages/data", "left-pad", field)).toEqual(["rule-2-npm"]);
    }
    expect(declares("packages/data", "fast-check", "devDependencies")).toEqual([]);
  });

  test("rule 3: an application declares the engine, data and npm packages", () => {
    expect(declares("apps/cli", "@zihaf/engine")).toEqual([]);
    expect(declares("apps/cli", "@zihaf/data")).toEqual([]);
    expect(declares("apps/worker", "hono")).toEqual([]);
    expect(declares("apps/cli", "@zihaf/web")).toEqual(["rule-3"]);
    expect(declares("apps/cli", "@zihaf/review")).toEqual(["rule-3"]);
  });

  test("rule 3: only apps/web may list the Worker, and only as a devDependency", () => {
    expect(declares("apps/web", "@zihaf/worker", "devDependencies")).toEqual([]);
    expect(declares("apps/web", "@zihaf/worker")).toEqual(["rule-3"]);
    expect(declares("apps/cli", "@zihaf/worker", "devDependencies")).toEqual(["rule-3"]);
    expect(declares("apps/worker", "@zihaf/web", "devDependencies")).toEqual(["rule-3"]);
  });

  test("rule 4: a tool declares the engine and data, not an application", () => {
    expect(declares("tools/review", "@zihaf/data")).toEqual([]);
    expect(declares("tools/review", "@zihaf/web")).toEqual(["rule-4"]);
  });

  test("rule 6: research declares docs, and docs declares no workspace", () => {
    expect(declares("research", "@zihaf/docs")).toEqual([]);
    expect(declares("research", "@zihaf/engine")).toEqual(["rule-6"]);
    expect(declares("docs", "@zihaf/engine")).toEqual(["rule-6"]);
  });

  test("a workspace missing from the rules table is a violation", () => {
    for (const dir of ["packages/new", "apps/group/new", "other"]) {
      const unknown: Workspace = { dir, name: "@zihaf/new", dependencies: [] };
      expect(checkWorkspaces([...WORKSPACES, unknown], [])).toMatchObject([
        { file: `${dir}/package.json`, rule: "classified" },
      ]);
    }
  });
});

describe("§5: what an Astro file may import", () => {
  test("rule 3: the engine, data and npm packages, not another application or a tool", () => {
    expect(astro("@zihaf/engine")).toEqual([]);
    expect(astro("@zihaf/data/version")).toEqual([]);
    expect(astro("astro:content")).toEqual([]);
    expect(astro("@astrojs/preact")).toEqual([]);
    expect(astro("@zihaf/worker/report")).toEqual(["rule-3"]);
    expect(astro("@zihaf/review")).toEqual(["rule-3"]);
  });

  test("a relative import stays inside its package", () => {
    expect(astro("../layouts/Base.astro")).toEqual([]);
    expect(astro("../../package.json")).toEqual([]);
    expect(astro("../../../worker/src/app.ts")).toEqual(["by-name"]);
    expect(astro("../../../web-old/x.ts")).toEqual(["by-name"]);
    expect(astro("../../../../../../x.ts")).toEqual(["by-name"]);
  });

  test("an unknown @zihaf package is a violation", () => {
    expect(astro("@zihaf/nope")).toEqual(["resolvable"]);
  });
});
