// SPDX-License-Identifier: GPL-2.0-only
// Tests for the scanner: import extraction, and the whole check run over a
// small repository on disk that breaks a rule, and over this repository,
// which must pass.

import { describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { extractImports, scanRepository } from "../src/scan.ts";

const REPO = resolve(import.meta.dir, "../../..");

describe("extractImports", () => {
  test("finds static, type-only, re-export, side-effect and dynamic imports", () => {
    const text = [
      'import a from "@zihaf/engine";',
      'import type { B } from "@zihaf/data/lexicon";',
      'export { c } from "@zihaf/web";',
      'import "reflect-metadata";',
      'const d = await import("@zihaf/worker/report");',
      "const e = await import(`@zihaf/cli`);",
    ].join("\n");
    expect(extractImports(text, "x.ts").map((i) => i.specifier)).toEqual([
      "@zihaf/engine",
      "@zihaf/data/lexicon",
      "@zihaf/web",
      "reflect-metadata",
      "@zihaf/worker/report",
      "@zihaf/cli",
    ]);
  });

  test("reports the line of the module specifier, also in a multi-line import", () => {
    const text = ["const x = 1;", "import {", "  a,", "  b,", '} from "@zihaf/web";'].join("\n");
    expect(extractImports(text, "x.ts")).toEqual([{ specifier: "@zihaf/web", line: 5 }]);
  });

  test("returns relative specifiers as written", () => {
    expect(extractImports('import x from "../../worker/src/schemas.ts";', "x.ts")).toEqual([
      { specifier: "../../worker/src/schemas.ts", line: 1 },
    ]);
  });

  test("finds no import in plain code", () => {
    expect(extractImports("const importance = 2;\nconst y = fromThere;", "x.ts")).toEqual([]);
  });

  test("ignores an import quoted inside a string or a comment in TypeScript", () => {
    const text = [
      '// import z from "@zihaf/cli";',
      "const s = 'import type { F } from \"@zihaf/fake\"';",
      'const t = `import("@zihaf/also-fake")`;',
    ].join("\n");
    expect(extractImports(text, "x.ts")).toEqual([]);
  });

  test("reads the import statements of an Astro frontmatter", () => {
    const text = '---\nimport Base from "@zihaf/web/layout";\n---\n<Base />';
    expect(extractImports(text, "page.astro")).toEqual([
      { specifier: "@zihaf/web/layout", line: 2 },
    ]);
  });
});

async function writeTree(root: string, files: Record<string, string>): Promise<void> {
  for (const [path, body] of Object.entries(files)) {
    await mkdir(dirname(join(root, path)), { recursive: true });
    await writeFile(join(root, path), body);
  }
}

const MANIFEST = (name: string, deps: Record<string, string> = {}): string =>
  JSON.stringify({ name, private: true, dependencies: deps });

describe("scanRepository on a repository on disk", () => {
  test("rule 1 and rule 3: a broken import and a broken manifest are reported with their file", async () => {
    const root = await mkdtemp(join(tmpdir(), "zihaf-deps-"));
    try {
      await writeTree(root, {
        "package.json": JSON.stringify({ workspaces: ["packages/*", "apps/*"] }),
        "packages/engine/package.json": MANIFEST("@zihaf/engine"),
        "packages/engine/src/index.ts": 'import fc from "fast-check";\nexport const x = fc;\n',
        "apps/web/package.json": MANIFEST("@zihaf/web", { "@zihaf/worker": "workspace:*" }),
        "apps/web/src/main.ts": "export const ok = 1;\n",
        "apps/worker/package.json": MANIFEST("@zihaf/worker"),
        "apps/worker/src/schemas.ts": "export const s = 1;\n",
      });
      const { violations } = await scanRepository(root);
      expect(violations.map((v) => `${v.file}:${v.line ?? ""}:${v.rule}`).sort()).toEqual([
        "apps/web/package.json::3",
        "packages/engine/src/index.ts:1:1",
      ]);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  test("a package.json that does not parse fails the check, it is not skipped", async () => {
    const root = await mkdtemp(join(tmpdir(), "zihaf-deps-"));
    try {
      await writeTree(root, {
        "package.json": JSON.stringify({ workspaces: ["packages/*"] }),
        "packages/engine/package.json": "{ not json",
        "packages/engine/src/index.ts": "export const x = 1;\n",
      });
      const outcome = await scanRepository(root).then(
        () => "passed",
        (error: unknown) => (error instanceof SyntaxError ? "rejected" : "other error"),
      );
      expect(outcome).toBe("rejected");
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  test("skips build output and nested projects", async () => {
    const root = await mkdtemp(join(tmpdir(), "zihaf-deps-"));
    try {
      await writeTree(root, {
        "package.json": JSON.stringify({ workspaces: ["packages/*"] }),
        "packages/engine/package.json": MANIFEST("@zihaf/engine"),
        "packages/engine/src/index.ts": "export const x = 1;\n",
        "packages/engine/dist/index.js": 'import fc from "fast-check";\n',
        "packages/engine/node_modules/x/index.js": 'import fc from "fast-check";\n',
        "packages/engine/spike/package.json": MANIFEST("spike"),
        "packages/engine/spike/index.ts": 'import fc from "fast-check";\n',
      });
      const { violations, files } = await scanRepository(root);
      expect(violations).toEqual([]);
      expect(files).toBe(1);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});

describe("scanRepository on this repository", () => {
  test("the repository follows §5: no violations, and files were scanned", async () => {
    const { violations, workspaces, files } = await scanRepository(REPO);
    expect(violations.map((v) => `${v.file}:${v.line ?? ""} ${v.message}`)).toEqual([]);
    expect(workspaces).toBeGreaterThan(5);
    expect(files).toBeGreaterThan(100);
  });
});
