// SPDX-License-Identifier: GPL-2.0-only
// The shape of /metres.json, the public metre catalogue (INT-07, FR-AGT-01).
// apps/worker/scripts/build-schema.ts writes its JSON Schema, which the site's
// build checks the file against before it ships it.
import { METRE_FREQUENCIES, METRE_GROUPS, METRE_VARIANTS } from "@zihaf/engine";
import * as z from "zod";

/** Goes up by one when a field is removed or changes meaning; a new optional field keeps it. */
export const METRES_CONTRACT = 1;

const id = z.string().regex(/^[a-z0-9-]+$/);
const name = z.string().min(1);

export const MetresFile = z.strictObject({
  schema: z.url(),
  contract: z.literal(METRES_CONTRACT),
  catalogue: z.strictObject({
    sha256: z.string().regex(/^[0-9a-f]{64}$/),
    format: z.int().positive(),
  }),
  licence: z.literal("GPL-2.0-only"),
  source: z.url(),
  notation: z.strictObject({
    long: z.literal("="),
    short: z.literal("-"),
    longOrTwoShorts: z.literal("(=)"),
    footSeparator: z.literal("/"),
    caesura: z.literal("+"),
  }),
  feet: z
    .array(
      z.strictObject({
        id,
        nameUr: name,
        nameEn: name,
        pattern: z.string().regex(/^(?:[-=]|\(=\))+$/),
      }),
    )
    .min(1),
  metres: z
    .array(
      z.strictObject({
        id,
        nameUr: name,
        nameEn: name,
        aliases: z.array(name),
        group: z.enum(METRE_GROUPS),
        family: id,
        zihafat: z.array(name),
        frequency: z.enum(METRE_FREQUENCIES),
        feet: z.array(id).min(1),
        pattern: z.string().regex(/^(?:[-=/+]|\(=\))+$/),
        caesura: z.array(z.int().positive()),
        variants: z.array(z.enum(METRE_VARIANTS)),
      }),
    )
    .min(1),
});
