// SPDX-License-Identifier: GPL-2.0-only
// What the site tells search engines and the apps a link is shared in
// (WP-OPS-03): each page's description, address and picture, the sitemap and
// robots.txt. Used by the build and the dev server only, so none of it is in
// the browser's scripts. The Urdu is provisional until the maintainer reads it
// (#62).
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Page } from "../src/pages/page.ts";
import type { Words } from "../src/pages/prose.tsx";
import { fileOf, SITE_PAGES, type SitePageId } from "../src/pages/site.ts";

/** The site's one public address. To move the site to another domain, change it here. */
export const ORIGIN = "https://zihaf.msaeedsaeedi.com";

/**
 * Whether search engines may list the site. The launch pull request turns it
 * on (docs ch. 9, "Launch checklist"; #62). The 404 page is never listed, nor
 * is any *.workers.dev address, previews among them (public/_headers).
 */
export const OPEN: boolean = false;

/** Made by `bun run --cwd apps/web images` (scripts/images.ts). */
export const SHARE_IMAGE = {
  file: "share.png",
  width: 1200,
  height: 630,
  alt: {
    ur: "زحاف: غالب کا ایک مصرع اور اس کے چار رکن، مفاعیلن",
    en: "Zihaf: a misra by Ghalib and its four feet, mafaaiilun",
  },
} as const;
export const ICON = { file: "icon-96.png", size: 96 } as const;
export const TOUCH_ICON = { file: "apple-touch-icon.png", size: 180 } as const;

/** What a page is, in a search result or under a shared link; the type asks for one per page. */
const DESCRIPTIONS: Readonly<Record<"home" | SitePageId, Words>> = {
  home: {
    ur: "اردو شعر کا وزن دیکھنے کا مفت اوزار: ہر لفظ کا وزن، ارکان، بحر، اور وہ جگہ جہاں وزن ٹوٹا۔",
    en: "See the metre of Urdu verse: each word's weight, the feet, the bahr, and where it breaks.",
  },
  help: {
    ur: "ایک شعر کی تقطیع قدم بہ قدم، نشانوں کا مطلب، اور ٹوٹے ہوئے مصرعے کو سمجھنے کا طریقہ۔",
    en: "The taqti of one sher step by step, what the signs mean, and how to read a broken misra.",
  },
  about: {
    ur: "زحاف کیا کرتا ہے، کیوں بنا، اس کی حدود کیا ہیں، اور رابطہ کیسے کریں۔",
    en: "What Zihaf does, why it was built, its limits, and how to write to its maker.",
  },
  changelog: {
    ur: "زحاف میں تاریخ وار وہ تبدیلیاں جو شاعر کو نظر آئیں گی۔",
    en: "Changes in Zihaf that a poet would notice, by date.",
  },
  privacy: {
    ur: "زحاف کیا محفوظ کرتا ہے، کیا بھیجتا ہے، اور کب مٹا دیتا ہے۔",
    en: "What Zihaf keeps, what it sends, and when it is deleted.",
  },
  credits: {
    ur: "وہ لوگ، کتابیں اور پروگرام جن کے کام پر زحاف کھڑا ہے۔",
    en: "The people, books and software whose work Zihaf builds on.",
  },
};

/** Each page's address and description, by its file; the 404 page has neither. */
const PAGES: ReadonlyMap<string, { readonly path: string; readonly words: Words }> = new Map([
  ["index.html", { path: "", words: DESCRIPTIONS.home }],
  ...(Object.keys(SITE_PAGES) as SitePageId[]).map(
    (id) =>
      [fileOf(SITE_PAGES[id]), { path: SITE_PAGES[id].path, words: DESCRIPTIONS[id] }] as const,
  ),
]);
const NOT_FOUND = "404.html";
const NOINDEX = '<meta name="robots" content="noindex" />';

const both = (w: Words): string => `${w.ur} | ${w.en}`;
const escape = (s: string): string =>
  s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** The part of a page's <head> that search engines, chat apps and tabs read. */
export function headOf(page: Pick<Page, "file" | "title">, open: boolean = OPEN): string {
  const tags = [
    `<title>${escape(page.title)}</title>`,
    `<link rel="icon" type="image/png" sizes="${ICON.size}x${ICON.size}" href="/${ICON.file}" />`,
    `<link rel="apple-touch-icon" href="/${TOUCH_ICON.file}" />`,
  ];
  if (page.file === NOT_FOUND) return [NOINDEX, ...tags].join("\n    ");
  const at = PAGES.get(page.file);
  if (!at) throw new Error(`${page.file}: no description in integrations/search.ts`);
  const url = `${ORIGIN}/${at.path}`;
  const name = (n: string, v: string) => `<meta name="${n}" content="${escape(v)}" />`;
  const property = (n: string, v: string) => `<meta property="${n}" content="${escape(v)}" />`;
  return [
    ...(open ? [] : [NOINDEX]),
    ...tags,
    name("description", both(at.words)),
    `<link rel="canonical" href="${url}" />`,
    property("og:type", "website"),
    property("og:site_name", "زحاف | Zihaf"),
    property("og:url", url),
    property("og:title", page.title),
    property("og:description", both(at.words)),
    property("og:image", `${ORIGIN}/${SHARE_IMAGE.file}`),
    property("og:image:width", String(SHARE_IMAGE.width)),
    property("og:image:height", String(SHARE_IMAGE.height)),
    property("og:image:alt", both(SHARE_IMAGE.alt)),
    // X reads the og: tags for the rest.
    name("twitter:card", "summary_large_image"),
  ].join("\n    ");
}

/** Whole before the launch too: a page listed here still says noindex, and that is obeyed. */
export const sitemap = (): string =>
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...PAGES.values()].map((p) => `  <url><loc>${ORIGIN}/${p.path}</loc></url>\n`).join("")}</urlset>
`;

/** Nothing is disallowed: a crawler that may not fetch a page cannot see its noindex. */
export const robotsText = (): string =>
  `User-agent: *\nDisallow:\n\nSitemap: ${ORIGIN}/sitemap.xml\n`;

export async function writeSearchFiles(out: string): Promise<void> {
  await writeFile(join(out, "sitemap.xml"), sitemap());
  await writeFile(join(out, "robots.txt"), robotsText());
}
