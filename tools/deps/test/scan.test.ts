// SPDX-License-Identifier: GPL-2.0-only
// Tests for the whole check: the imports of Astro files, both parts run over a
// small repository on disk, and over this repository, which must pass.

import { describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { extractImports, scanRepository } from "../src/scan.ts";

const REPO = resolve(import.meta.dir, "../../..");

describe("extractImports", () => {
  test("finds every form of import in an Astro file, with its line", () => {
    const text = [
      "---",
      'import a from "@zihaf/engine";',
      "const b = 1; import type { C } from '@zihaf/data/lexicon';",
      'export { d } from "@zihaf/web";',
      "import {",
      "  e,",
      '} from "./e.ts";',
      "let f: import('@zihaf/worker/app').T;",
      "---",
      "<script>",
      '  import "reflect-metadata";',
      "  await import(`@zihaf/cli`);",
      '  require("left-pad");',
      "</script>",
    ].join("\n");
    expect(extractImports(text)).toEqual([
      { specifier: "@zihaf/engine", line: 2 },
      { specifier: "@zihaf/data/lexicon", line: 3 },
      { specifier: "@zihaf/web", line: 4 },
      { specifier: "./e.ts", line: 7 },
      { specifier: "@zihaf/worker/app", line: 8 },
      { specifier: "reflect-metadata", line: 11 },
      { specifier: "@zihaf/cli", line: 12 },
      { specifier: "left-pad", line: 13 },
    ]);
  });

  test("finds no import in plain code or text", () => {
    expect(extractImports("const importance = 2;\n<p>from there</p>")).toEqual([]);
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
  test("§5: a broken TypeScript import, Astro import and manifest are all reported", async () => {
    const root = await mkdtemp(join(tmpdir(), "zihaf-deps-"));
    try {
      await writeTree(root, {
        "package.json": JSON.stringify({ workspaces: ["packages/*", "apps/*"] }),
        "packages/engine/package.json": MANIFEST("@zihaf/engine"),
        "packages/engine/src/index.ts": 'import "node:fs";\n',
        "apps/web/src/index.astro": '---\nimport "@zihaf/worker";\n---\n',
        "apps/web/package.json": MANIFEST("@zihaf/web", { "@zihaf/worker": "workspace:*" }),
        "apps/web/src/main.ts": "export const ok = 1;\n",
        "apps/worker/package.json": MANIFEST("@zihaf/worker"),
        "apps/worker/src/schemas.ts": "export const s = 1;\n",
      });
      const { violations } = await scanRepository(root);
      expect(violations.map((v) => `${v.file}:${v.line ?? ""}:${v.rule}`).sort()).toEqual([
        "apps/web/package.json::rule-3",
        "apps/web/src/index.astro:2:rule-3",
        "packages/engine/src/index.ts::rule-1-runtime",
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

  test("skips the Astro files of build output and evidence, not of a nested project", async () => {
    const root = await mkdtemp(join(tmpdir(), "zihaf-deps-"));
    const bad = '---\nimport "@zihaf/nope";\n---\n';
    try {
      await writeTree(root, {
        "package.json": JSON.stringify({ workspaces: ["apps/*", "docs"] }),
        "apps/web/package.json": MANIFEST("@zihaf/web"),
        "apps/web/src/index.astro": "<p>ok</p>\n",
        "apps/web/dist/x.astro": bad,
        "apps/web/node_modules/x/x.astro": bad,
        "apps/web/nested/package.json": MANIFEST("nested"),
        "apps/web/nested/x.astro": bad,
        "docs/package.json": MANIFEST("@zihaf/docs"),
        "docs/evidence/spike/x.astro": bad,
      });
      const { violations, files } = await scanRepository(root);
      expect(violations.map((v) => v.file)).toEqual(["apps/web/nested/x.astro"]);
      expect(files.toSorted()).toEqual(["apps/web/nested/x.astro", "apps/web/src/index.astro"]);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});

test("a run that reads no source file is an error, not a pass", async () => {
  const root = await mkdtemp(join(tmpdir(), "zihaf-deps-"));
  try {
    await writeTree(root, {
      "package.json": JSON.stringify({ workspaces: ["packages/*"] }),
      "packages/engine/package.json": MANIFEST("@zihaf/engine"),
    });
    const outcome = await scanRepository(root).then(
      () => "passed",
      (error: unknown) => String(error),
    );
    expect(outcome).toContain("no source file");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

describe("scanRepository on this repository", () => {
  test("the repository follows §5: no violations, and files were scanned", async () => {
    const { violations, workspaces, files } = await scanRepository(REPO);
    expect(violations.map((v) => `${v.file}:${v.line ?? ""} ${v.message}`)).toEqual([]);
    expect(workspaces).toBeGreaterThan(5);
    // One file of each kind that a package here has.
    for (const file of [
      "packages/engine/src/index.ts",
      "apps/web/src/layouts/Base.astro",
      "apps/web/astro.config.ts",
      "tools/review/src/print.ts",
      "docs/scripts/docker.ts",
    ]) {
      expect(files).toContain(file);
    }
  });
});
