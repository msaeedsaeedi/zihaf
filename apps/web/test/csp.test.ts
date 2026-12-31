// SPDX-License-Identifier: GPL-2.0-only
// WP-OPS-07, §10: the Content-Security-Policy the build writes, the static
// check that holds the built site to it, the `_headers` rules the local
// servers send, and the build step that keeps libraries' CSS out of <style>
// elements. The browser check (scripts/csp.ts) runs the same policy in Chrome.
import { describe, expect, test } from "bun:test";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { SiteFile } from "../integrations/check-site.ts";
import {
  adoptedStyles,
  CSP_HEADER,
  directivesOf,
  inlineOf,
  policyFor,
  policyProblems,
  sha256,
  withPolicy,
} from "../integrations/csp.ts";
import { headersFor, parseHeaders } from "../integrations/headers.ts";
import { BROKEN } from "../perf/csp.ts";
import { BEFORE, BEFORE_HOME } from "../src/prefs.ts";
import { TURNSTILE_SCRIPT } from "../src/report/turnstile.ts";

const page = (head: string, body = "<main>x</main>") =>
  `<!doctype html><html lang="ur" dir="rtl"><head>${head}<script type="module" src="/assets/a.js"></script></head><body>${body}</body></html>`;

function site(pages: Record<string, string>, headers?: string): SiteFile[] {
  const files: SiteFile[] = Object.entries(pages).map(([path, text]) => ({
    path,
    text,
    bytes: text.length,
  }));
  const text = headers ?? withPolicy("", policyFor(Object.values(pages)));
  return [...files, { path: "_headers", text, bytes: text.length }];
}

describe("WP-OPS-07: hashes", () => {
  test("SHA-256 sources are the ones browsers compute", () => {
    // The empty string's digest, and the one Chrome 14x printed for the
    // writing view's first size when the policy refused it (25 Dec 2026).
    expect(sha256("")).toBe("'sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU='");
    expect(sha256("--verse:31px;--wide:640px")).toBe(
      "'sha256-G54NQHVfeU6iEyLKaqcTFLQ0eiRUtJacWEuWetsZbhw='",
    );
    // UTF-8, not UTF-16: printf 'زحاف' | openssl dgst -sha256 -binary | base64
    expect(sha256("زحاف")).toBe("'sha256-YsjmrFhlGQyRDUXVmuIfDiwzf2MVEjBZzpFkx1ggLWI='");
  });

  test("inline scripts, style elements and style attributes are found; scripts with src are not", () => {
    const html = page(
      `<script>a()</script><script src="/x.js"></script><script type="module">b()</script><style>p{}</style>`,
      `<div style="--a:1px;content:&quot;x&quot;"></div><p class="style"></p><i style='b:2'></i>`,
    );
    expect(inlineOf(html)).toEqual({
      scripts: ["a()", "b()"],
      styles: ["p{}"],
      styleAttrs: ['--a:1px;content:"x"', "b:2"],
    });
  });
});

