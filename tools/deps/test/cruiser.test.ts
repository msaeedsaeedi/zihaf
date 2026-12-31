// SPDX-License-Identifier: GPL-2.0-only
// Runs the real dependency-cruiser, with the configuration this repository
// uses, over a small repository on disk. Each rule has an import that breaks
// it and the nearest legal one, so a rule that never matches fails here, and
// so does one that matches too much.

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { runCruiser } from "../src/cruiser.ts";

/** Workspaces of the sample: folder, and the files its exports name. */
const WORKSPACES: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  "packages/engine": { ".": "./src/index.ts", "./internal": "./src/internal.ts" },
  "packages/data": { "./lexicon": "./src/lexicon.ts" },
  "apps/web": { "./perf": "./src/perf.ts" },
  "apps/worker": { "./report": "./src/report.ts", "./app": "./src/app.ts" },
  "apps/cli": { ".": "./src/main.ts" },
  "tools/review": { ".": "./src/print.ts" },
  docs: { "./docker": "./scripts/docker.ts" },
  research: { ".": "./scripts/pdf.ts" },
};

const TYPE = "export type T = 1;\nexport const x = 1;\n";

/** Files that break a rule, with the rule each one must be reported under. */
const BAD: Readonly<Record<string, readonly [source: string, rule: string]>> = {
  // Rule 1.
  "packages/engine/src/bad-npm.ts": ['import "left-pad";', "rule-1-npm"],
  "packages/engine/src/bad-npm-dist.ts": ['import "has-dist";', "rule-1-npm"],
  "packages/engine/src/bad-npm-test-only.ts": ['import "fast-check";', "rule-1-npm"],
  "packages/engine/src/bad-node.ts": ['import "node:fs";', "rule-1-runtime"],
  "packages/engine/src/bad-bun.ts": ['import "bun";', "rule-1-runtime"],
  "packages/engine/src/bad-bun-test.ts": ['import "bun:test";', "rule-1-runtime"],
  "packages/engine/src/bad-data.ts": ['import "@zihaf/data/lexicon";', "rule-1"],
  "packages/engine/src/kernel/bad-shell.ts": ['import "../text.ts";', "rule-1-kernel"],
  "packages/engine/src/kernel/bad-name.ts": ['import "@zihaf/engine";', "rule-1-kernel"],
  "packages/engine/test/bad-data.test.ts": ['import "@zihaf/data/lexicon";', "rule-1"],
  "packages/engine/test/bad-npm.test.ts": ['import "left-pad";', "rule-1-npm"],
  // Rule 2.
  "packages/data/src/bad-npm.ts": ['import "left-pad";', "rule-2-npm"],
  "packages/data/src/bad-npm-test-only.ts": ['import "fast-check";', "rule-2-npm"],
  "packages/data/src/bad-docs.ts": ['import "@zihaf/docs/docker";', "rule-2"],
  "packages/data/src/bad-tool.ts": ['import "@zihaf/review";', "rule-2"],
  // Rule 3, in every form an import can take.
  "apps/web/src/bad-report.ts": ['import "@zihaf/worker/report";', "rule-3-exception"],
  "apps/web/src/bad-app.ts": ['import "@zihaf/worker/app";', "rule-3"],
  "apps/web/test/bad-app.test.ts": ['import "@zihaf/worker/app";', "rule-3"],
  "apps/cli/test/bad-report.test.ts": ['import "@zihaf/worker/report";', "rule-3-exception"],
  "apps/worker/src/bad-cli.ts": ['import "@zihaf/cli";', "rule-3"],
  "apps/cli/src/bad-tool.ts": ['import "@zihaf/review";', "rule-3"],
  "apps/web/src/bad-dynamic.ts": ['export const m = import("@zihaf/worker/app");', "rule-3"],
  "apps/web/src/bad-reexport.ts": ['export { x } from "@zihaf/worker/app";', "rule-3"],
  "apps/web/src/bad-star.ts": ['export * from "@zihaf/worker/app";', "rule-3"],
  "apps/web/src/bad-require.ts": ['require("@zihaf/worker/app");', "rule-3"],
  "apps/web/src/bad-equals.ts": [
    'import a = require("@zihaf/worker/app"); export { a };',
    "rule-3",
  ],
  "apps/web/src/bad-common.cjs": ['require("@zihaf/worker/app");', "rule-3"],
  "apps/web/src/bad-type.ts": ['import type { T } from "@zihaf/worker/app";', "rule-3"],
  "apps/web/src/bad-type-inline.ts": ['export let t: import("@zihaf/worker/app").T;', "rule-3"],
  "apps/web/src/bad-type-midline.ts": [
    'const a = 1; import type { T } from "@zihaf/worker/app"; export { a };',
    "rule-3",
  ],
  "apps/web/src/bad-island.tsx": ['import "@zihaf/worker/app";', "rule-3"],
  // Rule 4.
  "tools/review/src/bad-web.ts": ['import "@zihaf/web/perf";', "rule-4"],
  // Rule 5.
  "packages/engine/src/bad-self.ts": ['import "@zihaf/engine/internal";', "rule-5-internal"],
  "packages/engine/src/bad-self-type.ts": [
    'import type { x } from "@zihaf/engine/internal";',
    "rule-5-internal",
  ],
  "apps/cli/src/bad-internal.ts": ['import "@zihaf/engine/internal";', "rule-5-internal"],
  "packages/data/src/artefacts.ts": ['import "@zihaf/engine/internal";', "rule-5-internal"],
  // Rule 6.
  "research/scripts/bad-engine.ts": ['import "@zihaf/engine";', "rule-6"],
  "docs/scripts/bad-engine.ts": ['import "@zihaf/engine";', "rule-6"],
  // By name, and resolvable.
  "tools/review/src/bad-relative.ts": [
    'import "../../../packages/data/src/lexicon.ts";',
    "by-name",
  ],
  "apps/web/src/bad-outside.ts": ['import "../../../outside.ts";', "by-name"],
  "apps/web/src/bad-unknown.ts": ['import "@zihaf/nope";', "resolvable"],
  "apps/web/src/bad-virtual.ts": ['import "virtual:nope";', "resolvable"],
  "apps/web/src/bad-export.ts": ['import "@zihaf/worker/secret";', "resolvable"],
};

