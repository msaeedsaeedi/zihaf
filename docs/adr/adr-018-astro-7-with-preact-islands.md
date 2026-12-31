---
id: ADR-018
title: "Astro 7 with Preact islands"
status: superseded
---

**Context.** Content pages need no JavaScript; the taqti editor and islah view are the only interactive parts. React and React DOM are tens of kilobytes compressed, Preact a few.

**Decision.** Astro 7 static output, built with Vite 8 and Rolldown. Islands use Preact with signals for shared editor state. Astro files hold layout only; logic lives in typed modules.

**Consequences.** Smaller first load (QR-05, QR-06); React-style components stay familiar to contributors. `astro check` does not run on TypeScript 7.0 (OQ-11, closed).

**Rejected.** React islands (size); SolidJS (smaller contributor pool); a hand-built Vite site (loses content collections and image handling).

**Amended 6 December 2026.** The toolchain spike (`docs/evidence/toolchain-spike/`) confirmed Astro 7.4, Preact 11 and signals with a static build. `apps/web` pins TypeScript 6 as a dev dependency for `astro check` only; the rest of the workspace uses TypeScript 7. Revisit when TypeScript 7.1 and `@astrojs/ts-content-mapper` are stable.

**Amended 20 December 2026.** The rest of the workspace uses TypeScript 7.1.2. `apps/web` stays on TypeScript 6, because `@astrojs/check` 0.9.12 accepts only TypeScript 5 and 6 (OQ-11).

**Amended 11 December 2026.** The site (WP-WEB-01) pins Astro 7.5.0, `@astrojs/preact` 6.1.7, Preact 11.3.0 and `@preact/signals` 2.12.0, the current releases; `astro check` still runs on TypeScript 6.0.3.

**Supersedes.** ADR-005.

**Superseded.** By ADR-043. `apps/web` stays as described here until it is moved (#142).
