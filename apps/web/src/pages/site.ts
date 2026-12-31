// SPDX-License-Identifier: GPL-2.0-only
// The site's own pages, listed once: the build (plain.tsx), the footer, the
// site check and /llms.txt read this list. To add a page, add it here, its
// footer label to i18n/messages.ts and its content to plain.tsx; the paths
// written out in site-pages.test.tsx and agent-files.test.ts then ask for it
// too. The footer brings this file into the browser's scripts, so a page's
// content does not belong here.
import type { MessageKey } from "../i18n/messages.ts";
import type { Words } from "./prose.tsx";

export interface SitePage {
  /** Its folder in the site, and so its address: `/<path>`. */
  readonly path: `${string}/`;
  /** The page's heading and the title of its tab. */
  readonly title: Words;
  /** The footer's label for it. */
  readonly label: MessageKey;
  /** What it holds, for /llms.txt. */
  readonly about: string;
}

/** In the footer's order. */
export const SITE_PAGES = {
  help: {
    path: "help/",
    title: { ur: "استعمال کا طریقہ", en: "How to use" },
    label: "footer.help",
    about:
      "one sher step by step, the signs, a misra that does not fit and how to report a mistake",
  },
  about: {
    path: "about/",
    title: { ur: "زحاف کے بارے میں", en: "About Zihaf" },
    label: "footer.about",
    about: "what it does, why it was built, its limits and how to write",
  },
  changelog: {
    path: "changelog/",
    title: { ur: "نیا کیا ہے", en: "What's new" },
    label: "footer.changelog",
    about: "changes a poet would notice, by date",
  },
  privacy: {
    path: "privacy/",
    title: { ur: "رازداری کی پالیسی", en: "Privacy policy" },
    label: "footer.privacy",
    about: "what the site keeps and sends",
  },
  credits: {
    path: "credits/",
    title: { ur: "اعتراف", en: "Credits" },
    label: "footer.credits",
    about: "whose work this builds on",
  },
} as const satisfies Readonly<Record<string, SitePage>>;

export type SitePageId = keyof typeof SITE_PAGES;
export const SITE_PAGE_LIST: readonly SitePage[] = Object.values(SITE_PAGES);

/** The file a page is built as. */
export const fileOf = (p: SitePage): string => `${p.path}index.html`;