describe("WP-OPS-07: the policy", () => {
  test("§10: names the pages' inline parts by hash, Turnstile, and nothing looser", () => {
    const d = directivesOf(
      policyFor([
        page(`<script>${BEFORE}</script>`),
        page(`<script>${BEFORE}${BEFORE_HOME}</script>`, '<p style="a:b"></p>'),
      ]),
    );
    expect(d.get("default-src")).toEqual(["'none'"]);
    expect(d.get("script-src")).toEqual([
      "'self'",
      ...[sha256(BEFORE), sha256(`${BEFORE}${BEFORE_HOME}`)].sort(),
      TURNSTILE_SCRIPT,
    ]);
    expect(d.get("style-src")).toEqual(["'self'"]);
    expect(d.get("style-src-attr")).toEqual(["'unsafe-hashes'", sha256("a:b")]);
    expect(d.get("frame-src")).toEqual(["https://challenges.cloudflare.com"]);
    for (const name of ["base-uri", "form-action", "frame-ancestors"])
      expect(d.get(name)).toEqual(["'none'"]);
    expect(policyFor([page("")]).includes("unsafe-inline")).toBe(false);
  });

  test("no style attribute: style-src-attr is 'none'", () => {
    expect(directivesOf(policyFor([page("")])).get("style-src-attr")).toEqual(["'none'"]);
  });

  test("a good site passes the static check", () => {
    expect(
      policyProblems(site({ "index.html": page("<script>a()</script>"), "404.html": page("") })),
    ).toEqual([]);
  });

  test("the built site passes it", async () => {
    // Skipped only when there is no build; CI builds before this runs again in `bun run build`.
    const dist = join(import.meta.dir, "..", "dist");
    const headers = await readFile(join(dist, "_headers"), "utf8").catch(() => null);
    if (headers === null) return;
    const pages = await Promise.all(
      ["index.html", "404.html"].map(async (p) => ({
        path: p,
        text: await readFile(join(dist, p), "utf8"),
        bytes: 0,
      })),
    );
    expect(policyProblems([...pages, { path: "_headers", text: headers, bytes: 0 }])).toEqual([]);
  });
});

describe("WP-OPS-07: the static check fails", () => {
  const pages = { "index.html": page("<script>a()</script>"), "404.html": page("") };

  test("with no _headers, or no policy in it", () => {
    expect(policyProblems(site(pages).filter((f) => f.path !== "_headers"))).toEqual([
      "_headers: missing, so no page is sent a Content-Security-Policy",
    ]);
    const p = policyProblems(site(pages, "/assets/*\n  Cache-Control: no-cache\n"));
    expect(p).toContain("/index.html: sent no Content-Security-Policy");
    expect(p).toContain("/no-such-page: sent no Content-Security-Policy");
  });

  test("when the policy covers some paths only", () => {
    const policy = policyFor(Object.values(pages));
    const p = policyProblems(site(pages, `/index.html\n  Content-Security-Policy: ${policy}\n`));
    expect(p).toContain("/404.html: sent no Content-Security-Policy");
    expect(p).not.toContain("/index.html: sent no Content-Security-Policy");
  });

  test("when a page's inline script is not named", () => {
    const stale = withPolicy("", policyFor([page("<script>old()</script>"), page("")]));
    expect(policyProblems(site(pages, stale))).toContain(
      "/index.html: sent a policy that is not the one its pages need",
    );
  });

  test("when the policy is loosened", () => {
    const loose = `default-src 'self'; script-src 'self' 'unsafe-inline' https:; worker-src blob:; base-uri 'self'`;
    const p = policyProblems(site(pages, withPolicy("", loose)));
    expect(p).toEqual(
      expect.arrayContaining([
        "policy: default-src is not 'none'",
        "policy: base-uri is not 'none'",
        "policy: form-action is not 'none'",
        "policy: frame-ancestors is not 'none'",
        "policy: script-src allows 'unsafe-inline'",
        "policy: script-src allows https:",
        "policy: worker-src allows blob:",
      ]),
    );
  });

  test("on an inline handler or a javascript: URL, which no policy here allows", () => {
    const bad = {
      "index.html": page("", `<button onclick="go()">x</button><a href="javascript:go()">y</a>`),
    };
    expect(policyProblems(site(bad))).toEqual([
      "index.html: inline event handler onclick, which no policy here allows",
      "index.html: a javascript: URL",
    ]);
  });

  test("the browser check's broken site breaks it both ways", () => {
    const files = Object.entries(BROKEN.files).map(([path, text]) => ({ path, text, bytes: 0 }));
    const p = policyProblems(files);
    expect(p).toContain("/bare.html: sent no Content-Security-Policy");
    expect(p).toContain("/: sent a policy that is not the one its pages need");
  });
});

