// SPDX-License-Identifier: GPL-2.0-only
// Every page of the site as HTML (ADR-043). Runs at build time and in the dev
// server, never in the browser.
import { renderToString } from "react-dom/server";
import { Home } from "./pages/Home.tsx";
import type { Page } from "./pages/page.ts";
import { type Content, plainPages } from "./pages/plain.tsx";
import { BEFORE, BEFORE_HOME } from "./prefs.ts";

export const pages = (content: Content): Page[] => [
  {
    file: "index.html",
    entry: "home",
    title: "زحاف | Zihaf",
    before: `${BEFORE}${BEFORE_HOME}`,
    body: `<div id="root">${renderToString(<Home />)}</div>`,
  },
  ...plainPages(content),
];
