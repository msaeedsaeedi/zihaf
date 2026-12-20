// SPDX-License-Identifier: GPL-2.0-only
// `bun run lint:deps`: checks every workspace of this repository against the
// dependency rules of architecture §5, and exits 1 on any violation.

import { resolve } from "node:path";
import { scanRepository } from "./scan.ts";

const root = resolve(import.meta.dir, "../../..");
const { violations, workspaces, files } = await scanRepository(root);

if (violations.length > 0) {
  for (const v of violations) {
    console.error(`${v.file}${v.line === undefined ? "" : `:${v.line}`}: ${v.message} [${v.rule}]`);
  }
  console.error(`\n${violations.length} dependency rule violation(s) in ${workspaces} workspaces`);
  process.exit(1);
}

console.log(`dependency rules hold: ${workspaces} workspaces, ${files.length} source files`);