describe("_headers rules, as Workers static assets read them", () => {
  const rules = parseHeaders(`# a comment
/assets/*
  Cache-Control: public, max-age=300
/artefacts/*.bin
  ! Content-Type
  Content-Type: application/x-protobuf
/:lang/about
  X-Lang: one
/*
  X-All: 1
  Cache-Control: no-transform
`);

  test("splats, placeholders, joining and taking away", () => {
    const a = headersFor(rules, "/assets/a.js", { "content-type": "text/javascript" });
    expect(a.get("cache-control")).toBe("public, max-age=300, no-transform");
    expect(a.get("content-type")).toBe("text/javascript");
    expect(a.get("x-all")).toBe("1");
    const bin = headersFor(rules, "/artefacts/x.bin", {
      "content-type": "application/octet-stream",
    });
    expect(bin.get("content-type")).toBe("application/x-protobuf");
    expect(headersFor(rules, "/en/about").get("x-lang")).toBe("one");
    expect(headersFor(rules, "/en/fr/about").get("x-lang")).toBeNull();
    expect(headersFor(rules, "/assets").get("cache-control")).toBe("no-transform");
  });

  test("WP-OPS-03: a rule for a host matches that host's addresses and no path alone", () => {
    const [rule] = parseHeaders("https://:v.:sub.workers.dev/*\n  X: 1\n");
    const on = (url: string) => rule?.pattern.test(url);
    expect(on("https://pr-1-zihaf.me.workers.dev/a/b")).toBe(true);
    // A placeholder is one label of the host.
    expect(on("https://x.pr-1-zihaf.me.workers.dev/a")).toBe(false);
    expect(on("https://me.workers.dev/a")).toBe(false);
    expect(on("/a")).toBe(false);
    const [any] = parseHeaders("https://*.workers.dev/*\n  X: 1\n");
    expect(any?.pattern.test("https://a.b.workers.dev/c")).toBe(true);
    expect(any?.pattern.test("https://a.example/x.workers.dev/c")).toBe(false);
  });

  test("lines the host would not take are errors", () => {
    expect(() => parseHeaders("  X: 1\n")).toThrow("a header before any path");
    expect(() => parseHeaders("assets/*\n  X: 1\n")).toThrow("is not a path");
    for (const bad of ["http://a.dev/*", "https://a.dev:80/*", "https://a.dev", "https:///x"])
      expect(() => parseHeaders(`${bad}\n  X: 1\n`)).toThrow("is not a path");
    expect(() => parseHeaders("/a\n  not a header\n")).toThrow("not a header");
  });

  test("the site's own rules: the policy on every path, cache rules kept", async () => {
    const own = await readFile(join(import.meta.dir, "../public/_headers"), "utf8");
    const built = parseHeaders(withPolicy(own, "default-src 'none'"));
    for (const path of ["/", "/404.html", "/sw.js", "/assets/a.js", "/artefacts/x.bin", "/nope"])
      expect([path, headersFor(built, path).get(CSP_HEADER)]).toEqual([path, "default-src 'none'"]);
    expect(headersFor(built, "/sw.js").get("cache-control")).toBe("no-cache");
    expect(parseHeaders(own).some((r) => r.set.some(([n]) => n === CSP_HEADER))).toBe(false);
  });
});

