// SPDX-License-Identifier: GPL-2.0-only
// Writes the published JSON Schema (INT-02, ADR-021) from the Zod schemas
// in apps/worker. apps/worker/test/schemas.test.ts fails when the
// committed file is out of date.
//
//   bun tools/schema/build.ts

import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { jsonSchemaText } from "../../apps/worker/src/json-schema.ts";

const out = join(import.meta.dir, "..", "..", "packages", "engine", "schema", "zihaf.schema.json");
writeFileSync(out, jsonSchemaText());
console.log(`wrote ${out}`);
