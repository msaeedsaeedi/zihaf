// SPDX-License-Identifier: GPL-2.0-only
// The engine worker (ADR-001, WP-WEB-02): the engine off the main thread.
// The page sends `init` with the site root, then `run` and `cancel`
// requests (protocol.ts).
import { createEngine } from "@zihaf/engine";
import { artefacts as built } from "virtual:zihaf-artefacts";
import { createHost } from "./host.ts";
import { loadArtefacts } from "./loader.ts";
import type { Reply } from "./protocol.ts";

const post = (reply: Reply): void => postMessage(reply);

const host = createHost({
  post,
  load: async (base, progress) => {
    const { artefacts, manifest } = await loadArtefacts(
      base,
      {
        fetch: (u, i) => fetch(u, i),
        caches: typeof caches === "undefined" ? undefined : caches,
        built,
      },
      progress,
    );
    return {
      engine: createEngine(artefacts),
      artefacts: {
        catalogue: manifest.catalogue.sha256,
        lexicon: manifest.lexicon.sha256,
        g2p: manifest.g2p?.sha256 ?? null,
      },
    };
  },
});

addEventListener("message", (e: MessageEvent) => host.handle(e.data));