describe("WP-OPS-07: libraries' CSS is adopted, not written into <style>", () => {
  const plugin = adoptedStyles();
  const transform = (code: string, id: string): string | undefined => {
    const hook = plugin.transform as (code: string, id: string) => { code: string } | undefined;
    return hook.call({}, code, id)?.code;
  };
  // tsup's helper, as sonner 2.0 and vaul 1.1 ship it.
  const TSUP = `function __insertCSS(code) {
  if (!code || typeof document == 'undefined') return
  let head = document.head || document.getElementsByTagName('head')[0]
  let style = document.createElement('style')
}
__insertCSS("a{}")`;

  test("tsup's __insertCSS in a dependency adopts the CSS and writes no element", () => {
    const out = transform(TSUP, "/x/node_modules/sonner/dist/index.mjs") ?? "";
    expect(out).toContain('import { adopt as __zihafAdopt } from "');
    expect(out).toMatch(
      /function __insertCSS\(code\) \{\n {2}if \(code && typeof document !== "undefined"\) __zihafAdopt\(code\);\n {2}return;/,
    );
  });

  test("the site's own code and modules without the helper are left alone", () => {
    expect(transform(TSUP, "/x/apps/web/src/a.ts")).toBeUndefined();
    expect(transform("export const a = 1", "/x/node_modules/a/index.js")).toBeUndefined();
  });

  test("react-style-singleton is resolved to the adopting stand-in", () => {
    const hook = plugin.resolveId as (id: string) => string | undefined;
    expect(hook.call({}, "react-style-singleton")).toEndWith("src/ui/style-singleton.ts");
    expect(hook.call({}, "react-style-singleton/x")).toBeUndefined();
  });

  test("the stand-in has every export of the package it replaces", async () => {
    // Found as the drawer finds it: vaul, Radix's dialog, react-remove-scroll.
    const chain = [
      "vaul",
      "@radix-ui/react-dialog",
      "react-remove-scroll",
      "react-remove-scroll-bar",
    ];
    const dir = chain.reduce((d, pkg) => dirname(Bun.resolveSync(pkg, d)), import.meta.dir);
    const real = (await import(Bun.resolveSync("react-style-singleton", dir))) as Record<
      string,
      unknown
    >;
    const own = await import("../src/ui/style-singleton.ts");
    expect(
      Object.keys(own)
        .filter((k) => typeof own[k as keyof typeof own] === "function")
        .sort(),
    ).toEqual(
      Object.keys(real)
        .filter((k) => typeof real[k] === "function")
        .sort(),
    );
  });
});

describe("WP-OPS-07: the react-style-singleton stand-in", () => {
  // A document with only what adopt() uses: the sheets adopted, by their CSS.
  class FakeSheet {
    css = "";
    replaceSync(css: string) {
      this.css = css;
    }
  }
  const fake = { adoptedStyleSheets: [] as FakeSheet[], defaultView: { CSSStyleSheet: FakeSheet } };
  const adopted = () => fake.adoptedStyleSheets.map((s) => s.css);

  test("a sheet is adopted by its first user and dropped after its last", async () => {
    const { stylesheetSingleton } = await import("../src/ui/style-singleton.ts");
    const real = (globalThis as { document?: unknown }).document;
    (globalThis as { document?: unknown }).document = fake;
    try {
      const sheet = stylesheetSingleton();
      sheet.add("body{overflow:hidden}");
      sheet.add("ignored{}");
      expect(adopted()).toEqual(["body{overflow:hidden}"]);
      sheet.remove();
      expect(adopted()).toEqual(["body{overflow:hidden}"]);
      sheet.remove();
      expect(adopted()).toEqual([]);
      sheet.add("b{}");
      expect(adopted()).toEqual(["b{}"]);
      sheet.remove();
      expect(adopted()).toEqual([]);
    } finally {
      (globalThis as { document?: unknown }).document = real;
    }
  });
});

describe("WP-OPS-07: markup the static check reads", () => {
  const one = (body: string) => policyProblems(site({ "index.html": page("", body) }));

  test("handlers after a slash, and javascript: URLs hidden by references, tabs or xlink", () => {
    expect(one("<svg/onload=go()></svg>")).toEqual([
      "index.html: inline event handler onload, which no policy here allows",
    ]);
    for (const href of [
      'href="&#106;avascript:go()"',
      'href="java&#x09;script:go()"',
      'xlink:href="javascript:go()"',
    ])
      expect([href, one(`<a ${href}>x</a>`)]).toEqual([href, ["index.html: a javascript: URL"]]);
    expect(one('<a href="/javascript-notes">x</a><p data-x="online=1"></p>')).toEqual([]);
  });

  test("a reference past Unicode is read as U+FFFD, not a crash", () => {
    expect(inlineOf('<p style="&#x110000;a"></p>').styleAttrs).toEqual(["\uFFFDa"]);
    expect(one('<p style="&#99999999;"></p>')).toEqual([]);
  });
});
