// SPDX-License-Identifier: GPL-2.0-only
// Writes the published JSON Schemas (INT-02, INT-07, ADR-021) from the Zod
// schemas in this package. apps/worker/test/schemas.test.ts fails when a
// committed file is out of date.
//
//   bun run --cwd apps/worker schema

import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { jsonSchemaText, metresSchemaText } from "../src/json-schema.ts";

const root = join(import.meta.dir, "..", "..", "..");
const dir = join("packages", "engine", "schema");
const files = [join(dir, "zihaf.schema.json"), join(dir, "metres.schema.json")] as const;
writeFileSync(join(root, files[0]), jsonSchemaText());
writeFileSync(join(root, files[1]), metresSchemaText());
// The committed files are in the repository's format, so the format check
// passes. oxfmt is given the paths relative to the root: it skips an absolute
// path without a word.
const fmt = Bun.spawnSync(["bun", "x", "oxfmt", ...files], {
  cwd: root,
  stdout: "ignore",
  stderr: "inherit",
});
if (fmt.exitCode !== 0) process.exit(fmt.exitCode ?? 1);
console.log(`wrote ${files.join(", ")}`);
