// SPDX-License-Identifier: GPL-2.0-only
// Search and sharing (WP-OPS-03, #62): what each page tells a search engine
// and a chat app, and what stays out of search. The paths and the address are
// written out here, so one that changes by accident fails.
import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import { parseHeaders } from "../integrations/headers.ts";
import { headOf, OPEN, robotsText, SHARE_IMAGE, sitemap } from "../integrations/search.ts";
import { plainPages } from "../src/pages/plain.tsx";

const SITE = "https://zihaf.msaeedsaeedi.com";
const PATHS = ["", "help/", "about/", "changelog/", "privacy/", "credits/"];
const PUBLIC = join(import.meta.dir, "..", "public");
const page = (path: string, title = "ع | A") => ({ file: `${path}index.html`, title });
/** The content of a page's meta tag, by its name or property. */
const meta = (head: string, name: string): string | undefined =>
  new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)" />`).exec(head)?.[1];

describe("WP-OPS-03 search and sharing", () => {
  test("each page has a description of its own, in Urdu and English", () => {
    const seen = PATHS.map((p) => meta(headOf(page(p)), "description") ?? "");
    expect(new Set(seen).size).toBe(PATHS.length);
    for (const d of seen) {
      const [ur = "", en = ""] = d.split(" | ");
      expect(ur).toMatch(/^[\u0600-\u06ff]/);
      expect(en).toMatch(/^[A-Z]/);
      // Search engines cut near 160 characters, chat apps sooner: the Urdu is whole.
      expect(ur.length).toBeLessThanOrEqual(120);
      expect(d.length).toBeLessThanOrEqual(220);
    }
  });

  test("each page names its own address, whatever address it was opened at", () => {
    for (const p of PATHS) {
      const head = headOf(page(p));
      expect(head).toContain(`<link rel="canonical" href="${SITE}/${p}" />`);
      expect(meta(head, "og:url")).toBe(`${SITE}/${p}`);
    }
  });

  test("a shared link shows the page's title and description, with a large picture", () => {
    const head = headOf(page("help/", "ا | How & why"));
    expect(meta(head, "og:title")).toBe("ا | How &amp; why");
    expect(meta(head, "og:description")).toBe(meta(head, "description"));
    expect(meta(head, "og:type")).toBe("website");
    expect(meta(head, "og:image")).toBe(`${SITE}/share.png`);
    expect(meta(head, "og:image:alt")).toBeTruthy();
    expect(meta(head, "twitter:card")).toBe("summary_large_image");
  });

  test("a quote in a title cannot end the attribute it stands in", () => {
    expect(meta(headOf(page("help/", 'a "b" <c>')), "og:title")).toBe("a &quot;b&quot; &lt;c&gt;");
  });

  test("the 404 page is never in search, has no address and is not described", () => {
    for (const open of [true, false]) {
      const head = headOf({ file: "404.html", title: "x" }, open);
      expect(meta(head, "robots")).toBe("noindex");
      expect(head).not.toMatch(/canonical|og:|description/);
    }
  });

  test("the other pages are out of search until the launch opens them", () => {
    // The launch pull request turns OPEN on, and this line with it (#62).
    expect(OPEN).toBe(false);
    for (const p of PATHS) {
      expect(meta(headOf(page(p)), "robots")).toBe("noindex");
      expect(meta(headOf(page(p), true), "robots")).toBeUndefined();
    }
  });

  test("a page the site does not list is an error, not a page without a description", () => {
    expect(() => headOf(page("nope/"))).toThrow("nope/index.html");
  });

  test("the sitemap lists every page once and not the 404; robots.txt names it", () => {
    const listed = [...sitemap().matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]);
    expect(listed).toEqual(PATHS.map((p) => `${SITE}/${p}`));
    expect(robotsText()).toContain(`\nSitemap: ${SITE}/sitemap.xml\n`);
    // A crawler that may not fetch a page cannot see its noindex.
    expect(robotsText()).not.toMatch(/^Disallow: ./m);
  });

  test("the pages built are the pages described", () => {
    for (const p of plainPages({ bundled: [], changelog: [] }))
      expect(() => headOf(p)).not.toThrow();
  });
});

describe("WP-OPS-03 the pictures", () => {
  /** A PNG's width and height, from its header. */
  const size = async (file: string): Promise<[number, number]> => {
    const b = Buffer.from(await Bun.file(join(PUBLIC, file)).arrayBuffer());
    expect(b.subarray(1, 4).toString()).toBe("PNG");
    return [b.readUInt32BE(16), b.readUInt32BE(20)];
  };
  test("the share picture is 1200 × 630, as its tags say, and small enough for chat apps", async () => {
    expect(await size("share.png")).toEqual([1200, 630]);
    expect(SHARE_IMAGE).toMatchObject({ width: 1200, height: 630 });
    expect(Bun.file(join(PUBLIC, "share.png")).size).toBeLessThan(300 * 1024);
  });
  test("the icons are square, and the pages name them", async () => {
    expect(await size("icon-96.png")).toEqual([96, 96]);
    expect(await size("apple-touch-icon.png")).toEqual([180, 180]);
    for (const head of [headOf(page("")), headOf({ file: "404.html", title: "x" })]) {
      expect(head).toContain(
        '<link rel="icon" type="image/png" sizes="96x96" href="/icon-96.png" />',
      );
      expect(head).toContain('<link rel="apple-touch-icon" href="/apple-touch-icon.png" />');
    }
  });
});

test("WP-OPS-03 previews stay out of search, and the site itself is not held back", async () => {
  const rules = parseHeaders(await Bun.file(join(PUBLIC, "_headers")).text());
  const held = (url: string): boolean =>
    rules.some(
      (r) =>
        (r.pattern.test(url) || r.pattern.test(new URL(url).pathname)) &&
        r.set.some(([n, v]) => n === "x-robots-tag" && v === "noindex"),
    );
  expect(held("https://pr-1-zihaf.someone.workers.dev/help/")).toBe(true);
  expect(held("https://zihaf.someone.workers.dev/")).toBe(true);
  expect(held(`${SITE}/`)).toBe(false);
});
