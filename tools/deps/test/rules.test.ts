// SPDX-License-Identifier: GPL-2.0-only
// Tests for the dependency rules of architecture §5. Each violation case is
// a synthetic import or manifest that breaks one rule; each allowed case is
// the nearest legal one, so a rule that flags too much also fails.

import { describe, expect, test } from "bun:test";
import {
  checkDependencyRules,
  type DependencyField,
  type SourceFile,
  type Workspace,
} from "../src/rules.ts";

const dep = (name: string, field: DependencyField = "dependencies") => ({ name, field });

const engine: Workspace = { dir: "packages/engine", name: "@zihaf/engine", dependencies: [] };
const data: Workspace = {
  dir: "packages/data",
  name: "@zihaf/data",
  dependencies: [dep("@zihaf/engine")],
};
const web: Workspace = {
  dir: "apps/web",
  name: "@zihaf/web",
  dependencies: [dep("@zihaf/engine"), dep("@zihaf/data", "devDependencies")],
};
const worker: Workspace = {
  dir: "apps/worker",
  name: "@zihaf/worker",
  dependencies: [dep("@zihaf/engine"), dep("@zihaf/data", "devDependencies")],
};
const cli: Workspace = {
  dir: "apps/cli",
  name: "@zihaf/cli",
  dependencies: [dep("@zihaf/engine")],
};
const review: Workspace = {
  dir: "tools/review",
  name: "@zihaf/review",
  dependencies: [dep("@zihaf/engine"), dep("@zihaf/data")],
};
const docs: Workspace = { dir: "docs", name: "@zihaf/docs", dependencies: [] };
const research: Workspace = {
  dir: "research",
  name: "@zihaf/research",
  dependencies: [dep("@zihaf/docs")],
};
const ALL = [engine, data, web, worker, cli, review, docs, research];

/** A source file in the workspace that owns `path`, with its import specifiers. */
function src(path: string, specifiers: readonly string[], workspaces = ALL): SourceFile {
  const owner = workspaces.find((w) => path.startsWith(`${w.dir}/`));
  if (!owner) throw new Error(`no workspace owns ${path}`);
  return {
    path,
    workspace: owner.dir,
    imports: specifiers.map((specifier, i) => ({ specifier, line: i + 1 })),
  };
}

/** The §5 rule each violation cites (null: not a numbered rule). */
function rulesOf(files: readonly SourceFile[], workspaces = ALL): (number | null)[] {
  return checkDependencyRules(workspaces, files).map((v) => v.rule);
}

describe("§5 rule 1: the engine depends on nothing", () => {
  test("rule 1: engine source may not import a package", () => {
    expect(rulesOf([src("packages/engine/src/api/engine.ts", ["fast-check"])])).toEqual([1]);
  });

  test("rule 1: engine source may not read the runtime (node:fs, bun:test)", () => {
    expect(rulesOf([src("packages/engine/src/lexicon/read.ts", ["node:fs"])])).toEqual([1]);
    expect(rulesOf([src("packages/engine/src/lexicon/read.ts", ["bun"])])).toEqual([1]);
    expect(rulesOf([src("packages/engine/src/lexicon/read.ts", ["bun:test"])])).toEqual([1]);
  });

  test("rule 1: engine tests may import bun:test, fast-check and node built-ins", () => {
    const tests = [
      src("packages/engine/test/x.test.ts", [
        "bun:test",
        "fast-check",
        "node:fs",
        "../src/index.ts",
      ]),
    ];
    expect(rulesOf(tests)).toEqual([]);
  });

  test("rule 1: engine tests may not import another workspace package", () => {
    expect(rulesOf([src("packages/engine/test/x.test.ts", ["@zihaf/data/lexicon"])])).toEqual([1]);
  });

  test("rule 1: the engine imports no other workspace package", () => {
    expect(rulesOf([src("packages/engine/src/api/engine.ts", ["@zihaf/web"])])).toEqual([1]);
  });

  test("rule 1: the engine declares no runtime dependency", () => {
    const withRuntime: Workspace = { ...engine, dependencies: [dep("hono")] };
    expect(rulesOf([], [withRuntime, ...ALL.slice(1)])).toEqual([1]);
  });

  test("rule 1: the engine may list a test-only package as a devDependency", () => {
    const withDev: Workspace = { ...engine, dependencies: [dep("fast-check", "devDependencies")] };
    expect(rulesOf([], [withDev, ...ALL.slice(1)])).toEqual([]);
  });

  test("rule 1: the kernel never imports the shell", () => {
    const f = src("packages/engine/src/kernel/match.ts", ["../text/normalise.ts"]);
    expect(rulesOf([f])).toEqual([1]);
  });

  test("rule 1: the kernel may not import the engine by its own name", () => {
    const f = src("packages/engine/src/kernel/match.ts", ["@zihaf/engine"]);
    expect(rulesOf([f])).toEqual([1]);
  });

  test("rule 1: the kernel may import its own files", () => {
    const f = src("packages/engine/src/kernel/match.ts", ["./bitset.ts", "./model.ts"]);
    expect(rulesOf([f])).toEqual([]);
  });

  test("rule 1: the shell may use the kernel", () => {
    const f = src("packages/engine/src/api/engine.ts", ["../kernel/index.ts"]);
    expect(rulesOf([f])).toEqual([]);
  });
});

