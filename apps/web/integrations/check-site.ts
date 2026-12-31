// SPDX-License-Identifier: GPL-2.0-only
// Checks the built site (WP-WEB-01), after every build:
// pages open in Urdu, right to left (FR-UI-01); every UI string is present
// in both languages with the matching direction; nothing loads from another
// origin (fonts and scripts are self-hosted, §10); the fonts fit QR-06's
// 350 KB (BM-SIZ-03); every page is sent the Content-Security-Policy its
// inline parts need, and nothing weaker (§10, csp.ts). WOFF2 is brotli
// inside, so file size is download size.

import { fileOf, SITE_PAGE_LIST } from "../src/pages/site.ts";
import { TURNSTILE_SCRIPT } from "../src/report/turnstile.ts";
import { policyProblems } from "./csp.ts";
import { ORIGIN } from "./search.ts";

export const FONT_BUDGET = 350 * 1024;
/** QR-15, ADR-020: Workers static assets allow this many files in a deploy... */
export const FILE_BUDGET = 400;
/** ...and refuse any file over 25 MiB. */
export const FILE_LIMIT = 25 * 1024 * 1024;
const FONT = /\.(woff2?|ttf|otf)$/i;
const REQUIRED_PAGES = ["index.html", "404.html", ...SITE_PAGE_LIST.map(fileOf)];
/** A page's own files, which a browser or a chat app asks for by name (WP-OPS-03). */
const NAMED =
  /<(?:link rel="(?:icon|apple-touch-icon)"[^>]* href|meta property="og:image" content)="([^"]*)"/g;

export interface SiteFile {
  path: string;
  /** Text for .html, .css, .js and _headers; empty for other files. */
  text: string;
  bytes: number;
}

const STRING = /<span class="t" lang="([a-z]+)" dir="([a-z]+)">([^<]*)<\/span>/g;
/** A link to follow within the site, without its query or fragment. */
const LINK = /<a\b[^>]*\shref="\/(?!\/)([^"?#]*)/g;
// A URL with a scheme or a protocol-relative one: another origin.
const OTHER = String.raw`(?:[a-z][a-z0-9+.-]*:)?//`;
/** Attributes that make the browser fetch something (links to follow are not loads). */
const LOAD_ATTR = new RegExp(
  String.raw`\s(?:src|srcset|href|data|poster|action|formaction|background)\s*=\s*["']?\s*${OTHER}`,
  "i",
);
/** Names the page's own address; the browser fetches nothing for it. */
const CANONICAL = /^<link rel="canonical" href="[^"]*" \/>$/;
const TAG = /<([a-z][a-z0-9-]*)\b[^>]*>/gi;
// The one script the site may load from another origin: Cloudflare
// Turnstile, which the report form needs and which cannot be self-hosted
// (FR-REP-01, §10). Only this exact URL, with an optional query, and only
// from code, so a page cannot load it before the form opens.
const ALLOWED = String.raw`(?!${TURNSTILE_SCRIPT.replace(/[.?/]/g, "\\$&")}(?:\?[^"'\x60\s]*)?["'\x60])`;
const CODE_LOADS = [
  new RegExp(String.raw`url\(\s*["']?\s*${OTHER}`, "i"),
  new RegExp(String.raw`@import\s+(?:url\(\s*)?["']?\s*${OTHER}`, "i"),
  new RegExp(String.raw`\bimport\s*\(\s*["'\x60]\s*${OTHER}`),
  new RegExp(String.raw`\bfrom\s*["']\s*${OTHER}`),
  new RegExp(String.raw`\b(?:fetch|importScripts)\s*\(\s*["'\x60]\s*${OTHER}`),
  // A script or frame added from code.
  new RegExp(String.raw`\.src\s*=\s*["'\x60]\s*${ALLOWED}${OTHER}`),
];

/** What in a file loads from another origin, if anything. */
export function externalLoads(text: string): string[] {
  const found: string[] = [];
  for (const m of text.matchAll(TAG)) {
    const name = (m[1] ?? "").toLowerCase();
    if (name === "a" || name === "area" || CANONICAL.test(m[0])) continue;
    if (LOAD_ATTR.test(m[0])) found.push(m[0].slice(0, 80));
  }
  for (const re of CODE_LOADS) {
    const m = re.exec(text);
    if (m) found.push(m[0]);
  }
  return found;
}

export function checkSite(files: readonly SiteFile[]): string[] {
  const problems: string[] = [];
  const paths = new Set(files.map((f) => f.path));
  for (const page of REQUIRED_PAGES) if (!paths.has(page)) problems.push(`${page}: missing`);

  let fontBytes = 0;
  for (const f of files) {
    if (FONT.test(f.path)) fontBytes += f.bytes;
    for (const load of externalLoads(f.text))
      problems.push(`${f.path}: loads from another origin: ${load}`);
    if (!f.path.endsWith(".html")) continue;

    const html = /<html\b([^>]*)>/i.exec(f.text)?.[1] ?? "";
    if (!/\slang="ur"/.test(html) || !/\sdir="rtl"/.test(html))
      problems.push(`${f.path}: <html> is not lang="ur" dir="rtl"`);
    for (const [, to = ""] of f.text.matchAll(LINK))
      if (!paths.has(to) && !paths.has(to === "" ? "index.html" : `${to}index.html`))
        problems.push(`${f.path}: links to /${to}, which is not in the site`);
    for (const [, at = ""] of f.text.matchAll(NAMED)) {
      const url = new URL(at, ORIGIN);
      const file = decodeURI(url.pathname.slice(1));
      if (url.origin !== ORIGIN) problems.push(`${f.path}: names ${at}, on another origin`);
      else if (!paths.has(file))
        problems.push(`${f.path}: names /${file}, which is not in the site`);
    }
    // Pages are part of the service worker's version (service-worker.ts).
    if (/\/commit\/[0-9a-f]{40}/.test(f.text))
      problems.push(`${f.path}: names a commit, so every deploy would be announced as an update`);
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
  if (files.length > FILE_BUDGET)
    problems.push(`${files.length} files, over the budget of ${FILE_BUDGET} (QR-15)`);
  for (const f of files)
    if (f.bytes > FILE_LIMIT)
      problems.push(`${f.path}: ${f.bytes} bytes, over Workers' 25 MiB limit`);
  if (!files.some((f) => f.path.endsWith(".woff2"))) problems.push("no .woff2 fonts in the build");
  problems.push(...policyProblems(files));
  if (fontBytes > FONT_BUDGET)
    problems.push(`fonts are ${fontBytes} bytes, over QR-06's ${FONT_BUDGET}`);
  return problems;
}
