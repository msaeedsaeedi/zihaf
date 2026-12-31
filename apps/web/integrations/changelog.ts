// SPDX-License-Identifier: GPL-2.0-only
// Reads the what's new page's entries (WP-OPS-03): content/changelog has one
// file per day, `YYYY-MM-DD.json`, a list of changes in both languages. A
// file that is anything else stops the build.
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import * as z from "zod";
import type { Day } from "../src/pages/Changelog.tsx";

export const CHANGELOG_DIR: string = fileURLToPath(
  new URL("../content/changelog", import.meta.url),
);

const DATE = z.iso.date();
const TEXT = z.string().trim().min(1);
const CHANGES = z.array(z.strictObject({ ur: TEXT, en: TEXT })).min(1);

async function day(dir: string, file: string): Promise<Day> {
  const date = DATE.safeParse(file.replace(/\.json$/, ""));
  if (!file.endsWith(".json") || !date.success)
    throw new Error(`changelog: ${file} is not named YYYY-MM-DD.json after a real day`);
  try {
    return {
      date: date.data,
      changes: CHANGES.parse(JSON.parse(await readFile(join(dir, file), "utf8"))),
    };
  } catch (e) {
    throw new Error(`changelog: ${file}: ${e instanceof Error ? e.message : String(e)}`, {
      cause: e,
    });
  }
}

/** The days with changes, newest first. */
export async function readChangelog(dir: string): Promise<Day[]> {
  const files = (await readdir(dir)).sort().reverse();
  if (files.length === 0) throw new Error(`no changelog files in ${dir}`);
  return Promise.all(files.map((f) => day(dir, f)));
}
