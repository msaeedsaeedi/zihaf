// Runs under Node's own type stripping: proves the sources need no build (erasable syntax only).
import { test } from "node:test";
import assert from "node:assert/strict";
import { matchFast } from "./match.ts";

void test("runs unchanged in Node", () => {
  assert.deepEqual(matchFast([[{ weights: ["="], cost: 0 }]], ["=", "-"]), [0]);
});
