// SPDX-License-Identifier: GPL-2.0-only
// The site's Content-Security-Policy (§10 "Security", WP-OPS-07). Every page
// is built ahead of time, so there is no server to make a nonce: the two
// inline things the pages need, the script that sets the language and theme
// before the first paint (prefs.ts) and the writing view's first size, are
// allowed by their SHA-256, taken from the built pages. Nothing else inline
// runs. The policy goes into dist/_headers for every path; the site check
// (check-site.ts) and the browser check (scripts/csp.ts) hold the build to it.
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";
import { TURNSTILE_SCRIPT } from "../src/report/turnstile.ts";
import type { SiteFile } from "./check-site.ts";
import { headersFor, parseHeaders } from "./headers.ts";

export const CSP_HEADER = "content-security-policy";

/** Quoted SHA-256 source of a script or style, as the browser hashes it (UTF-8). */
export const sha256 = (text: string): string =>
  `'sha256-${createHash("sha256").update(text, "utf8").digest("base64")}'`;

const ENTITIES: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};
/** A character reference's code point; one past Unicode reads as U+FFFD, as browsers read it. */
const fromCode = (n: number): string => String.fromCodePoint(n >= 1 && n <= 0x10ffff ? n : 0xfffd);
/** Text with character references read as the browser reads them. */
const decode = (value: string): string =>
  value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, name: string) =>
    name.startsWith("#x") || name.startsWith("#X")
      ? fromCode(Number.parseInt(name.slice(2), 16))
      : name.startsWith("#")
        ? fromCode(Number(name.slice(1)))
        : (ENTITIES[name.toLowerCase()] ?? all),
  );

const SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
const STYLE_ELEMENT = /<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi;
const STYLE_ATTR = /<[a-z][^>]*?\sstyle\s*=\s*("([^"]*)"|'([^']*)')/gi;
// The pages are React's markup, which escapes > in attribute values, so a tag
// ends at the first >. The browser check sees whatever these miss.
const HANDLER = /<[a-z][^>]*?[\s/](on[a-z]+)\s*=/gi;
const SCRIPT_URL = /[\s:](?:href|src|action|formaction)\s*=\s*["']?\s*javascript:/i;
/** Markup as the URL parser sees it: references read, tabs and newlines gone. */
const urlText = (html: string): string => decode(html).replace(/[\t\n\r]/g, "");

/** What a page has inline, which a policy without 'unsafe-inline' must name. */
export interface Inline {
  readonly scripts: readonly string[];
  readonly styles: readonly string[];
  readonly styleAttrs: readonly string[];
}

export function inlineOf(html: string): Inline {
  return {
    scripts: [...html.matchAll(SCRIPT)]
      .filter((m) => !/\ssrc\s*=/i.test(m[1] ?? ""))
      .map((m) => m[2] ?? ""),
    styles: [...html.matchAll(STYLE_ELEMENT)].map((m) => m[1] ?? ""),
    styleAttrs: [...html.matchAll(STYLE_ATTR)].map((m) => decode(m[2] ?? m[3] ?? "")),
  };
}

const TURNSTILE_ORIGIN = new URL(TURNSTILE_SCRIPT).origin;
const unique = (xs: readonly string[]): string[] => [...new Set(xs)].sort();

/**
 * The policy for a site with these pages. Each directive is the least that
 * works: the site's own origin, the hashes of the inline parts, and
 * Cloudflare Turnstile, the one other origin §10 allows: its script, that
 * exact URL, and its frame. Fonts and images also come as data: URLs (one
 * small font is inlined in the stylesheet, and the icon is the empty
 * `data:,`); a data: URL is not another origin.
 */
export function policyFor(pages: readonly string[]): string {
  const inline = pages.map(inlineOf);
  const scripts = unique(inline.flatMap((i) => i.scripts).map(sha256));
  const styles = unique(inline.flatMap((i) => i.styles).map(sha256));
  const attrs = unique(inline.flatMap((i) => i.styleAttrs).map(sha256));
  const directives: [string, ...string[]][] = [
    ["default-src", "'none'"],
    ["script-src", "'self'", ...scripts, TURNSTILE_SCRIPT],
    ["style-src", "'self'", ...styles],
    attrs.length === 0
      ? ["style-src-attr", "'none'"]
      : ["style-src-attr", "'unsafe-hashes'", ...attrs],
    ["img-src", "'self'", "data:"],
    ["font-src", "'self'", "data:"],
    ["connect-src", "'self'"],
    ["worker-src", "'self'"],
    ["frame-src", TURNSTILE_ORIGIN],
    ["base-uri", "'none'"],
    ["form-action", "'none'"],
    ["frame-ancestors", "'none'"],
  ];
  return directives.map((d) => d.join(" ")).join("; ");
}

/** `public/_headers` with the policy added for every path. */
export const withPolicy = (headers: string, policy: string): string =>
  `${headers.trimEnd()}\n# Content-Security-Policy (§10), added by the build from the pages\n# (integrations/csp.ts): do not write it here.\n/*\n  Content-Security-Policy: ${policy}\n`;

/** A policy's directives by name, each with its sources. */
export function directivesOf(policy: string): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const part of policy.split(";")) {
    const [name, ...sources] = part.trim().split(/\s+/);
    if (name && !out.has(name.toLowerCase())) out.set(name.toLowerCase(), sources);
  }
  return out;
}

