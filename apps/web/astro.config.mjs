// SPDX-License-Identifier: GPL-2.0-only
// The site (WP-WEB-01, ADR-018): static output, Preact islands. Scripts,
// styles and fonts get content-hashed names under /_astro/ (§10 "Offline and
// caching"); apps/web/build.sh adds the data artefacts afterwards.
import preact from "@astrojs/preact";
import { defineConfig } from "astro/config";

export default defineConfig({
  output: "static",
  integrations: [preact()],
  build: { inlineStylesheets: "never" },
});
