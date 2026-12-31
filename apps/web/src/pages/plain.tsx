// SPDX-License-Identifier: GPL-2.0-only
// The pages that are text with a header: those of site.ts and the 404. Runs
// at build time and in the dev server, never in the browser (ADR-043).
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { BEFORE } from "../prefs.ts";
import { Providers } from "../ui/Providers.tsx";
import { About } from "./About.tsx";
import { Changelog, type Day } from "./Changelog.tsx";
import { type Bundled, Credits } from "./Credits.tsx";
import { Footer, PageHeader, Skip } from "./frame.tsx";
import { Help } from "./Help.tsx";
import { NotFound } from "./NotFound.tsx";
import type { Page } from "./page.ts";
import { Privacy } from "./Privacy.tsx";
import { fileOf, SITE_PAGES, type SitePageId } from "./site.ts";

/** What the build reads from outside the source, for the pages that show it. */
export interface Content {
  /** The packages the browser build carries, for the credits page. */
  readonly bundled: readonly Bundled[];
  /** The changelog's days, newest first (integrations/changelog.ts). */
  readonly changelog: readonly Day[];
}

/** Each page's content; the type asks for one per page of site.ts. */
const BODY: Readonly<Record<SitePageId, (c: Content) => ReactNode>> = {
  help: () => <Help />,
  about: () => <About />,
  changelog: (c) => <Changelog days={c.changelog} />,
  privacy: () => <Privacy />,
  credits: (c) => <Credits bundled={c.bundled} />,
};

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

export const plainPages = (content: Content): Page[] => [
  plain("404.html", "صفحہ نہیں ملا | Not found", <NotFound />),
  ...(Object.keys(SITE_PAGES) as SitePageId[]).map((id) => {
    const { title } = SITE_PAGES[id];
    return plain(fileOf(SITE_PAGES[id]), `${title.ur} | ${title.en}`, BODY[id](content));
  }),
];
