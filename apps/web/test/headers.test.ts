// SPDX-License-Identifier: GPL-2.0-only
// #146, QR-05, QR-06: the host compresses a file by its content type, and a
// .bin file's own type is not among those it does. The size budgets and the
// speed harness count the data files compressed, so the site must send them so.
import { expect, test } from "bun:test";
import { join } from "node:path";
import { readManifest } from "@zihaf/data/version";

/**
 * Of the types Cloudflare compresses, the ones a data file may have
 * (developers.cloudflare.com/speed/optimization/content/compression/, read
 * 24 December 2026). application/octet-stream is not on the list.
 */
const COMPRESSED = new Set(["application/json", "application/x-protobuf"]);

/** The content type `_headers` gives a path; a later rule wins. */
function typeOf(rules: string, path: string): string | undefined {
  let on = false;
  let type: string | undefined;
  for (const line of rules.split("\n")) {
    if (line.startsWith("#") || line.trim() === "") continue;
    if (!/^\s/.test(line)) {
      const parts = line.trim().split("*");
      const pattern = parts.map((p) => p.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*");
      on = new RegExp(`^${pattern}$`).test(path);
    } else if (on) type = /^\s+Content-Type:\s*(\S+)/i.exec(line)?.[1] ?? type;
  }
  return type;
}

test("#146: every data file is sent with a type the host compresses", async () => {
  const rules = await Bun.file(join(import.meta.dir, "../public/_headers")).text();
  const files = Object.values(await readManifest()).map((e) => e.file);
  expect(files.length).toBe(3);
  for (const file of files) {
    // Without a rule the host goes by the extension, and only .json's type is on the list.
    const own = file.endsWith(".json") ? "application/json" : undefined;
    const type = typeOf(rules, `/artefacts/${file}`) ?? own;
    expect([file, COMPRESSED.has(type ?? "application/octet-stream")]).toEqual([file, true]);
  }
});
