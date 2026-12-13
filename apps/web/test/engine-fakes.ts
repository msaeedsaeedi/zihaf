// SPDX-License-Identifier: GPL-2.0-only
// Test doubles for the engine worker's tests: the built site's files served
// by a fake fetch, and an in-memory Cache Storage.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { DIST } from "@zihaf/data/version";
import { siteManifest } from "../integrations/data-artefacts.ts";

export const BASE = "https://zihaf.test/";

/** Lines from the CLI's tests: two of Ghalib's, one prose, one unknown word. */
export const LINES = [
  "ہزاروں خواہشیں ایسی کہ ہر خواہش پہ دم نکلے",
  "دلِ ناداں تجھے ہوا کیا ہے",
  "میں کل بازار گیا تھا اور وہاں سے سبزی خریدی",
  "ززکیٔ",
];

export interface FakeSite {
  readonly fetch: (url: string, init?: RequestInit) => Promise<Response>;
  /** URLs fetched, in order. */
  readonly fetched: string[];
  /** Replaces a file's body (to corrupt it) or the manifest. */
  readonly override: (path: string, body: Uint8Array | string) => void;
}

export async function fakeSite(): Promise<FakeSite> {
  const files = new Map<string, Uint8Array | string>();
  // The site as a local build makes it: no commit, whatever CI sets.
  const manifest = await siteManifest(undefined, null);
  files.set("version.json", manifest);
  for (const { file } of Object.values(JSON.parse(manifest) as Record<string, { file: string }>))
    files.set(file, new Uint8Array(await readFile(join(DIST, file.slice("artefacts/".length)))));
  const fetched: string[] = [];
  return {
    fetched,
    override: (path, body) => void files.set(path, body),
    fetch: async (url) => {
      fetched.push(url);
      const body = url.startsWith(BASE) ? files.get(url.slice(BASE.length)) : undefined;
      return body === undefined
        ? new Response("not found", { status: 404 })
        : new Response(body as BodyInit, { status: 200 });
    },
  };
}

/** Cache Storage in memory, with only what the loader uses. */
export function fakeCaches(): {
  caches: Pick<CacheStorage, "open">;
  store: Map<string, Uint8Array>;
} {
  const store = new Map<string, Uint8Array>();
  const cache = {
    match: async (url: string) => {
      const b = store.get(url);
      return b === undefined ? undefined : new Response(b as BodyInit);
    },
    put: async (url: string, res: Response) => {
      store.set(url, new Uint8Array(await res.arrayBuffer()));
    },
    keys: async () => [...store.keys()].map((u) => new Request(u)),
    delete: async (req: Request) => store.delete(req.url),
  };
  return { caches: { open: async () => cache as unknown as Cache }, store };
}
