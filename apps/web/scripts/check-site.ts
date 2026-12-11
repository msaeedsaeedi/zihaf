// SPDX-License-Identifier: GPL-2.0-only
// Checks the built site (WP-WEB-01), run by build.sh after every build:
// pages open in Urdu, right to left (FR-UI-01); every UI string is present
// in both languages with the matching direction; nothing loads from another
// origin (fonts and scripts are self-hosted, §10); the fonts fit QR-06's
// 350 KB (BM-SIZ-03). WOFF2 is brotli inside, so file size is download size.
//
//   bun apps/web/scripts/check-site.ts apps/web/dist
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

export const FONT_BUDGET = 350 * 1024;
const REQUIRED_PAGES = ["index.html", "404.html"];

export interface SiteFile {
  path: string;
  /** Text for .html, .css and .js; empty for other files. */
  text: string;
  bytes: number;
}

const STRING = /<span class="t" lang="([a-z]+)" dir="([a-z]+)">([^<]*)<\/span>/g;
const EXTERNAL = [
  /<script[^>]*\ssrc="(?:https?:)?\/\//,
  /<link[^>]*\shref="(?:https?:)?\/\//,
  /<img[^>]*\ssrc="(?:https?:)?\/\//,
  /url\(\s*["']?(?:https?:)?\/\//,
  /@import\s+["'](?:https?:)?\/\//,
];

export function checkSite(files: readonly SiteFile[]): string[] {
  const problems: string[] = [];
  const paths = new Set(files.map((f) => f.path));
  for (const page of REQUIRED_PAGES) if (!paths.has(page)) problems.push(`${page}: missing`);

  let fontBytes = 0;
  for (const f of files) {
    if (f.path.endsWith(".woff2")) fontBytes += f.bytes;
    for (const re of EXTERNAL)
      if (re.test(f.text)) problems.push(`${f.path}: loads from another origin (${re.source})`);
    if (!f.path.endsWith(".html")) continue;

    if (!/<html lang="ur" dir="rtl">/.test(f.text))
      problems.push(`${f.path}: <html> is not lang="ur" dir="rtl"`);
    const strings = [...f.text.matchAll(STRING)];
    if (strings.length === 0) problems.push(`${f.path}: no UI strings`);
    if (strings.length % 2 !== 0) problems.push(`${f.path}: UI strings are not in pairs`);
    strings.forEach((m, i) => {
      const [, lang, dir, text] = m;
      const want = i % 2 === 0 ? "ur" : "en";
      if (lang !== want) problems.push(`${f.path}: string ${i} is ${lang}, expected ${want}`);
      if (dir !== (lang === "ur" ? "rtl" : "ltr"))
        problems.push(`${f.path}: string ${i} (${lang}) has dir="${dir}"`);
      if (text === undefined || text.trim() === "")
        problems.push(`${f.path}: string ${i} (${lang}) is empty`);
    });
  }
  if (!files.some((f) => f.path.endsWith(".woff2"))) problems.push("no .woff2 fonts in the build");
  if (fontBytes > FONT_BUDGET)
    problems.push(`fonts are ${fontBytes} bytes, over QR-06's ${FONT_BUDGET}`);
  return problems;
}

function walk(dir: string, root: string, out: SiteFile[]): SiteFile[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, root, out);
    else {
      const textual = /\.(html|css|js)$/.test(name);
      out.push({
        path: relative(root, full),
        text: textual ? readFileSync(full, "utf8") : "",
        bytes: statSync(full).size,
      });
    }
  }
  return out;
}

if (import.meta.main) {
  const dir = process.argv[2];
  if (dir === undefined) {
    console.error("usage: check-site.ts DIST");
    process.exit(2);
  }
  const problems = checkSite(walk(dir, dir, []));
  for (const p of problems) console.error(`check-site: ${p}`);
  if (problems.length > 0) process.exit(1);
}
