// SPDX-License-Identifier: GPL-2.0-only
// The published JSON Schema (INT-02): every registered schema under
// `$defs`, references between them as `#/$defs/<name>`. Written to
// packages/engine/schema/zihaf.schema.json by apps/worker/scripts/build-schema.ts.

import { ENGINE_VERSION } from "@zihaf/engine";
import * as z from "zod";
import { registry } from "./schemas.ts";

export function jsonSchema(): Record<string, unknown> {
  const { schemas } = z.toJSONSchema(registry, { uri: (id) => `#/$defs/${id}` });
  const defs = Object.fromEntries(
    Object.entries(schemas)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([id, s]) => {
        const { $schema: _s, $id: _i, ...rest } = s;
        return [id, rest];
      }),
  );
  return {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    $id: `urn:zihaf:schema:${ENGINE_VERSION}`,
    title: "Zihaf operation inputs and results",
    description:
      "Generated from the Zod schemas in apps/worker (ADR-021); the human-readable form is docs/reference/a-result-schema.md.",
    $defs: defs,
  };
}

/** The file's text: two-space JSON and a final newline. */
export const jsonSchemaText = (): string => `${JSON.stringify(jsonSchema(), null, 2)}\n`;
