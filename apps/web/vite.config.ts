// SPDX-License-Identifier: GPL-2.0-only
// The site (ADR-043): React, with every page rendered to HTML at build time.
// Scripts, styles and fonts get content-hashed names under /assets/ (§10
// "Offline and caching").
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { adoptedStyles } from "./integrations/csp.ts";
import { artefactServer } from "./integrations/data-artefacts.ts";
import { metreFeet } from "./integrations/metre-feet.ts";
import { ownArtefacts } from "./integrations/own-artefacts.ts";
import { staticPages } from "./integrations/static-pages.ts";

export default defineConfig({
  plugins: [adoptedStyles(), react(), metreFeet(), ownArtefacts(), artefactServer(), staticPages()],
  // The engine worker is a module worker (WP-WEB-02).
  worker: { format: "es", plugins: () => [ownArtefacts()] },
});