describe("§5 rule 2: @zihaf/data uses the engine", () => {
  test("rule 2: data may import the engine", () => {
    expect(rulesOf([src("packages/data/src/lexicon/index.ts", ["@zihaf/engine"])])).toEqual([]);
  });

  test("rule 2: data may not import the docs workspace", () => {
    expect(rulesOf([src("packages/data/src/x.ts", ["@zihaf/docs/docker"])])).toEqual([2]);
  });
});

describe("§5 rule 3: applications depend on the engine and data, not each other", () => {
  test("rule 3: an application may not import another application", () => {
    expect(rulesOf([src("apps/web/src/report.ts", ["@zihaf/worker/report"])])).toEqual([3]);
  });

  test("rule 3: an application test may import the Worker schema (the named exception)", () => {
    const f = src("apps/web/test/report-payload.test.ts", ["@zihaf/worker/report"]);
    expect(rulesOf([f])).toEqual([]);
  });

  test("rule 3: the test exception does not cover runtime source", () => {
    const f = src("apps/web/src/report.ts", ["@zihaf/worker/report"]);
    expect(rulesOf([f])).toEqual([3]);
  });

  test("rule 3: the test exception covers a devDependency only", () => {
    const withWorker = (field: DependencyField): Workspace => ({
      ...web,
      dependencies: [...web.dependencies, dep("@zihaf/worker", field)],
    });
    expect(rulesOf([], [engine, data, withWorker("devDependencies"), worker])).toEqual([]);
    expect(rulesOf([], [engine, data, withWorker("dependencies"), worker])).toEqual([3]);
  });

  test("rule 3: an application may import the engine and data", () => {
    const f = src("apps/cli/src/main.ts", ["@zihaf/engine", "@zihaf/data/lexicon"]);
    expect(rulesOf([f])).toEqual([]);
  });

  test("rule 3: a source file of an application may not import the CLI", () => {
    expect(rulesOf([src("apps/worker/src/api.ts", ["@zihaf/cli"])])).toEqual([3]);
  });
});

describe("§5 rule 4: nothing depends on tools or applications", () => {
  test("rule 4: a tool may not import an application", () => {
    expect(rulesOf([src("tools/review/src/print.ts", ["@zihaf/web/perf/cdp"])])).toEqual([4]);
  });

  test("rule 4: data may not import a tool (data's own rule 2 is the one it breaks)", () => {
    expect(rulesOf([src("packages/data/src/x.ts", ["@zihaf/review"])])).toEqual([2]);
  });

  test("rule 4: a tool may import the engine and data", () => {
    const f = src("tools/review/src/print.ts", ["@zihaf/data/cdp", "@zihaf/engine"]);
    expect(rulesOf([f])).toEqual([]);
  });

  test("rule 4: a manifest may not depend on a tool", () => {
    const leaky: Workspace = { ...cli, dependencies: [dep("@zihaf/review")] };
    expect(rulesOf([], [engine, data, leaky, review])).toEqual([4]);
  });
});

describe("§5 rule 6: research depends on docs only", () => {
  test("rule 6: research may import the docs workspace (docs/docker)", () => {
    expect(rulesOf([src("research/scripts/pdf.ts", ["@zihaf/docs/docker"])])).toEqual([]);
  });

  test("rule 6: research may not import the engine", () => {
    expect(rulesOf([src("research/scripts/pdf.ts", ["@zihaf/engine"])])).toEqual([6]);
  });

  test("rule 6: docs depends on nothing", () => {
    expect(rulesOf([src("docs/scripts/build.ts", ["@zihaf/engine"])])).toEqual([6]);
  });
});

describe("imports by name and workspace membership", () => {
  test("a relative import that leaves the workspaces is a violation, not skipped", () => {
    const f = src("apps/web/test/y.test.ts", [
      "../../../node_modules/@zihaf/worker/src/schemas.ts",
    ]);
    expect(rulesOf([f])).toEqual([null]);
  });

  test("packages import each other by name, never by relative path", () => {
    const f = src("apps/web/test/x.test.ts", ["../../worker/src/schemas.ts"]);
    expect(rulesOf([f])).toEqual([null]);
  });

  test("an import of an unknown @zihaf package is a violation", () => {
    expect(rulesOf([src("apps/web/src/x.ts", ["@zihaf/nope"])])).toEqual([null]);
  });

  test("a workspace missing from the rules table is a violation", () => {
    const unknown: Workspace = { dir: "packages/new", name: "@zihaf/new", dependencies: [] };
    expect(rulesOf([], [...ALL, unknown])).toEqual([null]);
  });

  test("an external package is allowed in an application", () => {
    expect(rulesOf([src("apps/worker/src/api.ts", ["hono", "zod"])])).toEqual([]);
  });
});