/** Sources that would undo the policy, in any directive that runs or loads code. */
const LOOSE = new Set([
  "'unsafe-inline'",
  "'unsafe-eval'",
  "'wasm-unsafe-eval'",
  "*",
  "data:",
  "blob:",
  "http:",
  "https:",
]);
const CODE = ["script-src", "worker-src", "frame-src", "connect-src", "default-src"];
const REQUIRED: Readonly<Record<string, string>> = {
  "default-src": "'none'",
  "base-uri": "'none'",
  "form-action": "'none'",
  "frame-ancestors": "'none'",
};

/**
 * What is wrong with the built site's policy: missing on a page, weaker than
 * §10 allows, or not the one its pages need (an inline script or style the
 * policy does not name would be refused; an inline handler or a javascript:
 * URL can never be allowed).
 */
export function policyProblems(files: readonly SiteFile[]): string[] {
  const headers = files.find((f) => f.path === "_headers");
  if (!headers) return ["_headers: missing, so no page is sent a Content-Security-Policy"];
  let rules;
  try {
    rules = parseHeaders(headers.text);
  } catch (e) {
    return [`_headers: ${(e as Error).message}`];
  }
  const pages = files.filter((f) => f.path.endsWith(".html"));
  const problems: string[] = [];
  const want = policyFor(pages.map((p) => p.text));
  // Every page, and a path that is not in the site (it gets the 404 page).
  for (const path of [...pages.map((p) => `/${p.path}`), "/", "/no-such-page"]) {
    const sent = headersFor(rules, path).get(CSP_HEADER);
    if (sent === null) problems.push(`${path}: sent no Content-Security-Policy`);
    else if (sent !== want)
      problems.push(`${path}: sent a policy that is not the one its pages need`);
  }
  const policy = headersFor(rules, "/").get(CSP_HEADER) ?? "";
  const d = directivesOf(policy);
  for (const [name, value] of Object.entries(REQUIRED))
    if (d.get(name)?.join(" ") !== value) problems.push(`policy: ${name} is not ${value}`);
  for (const name of CODE)
    for (const s of d.get(name) ?? [])
      if (LOOSE.has(s.toLowerCase())) problems.push(`policy: ${name} allows ${s}`);
  for (const p of pages) {
    for (const m of p.text.matchAll(HANDLER))
      problems.push(`${p.path}: inline event handler ${m[1] ?? ""}, which no policy here allows`);
    if (SCRIPT_URL.test(urlText(p.text))) problems.push(`${p.path}: a javascript: URL`);
  }
  return problems;
}

const ADOPT = fileURLToPath(new URL("../src/ui/adopt.ts", import.meta.url));
const SINGLETON = fileURLToPath(new URL("../src/ui/style-singleton.ts", import.meta.url));
/** The helper tsup builds into a library to write its CSS into a <style> element. */
const INSERT_CSS = "function __insertCSS(code) {";

/**
 * Libraries that write CSS into <style> elements at run time (sonner and
 * vaul through tsup's __insertCSS; react-remove-scroll-bar, under vaul's
 * drawer, through react-style-singleton) would be refused by `style-src
 * 'self'`, and the drawer's scroll lock is made each time with the
 * scrollbar's width, so it cannot be hashed. Here they adopt a constructed
 * stylesheet instead: that is the site's own script at work, which the
 * policy trusts already, and a policy governs styles in markup and the
 * stylesheets a page loads, not stylesheets built by script.
 */
export function adoptedStyles(): Plugin {
  return {
    name: "zihaf:adopted-styles",
    enforce: "pre",
    resolveId(id) {
      return id === "react-style-singleton" ? SINGLETON : undefined;
    },
    transform(code, id) {
      if (!id.includes("/node_modules/") || !code.includes(INSERT_CSS)) return undefined;
      return {
        code: `import { adopt as __zihafAdopt } from ${JSON.stringify(ADOPT)};\n${code.replace(
          INSERT_CSS,
          `${INSERT_CSS}\n  if (code && typeof document !== "undefined") __zihafAdopt(code);\n  return;`,
        )}`,
        map: null,
      };
    },
  };
}
