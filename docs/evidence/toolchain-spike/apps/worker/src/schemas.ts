// The worker's half of the registry (ADR-021, amended): Zod schemas for
// untrusted input, checked against the engine's types.
import { scan, type ScanInput } from "@zihaf/engine";
import { z } from "zod";

const weight = z.enum(["=", "-", "x"]);
const reading = z
  .object({ weights: z.array(weight).min(1).readonly(), cost: z.number().int().nonnegative() })
  .readonly();

export const scanInput = z
  .object({
    words: z.array(z.array(reading).min(1).readonly()).min(1).max(120).readonly(),
    patterns: z
      .array(z.string().regex(/^[=-]+$/))
      .min(1)
      .readonly(),
    islahBudget: z.number().int().min(0).max(scan.ceilings.api.islahBudget).optional(),
  })
  .readonly();

// Type test: the schema's output must be assignable to the engine's input, and back.
type Parsed = z.output<typeof scanInput>;
type Assert<T extends true> = T;
export type SchemaMatchesEngine = Assert<
  Parsed extends ScanInput ? (ScanInput extends Parsed ? true : false) : false
>;

export const scanJsonSchema = z.toJSONSchema(scanInput);
