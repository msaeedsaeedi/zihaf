---
id: ADR-043
title: "The site moves from Astro and Preact to React, still built as static pages"
status: accepted
---

**Context.** ADR-018 chose Astro with Preact islands for a small first load. The redesign (#142, ADR-042) makes the site one interactive application, and it needs popovers, sheets, menus, a searchable list, reordering and motion that are accessible and well finished. React has the widest choice of maintained libraries for these.

**Decision.** The maintainer decided, on 24 December 2026, to leave Astro and Preact for React, with pages generated at build time. The look stays Zihaf's own: the libraries used have no styling of their own, or none that is kept. The site uses React 19, Motion (movement), Base UI (popovers, dialogs, menus, choices), cmdk (the metre search), Vaul (sheets on a phone), Sonner (the notice that offers to undo *Clear*) and Phosphor (icons).

Vite 8 builds the pages, with a plugin of ours (`apps/web/integrations/static-pages.ts`) that renders each one with React's `renderToString` and writes one HTML file. The writing page is then taken over by React in the browser. On the other pages only the header and the update notice are, so a metre page is plain HTML to read.

**Consequences.** The first load grows: React alone is 59.4 KB against Preact's 5.2 KB (`docs/evidence/island-size.md`), and the first visit already misses QR-05. The maintainer accepts this for now, and speed and size are brought back within their limits before launch (#142). The engine, its worker and the data are not touched. The site check, the offline cache and the metre pages are carried over. `apps/web` no longer needs TypeScript 6 (OQ-11). Hashed files are under `/assets/`, and the first deploy after the move also keeps the live version's files from `/_astro/`.

**Rejected.** React Router's static build: it writes a data file beside every page, about 308 files before the assets against the budget of 400 (QR-15), and runs React over every page. Keeping Astro with React islands: with one application on the page, Astro would only add a second build to look after. Staying on Preact through `preact/compat`: each library would have to be proven on it.

**Supersedes.** ADR-018.

**Changed since.** The metre pages are gone: a metre's details are in the bahr dialog (ADR-045).
