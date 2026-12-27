// SPDX-License-Identifier: GPL-2.0-only
// The README's numbers against their sources (WP-OPS-03), so that a change to
// the data cannot leave them behind.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (path: string): string =>
  readFileSync(join(import.meta.dir, "..", "..", "..", path), "utf8");
const rows = (path: string): Record<string, string>[] => {
  const [head = "", ...lines] = read(path).trimEnd().split("\n");
  const names = head.split("\t");
  return lines.map((l) => Object.fromEntries(l.split("\t").map((v, i) => [names[i], v])));
};
/** The value in the README's table row that starts with `label`. */
const stated = (label: string): string => {
  const row = read("README.md")
    .split("\n")
    .find((l) => l.startsWith(`| ${label}`));
  return row?.split("|")[2]?.trim() ?? `no row "${label}"`;
};
/** "over 43,000" for 43,407. */
const over = (n: number): string => `over ${(Math.floor(n / 1000) * 1000).toLocaleString("en")}`;

describe("WP-OPS-03: the README's numbers", () => {
  test("metres and feet are the catalogue's, without superseded metres", () => {
    const all = rows("data/catalogue/metres.tsv");
    expect(all[0]).toHaveProperty("superseded_by");
    const metres = all.filter((m) => !m["superseded_by"]);
    expect(stated("Metres")).toBe(String(metres.length));
    // feet.tsv also lists feet that no metre uses.
    const feet = new Set(metres.flatMap((m) => (m["feet"] ?? "").split("|")));
    expect(stated("Feet they use")).toBe(String(feet.size));
  });

  test("the lexicon's size is the report's", () => {
    const keys = /^([\d,]+) keys/m.exec(read("docs/evidence/lexicon-artefact.md"))?.[1] ?? "";
    expect(stated("Words and word forms")).toBe(over(Number(keys.replaceAll(",", ""))));
  });

  test("the verse is the lines and poets of the corpora", () => {
    // Counted by the corpora's README: only the fetch script and the data lint
    // may open the held-out file (§7).
    const table = read("data/corpus/README.md");
    const parts = ["Ghalib's Urdu ghazals", "Ghalib, held-out", "Unlabelled lines by ten"];
    const lines = parts.map((what) => {
      const row = table.split("\n").find((l) => l.split("|")[2]?.trim().startsWith(what));
      return Number(row?.split("|")[3]?.trim().replaceAll(",", ""));
    });
    expect(stated("Lines of public-domain verse")).toBe(over(lines.reduce((a, b) => a + b, 0)));
    const poets = new Set(
      ["ghalib.tsv", "differential.tsv"].flatMap((f) =>
        rows(`data/corpus/${f}`).map((l) => l["poem"]?.split(":")[0]),
      ),
    );
    expect(read("README.md")).toContain(`by ${poets.size} poets |`);
  });
});
