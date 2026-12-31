// SPDX-License-Identifier: GPL-2.0-only
// WP-ENG-06: the Hindi and zamzama machines (R-MTR-020) against the legacy
// oracle. The fixture (packages/engine/test/fixtures/metre.jsonl, mode
// `metre`) lists one result per accepted expansion of a reading path, with
// metres from 141 up. Legacy's compressList garbles those results' codes and
// refs (codeTree.cs:186–239), so a line is compared by how many times each
// Hindi and zamzama metre is found.

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  crossWordParity,
  LegacyFault,
  type LegacyWord,
  matchHindiParity,
  parityLattice,
} from "@zihaf/engine/internal";

const ROOT = join(import.meta.dir, "..", "..", "..");
interface Case {
  readonly in: string;
  readonly results?: { meters: number[] }[];
  readonly error?: string;
}
const cases: Case[] = readFileSync(
  join(ROOT, "packages", "engine", "test", "fixtures", "metre.jsonl"),
  "utf8",
)
  .replace(/\n$/, "")
  .split("\n")
  .map((l) => JSON.parse(l) as Case);

function parse(line: string): LegacyWord[] {
  return line.split("\t").map((field) => {
    const [word = "", length = "", ids = "", codes = ""] = field.split("|");
    return {
      word,
      length: Number(length),
      ids: ids === "" ? [] : ids.split(",").map(Number),
      readings: codes.split(",").map((code) => ({ code, rules: [] })),
    };
  });
}

const counts = (m: ReadonlyMap<number, number>): string =>
  [...m]
    .sort(([a], [b]) => a - b)
    .map(([k, n]) => `${k}×${n}`)
    .join(" ");

describe("R-MTR-020: Hindi and zamzama machines, parity with the oracle", () => {
  test("every line finds each Hindi and zamzama metre as often as legacy", () => {
    const bad: string[] = [];
    let lines = 0;
    for (const c of cases) {
      if (c.error !== undefined) continue;
      const legacy = new Map<number, number>();
      for (const r of c.results ?? [])
        for (const m of r.meters) if (m >= 141) legacy.set(m, (legacy.get(m) ?? 0) + 1);
      let got: Map<number, number>;
      try {
        got = matchHindiParity(parityLattice(crossWordParity(parse(c.in))));
      } catch (e) {
        if (!(e instanceof LegacyFault)) throw e;
        bad.push(`${c.in}\n  engine ${e.exception}\n  legacy no exception`);
        continue;
      }
      if (legacy.size > 0) lines++;
      if (counts(got) !== counts(legacy))
        bad.push(`${c.in}\n  engine ${counts(got)}\n  legacy ${counts(legacy)}`);
    }
    expect(bad.slice(0, 5)).toEqual([]);
    console.log(`${lines} lines with a Hindi or zamzama match`);
  });
});
