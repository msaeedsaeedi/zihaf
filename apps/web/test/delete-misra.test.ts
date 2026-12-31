// SPDX-License-Identifier: GPL-2.0-only
// A misra taken out of the verse (#142): the spaces between shers stay single.
import { describe, expect, test } from "bun:test";
import { withoutLine } from "../src/taqti/model.ts";

describe("#142: a misra is deleted", () => {
  test("the others stay as they are", () => {
    expect(withoutLine(["a", "b", "c"], 1)).toEqual(["a", "c"]);
    expect(withoutLine(["a", "", "b", "c"], 2)).toEqual(["a", "", "c"]);
  });
  test("with the last misra of a sher, one of its two spaces goes", () => {
    expect(withoutLine(["a", "", "b", "", "c"], 2)).toEqual(["a", "", "c"]);
  });
  test("no space is left at either end", () => {
    expect(withoutLine(["a", "", "b"], 0)).toEqual(["b"]);
    expect(withoutLine(["a", "", "b"], 2)).toEqual(["a"]);
  });
  test("the only misra leaves an empty one, and a line that is not there changes nothing", () => {
    expect(withoutLine(["a"], 0)).toEqual([""]);
    expect(withoutLine(["a", "b"], -1)).toEqual(["a", "b"]);
    expect(withoutLine(["a", "b"], 2)).toEqual(["a", "b"]);
  });
});
