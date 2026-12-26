// SPDX-License-Identifier: GPL-2.0-only
// The published JSON Schema (INT-02): every registered schema under
// `$defs`, references between them as `#/$defs/<name>`. Written to
// packages/engine/schema/zihaf.schema.json by apps/worker/scripts/build-schema.ts.

import { ENGINE_VERSION } from "@zihaf/engine";
import * as z from "zod";
import { MetresFile } from "./metres-file.ts";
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

/** The JSON Schema of /metres.json (INT-07), written to packages/engine/schema/metres.schema.json. */
export function metresSchema(): Record<string, unknown> {
  const { $schema, ...rest } = z.toJSONSchema(MetresFile);
  return {
    $schema,
    title: "Zihaf metre catalogue (/metres.json)",
    description:
      "Generated from the Zod schema in apps/worker/src/metres-file.ts. The fields are described in docs/reference/c-interface-reference.md.",
    ...rest,
  };
}

const textOf = (schema: Record<string, unknown>): string => `${JSON.stringify(schema, null, 2)}\n`;
/** The files' texts: two-space JSON and a final newline. */
export const jsonSchemaText = (): string => textOf(jsonSchema());
export const metresSchemaText = (): string => textOf(metresSchema());
