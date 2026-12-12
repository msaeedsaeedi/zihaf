// SPDX-License-Identifier: GPL-2.0-only
// The site (WP-WEB-01, ADR-018): static output, Preact islands. Scripts,
// styles and fonts get content-hashed names under /_astro/ (§10 "Offline and
// caching"); the data-artefacts integration adds the data and checks the
// build.
import preact from "@astrojs/preact";
import { defineConfig } from "astro/config";
import { dataArtefacts } from "./integrations/data-artefacts.ts";

export default defineConfig({
  output: "static",
  integrations: [preact(), dataArtefacts()],
  build: { inlineStylesheets: "never" },
  // The engine worker is a module worker (WP-WEB-02), so it is bundled as
  // ES modules like the rest of the site.
  vite: { worker: { format: "es" } },
});