/** The nearest legal imports. None may be reported. */
const GOOD: Readonly<Record<string, string>> = {
  "packages/engine/src/index.ts": 'import "./kernel/index.ts";\nexport const x = 1;\n',
  "packages/engine/src/internal.ts": 'export * from "./index.ts";\n',
  "packages/engine/src/text.ts": TYPE,
  "packages/engine/src/kernel/index.ts": 'import "./bits.ts";\n',
  "packages/engine/src/kernel/bits.ts": TYPE,
  "packages/engine/test/ok.test.ts":
    'import "bun:test";\nimport "fast-check";\nimport "node:fs";\nimport "../src/kernel/bits.ts";\n',
  "packages/data/src/lexicon.ts": 'import "@zihaf/engine";\nimport "node:fs";\nimport "bun";\n',
  "packages/data/test/ok.test.ts": 'import "fast-check";\n',
  "apps/web/src/perf.ts":
    'import "@zihaf/engine";\nimport "@zihaf/data/lexicon";\nimport "left-pad";\n',
  "apps/web/src/feet.ts": 'import "virtual:zihaf-metre-feet";\n',
  "apps/web/src/quoted.ts":
    '// import "@zihaf/worker/app";\nexport const s = \'import "@zihaf/worker/app"\';\n',
  "apps/web/test/report-payload.test.ts": 'import "@zihaf/worker/report";\n',
  "apps/worker/src/report.ts": TYPE,
  "apps/worker/src/app.ts": `import "./report.ts";\n${TYPE}`,
  "apps/worker/test/report.test.ts": 'import "../src/report.ts";\n',
  "apps/cli/src/main.ts": 'import "@zihaf/data/lexicon";\n',
  "tools/review/src/print.ts": 'import "@zihaf/data/lexicon";\nimport "@zihaf/engine";\n',
  "apps/cli/test/ok.test.ts": 'import "@zihaf/engine/internal";\n',
  "packages/data/src/eval.ts": 'import "@zihaf/engine/internal";\n',
  "docs/scripts/docker.ts": TYPE,
  "research/scripts/pdf.ts": 'import "@zihaf/docs/docker";\n',
  // Not source: build output, and the committed evidence.
  "apps/web/dist/out.js": 'import "@zihaf/worker/app";\n',
  "docs/evidence/spike/main.ts": 'import "@zihaf/engine";\n',
  "outside.ts": TYPE,
};

let root = "";
let result: ReturnType<typeof runCruiser>;

async function put(path: string, text: string): Promise<void> {
  await mkdir(dirname(join(root, path)), { recursive: true });
  await writeFile(join(root, path), text);
}

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "zihaf-cruise-"));
  await put("package.json", JSON.stringify({ name: "sample", private: true }));
  for (const [dir, exports] of Object.entries(WORKSPACES)) {
    const name = `@zihaf/${dir.split("/").at(-1)}`;
    await put(`${dir}/package.json`, JSON.stringify({ name, type: "module", exports }));
    await mkdir(join(root, "node_modules/@zihaf"), { recursive: true });
    await symlink(join(root, dir), join(root, "node_modules", name));
  }
  // The published code of a package often sits in a folder called dist.
  for (const [name, main] of [
    ["left-pad", "index.js"],
    ["fast-check", "index.js"],
    ["has-dist", "dist/index.js"],
  ] as const) {
    await put(`node_modules/${name}/package.json`, JSON.stringify({ name, main }));
    await put(`node_modules/${name}/${main}`, "module.exports = 1;\n");
  }
  for (const [path, text] of Object.entries(GOOD)) await put(path, text);
  for (const [path, [text]] of Object.entries(BAD)) await put(path, `${text}\n`);
  result = runCruiser(root, Object.keys(WORKSPACES));
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

describe("dependency-cruiser with the rules of §5", () => {
  for (const [path, [text, rule]] of Object.entries(BAD)) {
    test(`${rule}: refuses ${text} in ${path}`, () => {
      expect(result.violations.filter((v) => v.file === path).map((v) => v.rule)).toEqual([rule]);
    });
  }

  for (const path of Object.keys(GOOD)) {
    test(`allows every import of ${path}`, () => {
      expect(result.violations.filter((v) => v.file === path)).toEqual([]);
    });
  }

  test("reads the source files, and neither build output nor evidence", () => {
    expect(result.files).toContain("apps/web/src/bad-app.ts");
    expect(result.files).not.toContain("apps/web/dist/out.js");
    expect(result.files).not.toContain("docs/evidence/spike/main.ts");
  });

  test("a run that cannot start is an error, not a pass", () => {
    expect(() => runCruiser(root, ["packages/missing"])).toThrow("dependency-cruiser");
  });
});
