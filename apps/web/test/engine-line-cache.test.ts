// SPDX-License-Identifier: GPL-2.0-only
// FR-TAQ-04: the line cache keys a result by line and configuration and
// forgets the least recently used line first.
import { expect, test } from "bun:test";
import type { LineResult } from "@zihaf/engine";
import { createLineCache } from "../src/engine/line-cache.ts";

const result = (input: string) => ({ input }) as unknown as LineResult;

test("a result is found by its text and configuration only", () => {
  const c = createLineCache(10);
  c.set("cfgA", "line", result("A"));
  expect(c.get("cfgA", "line")?.input).toBe("A");
  expect(c.get("cfgB", "line")).toBeUndefined();
  expect(c.get("cfgA", "line ")).toBeUndefined();
  // A key that would collide if the parts were joined without a separator.
  c.set("cfg", "Aline", result("B"));
  expect(c.get("cfgA", "line")?.input).toBe("A");
});

test("the least recently used line goes first", () => {
  const c = createLineCache(2);
  c.set("k", "a", result("a"));
  c.set("k", "b", result("b"));
  c.get("k", "a");
  c.set("k", "c", result("c"));
  expect(c.size).toBe(2);
  expect(c.get("k", "b")).toBeUndefined();
  expect(c.get("k", "a")?.input).toBe("a");
  expect(c.get("k", "c")?.input).toBe("c");
});

test("setting a line again replaces it without growing", () => {
  const c = createLineCache(2);
  c.set("k", "a", result("1"));
  c.set("k", "a", result("2"));
  expect(c.size).toBe(1);
  expect(c.get("k", "a")?.input).toBe("2");
});
