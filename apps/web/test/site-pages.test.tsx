// SPDX-License-Identifier: GPL-2.0-only
// The site's pages are listed once (src/pages/site.ts, WP-OPS-03). The paths
// are written out here too, so a page that leaves the list by accident fails.
import { describe, expect, test } from "bun:test";
import { renderToString } from "react-dom/server";
import { Footer } from "../src/pages/frame.tsx";
import { plainPages } from "../src/pages/plain.tsx";

const PATHS = ["help/", "about/", "changelog/", "privacy/", "credits/"];
const built = plainPages({ bundled: [], changelog: [{ date: "2026-12-13", changes: [] }] });

describe("WP-OPS-03 the site's pages", () => {
  test("each is built, beside the 404", () => {
    expect(built.map((p) => p.file).sort()).toEqual(
      ["404.html", ...PATHS.map((p) => `${p}index.html`)].sort(),
    );
  });

  test("each has a title of its own in both languages, which is also its heading", () => {
    const own = built.filter((p) => PATHS.includes(p.file.replace("index.html", "")));
    expect(new Set(own.map((p) => p.title)).size).toBe(PATHS.length);
    for (const { title, body } of own) {
      const [ur = "", en = "", site] = title.split(" | ");
      expect(site).toBe("زحاف");
      const h1 = /<h1>(.*?)<\/h1>/.exec(body)?.[1] ?? "";
      expect(h1).toContain(`>${ur}<`);
      expect(h1).toContain(`>${en.replace("'", "&#x27;")}<`);
    }
  });

  test("the footer links to each, in this order, after the source", () => {
    const links = [...renderToString(<Footer />).matchAll(/href="([^"]*)"/g)].map((m) => m[1]);
    expect(links).toEqual(["https://github.com/msaeedsaeedi/zihaf", ...PATHS.map((p) => `/${p}`)]);
  });
});
