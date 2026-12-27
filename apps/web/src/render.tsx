// SPDX-License-Identifier: GPL-2.0-only
// Every page of the site as HTML (ADR-043). Runs at build time and in the dev
// server, never in the browser.
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { Changelog, CHANGELOG_TITLE } from "./pages/Changelog.tsx";
import { type Bundled, Credits, CREDITS_TITLE } from "./pages/Credits.tsx";
import { Footer, PageHeader, Skip } from "./pages/frame.tsx";
import { Home } from "./pages/Home.tsx";
import { NotFound } from "./pages/NotFound.tsx";
import { Privacy, PRIVACY_TITLE } from "./pages/Privacy.tsx";
import { BEFORE, BEFORE_HOME } from "./prefs.ts";
import { Providers } from "./ui/Providers.tsx";

/** The script a page runs: the whole writing page, or a page's header. */
export type Entry = "home" | "page";
export interface Page {
  /** Its file in the build, and so its path. */
  readonly file: string;
  readonly entry: Entry;
  readonly title: string;
  /** The script that runs before the first paint. */
  readonly before: string;
  readonly body: string;
}

const SITE = "زحاف | Zihaf";

function plain(file: string, title: string, main: ReactNode): Page {
  const body = [
    renderToString(<Skip />),
    `<div id="top">${renderToString(
      <Providers>
        <PageHeader />
      </Providers>,
    )}</div>`,
    renderToString(
      <main id="main" className="page">
        {main}
      </main>,
    ),
    renderToString(<Footer />),
    '<div id="notice"></div>',
  ].join("");
  return { file, entry: "page", title: `${title} | زحاف`, before: BEFORE, body };
}

/**
 * The pages; `bundled` is what the browser build carries, for the credits
 * page, and `commit` is what CI builds from, for the what's new page. No other
 * page may hold the commit: the writing page is part of the service worker's
 * version, so each deploy would be announced as an update.
 */
export function pages(bundled: readonly Bundled[] = [], commit: string | null = null): Page[] {
  return [
    {
      file: "index.html",
      entry: "home",
      title: SITE,
      before: `${BEFORE}${BEFORE_HOME}`,
      body: `<div id="root">${renderToString(<Home />)}</div>`,
    },
    plain("404.html", "صفحہ نہیں ملا | Not found", <NotFound />),
    plain("privacy/index.html", `${PRIVACY_TITLE.ur} | ${PRIVACY_TITLE.en}`, <Privacy />),
    plain(
      "credits/index.html",
      `${CREDITS_TITLE.ur} | ${CREDITS_TITLE.en}`,
      <Credits bundled={bundled} />,
    ),
    plain(
      "changelog/index.html",
      `${CHANGELOG_TITLE.ur} | ${CHANGELOG_TITLE.en}`,
      <Changelog commit={commit} />,
    ),
  ];
}
