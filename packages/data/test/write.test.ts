// SPDX-License-Identifier: GPL-2.0-only
// The data scripts' output helpers: a failed run leaves committed files as
// they were (review finding F-1, F-12), and reports serialise safely (F-13).

import { afterEach, describe, expect, test } from "bun:test";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { count, tsvTable, writeAll } from "../src/write.ts";

let dir = "";
afterEach(async () => {
  if (dir) await rm(dir, { recursive: true, force: true });
  dir = "";
});
const setup = async (files: Record<string, string>): Promise<void> => {
  dir = await mkdtemp(join(tmpdir(), "zihaf-write-"));
  for (const [f, t] of Object.entries(files)) await Bun.write(join(dir, f), t);
};
const snapshot = async (): Promise<Record<string, string>> => {
  const out: Record<string, string> = {};
  for (const f of (await readdir(dir)).sort()) out[f] = await Bun.file(join(dir, f)).text();
  return out;
};

describe("writeAll", () => {
  test("replaces, adds, and removes only stale files matching the pattern", async () => {
    await setup({ "u0627.tsv": "old a\n", "u0628.tsv": "old b\n", "notes.md": "keep\n" });
    await writeAll(
      dir,
      new Map([
        ["u0627.tsv", "new a\n"],
        ["u062A.tsv", "new t\n"],
      ]),
      /^u[0-9A-F]{4,6}\.tsv$/,
    );
    expect(await snapshot()).toEqual({
      "notes.md": "keep\n",
      "u0627.tsv": "new a\n",
      "u062A.tsv": "new t\n",
    });
  });

  test("a failed write leaves every file as it was and no temporaries", async () => {
    await setup({ "u0627.tsv": "old a\n", "u0628.tsv": "old b\n" });
    const before = await snapshot();
    // The second path cannot be written (NUL in a file name).
    const failed = await writeAll(
      dir,
      new Map([
        ["u0627.tsv", "new a\n"],
        ["bad\0.tsv", "x\n"],
      ]),
      /^u[0-9A-F]{4,6}\.tsv$/,
    ).then(
      () => false,
      () => true,
    );
    expect(failed).toBe(true);
    expect(await snapshot()).toEqual(before);
  });
});

describe("tsvTable and count", () => {
  test("exact output, and control characters fail", () => {
    expect(tsvTable(["id", "note"], [["m:1", "a b"]])).toBe("id\tnote\nm:1\ta b\n");
    for (const c of ["a\tb", "a\nb", "a\rb", "a\0b"])
      expect(() => tsvTable(["id", "note"], [["m:1", c]])).toThrow(/row 1 cell/);
    expect(() => tsvTable(["i\td"], [])).toThrow(/row 0 cell/);
  });

  test("count groups thousands independently of locale", () => {
    expect([0, 7, 999, 1000, 95_599, 1_234_567].map(count)).toEqual([
      "0",
      "7",
      "999",
      "1,000",
      "95,599",
      "1,234,567",
    ]);
  });
});
