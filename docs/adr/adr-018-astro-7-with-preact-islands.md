---
id: ADR-018
title: "Astro 7 with Preact islands"
status: accepted
---

**Context.** Content pages need no JavaScript; the taqti editor and islah view are the only interactive parts. React and React DOM are tens of kilobytes compressed, Preact a few.

**Decision.** Astro 7 static output, built with Vite 8 and Rolldown. Islands use Preact with signals for shared editor state. Astro files hold layout only; logic lives in typed modules.

**Consequences.** Smaller first load (QR-05, QR-06); React-style components stay familiar to contributors. Whether `astro check` runs on TypeScript 7 is open (OQ-11).

**Rejected.** React islands (size); SolidJS (smaller contributor pool); a hand-built Vite site (loses content collections and image handling).
