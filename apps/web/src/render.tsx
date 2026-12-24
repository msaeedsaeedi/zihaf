// SPDX-License-Identifier: GPL-2.0-only
// Every page of the site as HTML (ADR-043). Runs at build time and in the dev
// server, never in the browser.
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { loadMetrePages } from "./metres/catalogue.ts";
import { Footer, PageHeader, Skip } from "./pages/frame.tsx";
import { Home } from "./pages/Home.tsx";
import { Metre, MetreIndex, NotFound } from "./pages/metres.tsx";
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

const SITE = "زحاف · Zihaf";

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
  return { file, entry: "page", title: `${title} · زحاف`, before: BEFORE, body };
}

export function pages(): Page[] {
  const metres = loadMetrePages();
  return [
    {
      file: "index.html",
      entry: "home",
      title: SITE,
      before: `${BEFORE}${BEFORE_HOME}`,
      body: `<div id="root">${renderToString(<Home />)}</div>`,
    },
    plain("404.html", "صفحہ نہیں ملا · Not found", <NotFound />),
    plain("metres/index.html", "بحریں · Metres", <MetreIndex pages={metres} />),
    ...metres.map((m) =>
      plain(`metres/${m.id}/index.html`, `${m.nameUr} · ${m.nameEn}`, <Metre page={m} />),
    ),
  ];
}
