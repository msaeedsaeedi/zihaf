// SPDX-License-Identifier: GPL-2.0-only
// Writes what a deploy puts in KV before it goes live (ADR-054, #166), as the
// file `wrangler kv bulk put` takes:
//
//   bun run --cwd apps/worker new-files <output.json>
//
// All the files a built page asks for, not only the new ones: they are few,
// the same name has the same content, and nothing depends on reading the live
// site. Each goes after 30 days without a deploy that has it.
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileType, FOLDERS } from "../src/new-files.ts";

export const KEEP_DAYS = 30;

export interface Entry {
  readonly key: string;
  readonly value: string;
  readonly base64: true;
  readonly expiration_ttl: number;
}

export async function bulkFile(
  dist: string,
): Promise<{ readonly entries: Entry[]; readonly skipped: string[] }> {
  const entries: Entry[] = [];
  const skipped: string[] = [];
  for (const folder of FOLDERS) {
    const names: string[] = await readdir(join(dist, folder)).catch(() => []);
    for (const name of names.sort()) {
      if (name.endsWith(".html")) continue;
      const key = `${folder}/${name}`;
      if (fileType(key) === null) {
        skipped.push(key);
        continue;
      }
      const value = (await readFile(join(dist, folder, name))).toString("base64");
      entries.push({ key, value, base64: true, expiration_ttl: KEEP_DAYS * 86_400 });
    }
  }
  if (entries.length === 0) throw new Error(`${dist} has no files for KV: build the site first`);
  return { entries, skipped };
}

if (import.meta.main) {
  const out = process.argv[2];
  if (out === undefined) throw new Error("usage: new-files <output.json>");
  const { entries, skipped } = await bulkFile(join(import.meta.dir, "..", "..", "web", "dist"));
  await writeFile(out, JSON.stringify(entries));
  console.log(`${entries.length} files for KV`);
  for (const key of skipped)
    console.log(
      `::warning::${key} is not kept for the changeover: src/new-files.ts has no type for it`,
    );
}
