// SPDX-License-Identifier: GPL-2.0-only
// Output helpers shared by the data scripts. Every file of a run is built in
// memory first; then each is written to a temporary file beside its target
// and only after all temporaries exist are they renamed into place. A run
// that fails while building or writing leaves the committed files as they
// were; a rename is atomic per file.

import { readdir, rename, rm } from "node:fs/promises";
import { basename, dirname, join } from "node:path";

/** A TSV table: header and rows. A cell with a tab, newline, CR or NUL fails. */
export function tsvTable(header: readonly string[], rows: readonly (readonly string[])[]): string {
  return `${[header, ...rows]
    .map((r, i) => {
      for (const c of r)
        if (/[\t\n\r\0]/.test(c))
          throw new Error(`tsv: tab, newline, CR or NUL in row ${i} cell ${JSON.stringify(c)}`);
      return r.join("\t");
    })
    .join("\n")}\n`;
}

/** Thousands with a comma, the same on every machine and locale. */
export const count = (n: number): string => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

/**
 * Writes `files` (path relative to `dir` → content) as one step, then
 * removes files in `dir` matching `stale` that the run did not write.
 */
export async function writeAll(
  dir: string,
  files: ReadonlyMap<string, string | Uint8Array>,
  stale?: RegExp,
): Promise<void> {
  const tmp = (p: string): string => join(dir, dirname(p), `.${basename(p)}.${process.pid}.tmp`);
  const written: string[] = [];
  try {
    for (const [p, text] of files) {
      const t = tmp(p);
      written.push(t);
      await Bun.write(t, text);
    }
  } catch (e) {
    // Every temporary is removed even if removing another one fails.
    await Promise.allSettled(written.map((t) => rm(t, { force: true })));
    throw e;
  }
  for (const p of files.keys()) await rename(tmp(p), join(dir, p));
  if (stale)
    for (const f of await readdir(dir)) if (stale.test(f) && !files.has(f)) await rm(join(dir, f));
}
