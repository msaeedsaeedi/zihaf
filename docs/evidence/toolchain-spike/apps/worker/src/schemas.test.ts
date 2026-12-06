import { expect, test } from "bun:test";
import { scan } from "@zihaf/engine";
import { scanInput, scanJsonSchema } from "./schemas.ts";

test("valid input parses and runs", () => {
  const input = scanInput.parse({ words: [[{ weights: ["="], cost: 0 }]], patterns: ["="] });
  expect(scan.run(input).matches).toEqual([0]);
});

test("API ceiling rejects islahBudget 3, never lowers it silently", () => {
  expect(
    scanInput.safeParse({ words: [[{ weights: ["="], cost: 0 }]], patterns: ["="], islahBudget: 3 })
      .success,
  ).toBe(false);
});

test("JSON Schema is generated", () => {
  expect(scanJsonSchema.type).toBe("object");
});
