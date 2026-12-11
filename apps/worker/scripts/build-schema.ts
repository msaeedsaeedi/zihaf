// SPDX-License-Identifier: GPL-2.0-only
// Writes the published JSON Schema (INT-02, ADR-021) from the Zod schemas
// in this package. apps/worker/test/schemas.test.ts fails when the
// committed file is out of date.
//
//   bun run --cwd apps/worker schema

import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { jsonSchemaText } from "../src/json-schema.ts";

const root = join(import.meta.dir, "..", "..", "..");
const file = join("packages", "engine", "schema", "zihaf.schema.json");
writeFileSync(join(root, file), jsonSchemaText());
// The committed file is in the repository's format, so the format check
// passes. oxfmt is given the path relative to the root: it skips an absolute
// path without a word.
const fmt = Bun.spawnSync(["bun", "x", "oxfmt", file], {
  cwd: root,
  stdout: "ignore",
  stderr: "inherit",
});
if (fmt.exitCode !== 0) process.exit(fmt.exitCode ?? 1);
console.log(`wrote ${file}`);
