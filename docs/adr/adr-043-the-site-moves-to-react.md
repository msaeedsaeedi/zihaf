---
id: ADR-043
title: "The site moves from Astro and Preact to React, still built as static pages"
status: accepted
---

**Context.** ADR-018 chose Astro with Preact islands for a small first load. The redesign (#142, ADR-042) makes the site one interactive application, and it needs popovers, sheets, menus, a searchable list, reordering and motion that are accessible and well finished. React has the widest choice of maintained libraries for these.

**Decision.** The maintainer decided, on 24 December 2026, to leave Astro and Preact for React, with pages generated at build time. The look stays Zihaf's own: the libraries used have no styling of their own, or none that is kept. The proposal is built with React 19, Motion (movement), Base UI (popovers, dialogs, menus, choices), cmdk (the metre search), Vaul (sheets on a phone), Sonner (notices) and Phosphor (icons).

**Consequences.** The first load grows: React alone is 59.4 KB against Preact's 5.2 KB (`docs/evidence/island-size.md`), and the first visit already misses QR-05. The maintainer accepts this for now, and speed and size are brought back within their limits before launch (#142). The engine, its worker and the data are not touched. `apps/web` stays on Astro until it is moved, in #142; that change also chooses the tool that generates the pages, and carries over the site check, the offline cache and the metre pages.

**Rejected.** Keeping Astro with React islands: with one application on the page, Astro would only add a second build to look after. Staying on Preact through `preact/compat`: each library would have to be proven on it.

**Supersedes.** ADR-018.
