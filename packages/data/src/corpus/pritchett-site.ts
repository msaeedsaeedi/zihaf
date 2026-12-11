// SPDX-License-Identifier: GPL-2.0-only
// Pritchett's site for *A Desertful of Roses* (R2), read politely: one
// request every 3 s, a named client, and every page cached outside the
// repository, so a rerun fetches nothing. Her pages are not committed.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export const PRITCHETT_SITE = "https://franpritchett.com/00ghalib/";
export const PRITCHETT_INDEXES = ["a", "bm", "nh", "ye_1", "ye_2"].map(
  (p) => `ghazindex_${p}.html`,
);
export const PRITCHETT_CHART = "about/txt_meters.html";

/** A ghazal's page: `NNN/index_NNN.html`. */
export const ghazalPage = (ghazal: number): string => {
  const n = String(ghazal).padStart(3, "0");
  return `${n}/index_${n}.html`;
};

/** Reads pages from `cache` (default ~/.cache/zihaf/pritchett), fetching a missing one 3 s after the previous request. */
export function pritchettPages(cache = join(homedir(), ".cache", "zihaf", "pritchett")): {
  readonly page: (path: string) => Promise<string>;
  readonly fetched: () => number;
} {
  let fetched = 0;
  const page = async (path: string): Promise<string> => {
    const file = join(cache, path.replaceAll("/", "_"));
    if (existsSync(file)) return readFileSync(file, "utf8");
    await new Promise((r) => setTimeout(r, 3000));
    const res = await fetch(PRITCHETT_SITE + path, {
      headers: { "User-Agent": "zihaf-data/1 (Urdu metre research; one request per 3 s)" },
    });
    if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
    const html = await res.text();
    mkdirSync(cache, { recursive: true });
    writeFileSync(file, html);
    fetched++;
    return html;
  };
  return { page, fetched: () => fetched };
}
