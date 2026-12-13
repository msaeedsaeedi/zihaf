// SPDX-License-Identifier: GPL-2.0-only
// The site (WP-WEB-01, ADR-018): static output, Preact islands. Scripts,
// styles and fonts get content-hashed names under /_astro/ (§10 "Offline and
// caching"); the service-worker integration builds /sw.js (WP-WEB-07) and
// the data-artefacts integration adds the data and checks the build.
import preact from "@astrojs/preact";
import { defineConfig } from "astro/config";
import { dataArtefacts } from "./integrations/data-artefacts.ts";
import { serviceWorker } from "./integrations/service-worker.ts";

export default defineConfig({
  output: "static",
  // The service worker is built first, so the site check sees /sw.js too.
  integrations: [preact(), serviceWorker(), dataArtefacts()],
  build: { inlineStylesheets: "never" },
  // The engine worker is a module worker (WP-WEB-02), so it is bundled as
  // ES modules like the rest of the site.
  vite: { worker: { format: "es" } },
});
