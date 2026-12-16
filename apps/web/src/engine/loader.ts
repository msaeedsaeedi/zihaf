// SPDX-License-Identifier: GPL-2.0-only
// Loads the engine's artefacts (RS-01, §7 "Versioning", §10 "Offline and
// caching"). The manifest (version.json) is fetched fresh every time; the
// artefacts have content-hashed names, so a copy in Cache Storage is used
// as is, and only files the manifest names are kept there. Every file is
// checked against the manifest's SHA-256 before the engine sees it, so a
// truncated download or a damaged cache entry is fetched again, never used.
import type { EngineArtefacts } from "@zihaf/engine";

/** Cache Storage bucket for artefacts. */
export const ARTEFACT_CACHE = "zihaf-artefacts";

/** The artefacts the engine needs. The largest, the lexicon, is loaded last. */
const NEEDED = ["catalogue", "lexicon"] as const;
/**
 * The unknown-word model (WP-ENG-10): loaded when the manifest names it. A
 * manifest kept from before it existed does not, and must still start offline.
 */
const MODEL = "g2p";
type Key = (typeof NEEDED)[number] | typeof MODEL;

export interface ManifestEntry {
  readonly file: string;
  readonly sha256: string;
  readonly bytes: number;
}

export interface LoadDeps {
  readonly fetch: (url: string, init?: RequestInit) => Promise<Response>;
  /** Absent where Cache Storage is (private windows, some embedded views). */
  readonly caches?: Pick<CacheStorage, "open"> | undefined;
}

export interface Loaded {
  readonly artefacts: EngineArtefacts;
  readonly manifest: Readonly<Record<(typeof NEEDED)[number], ManifestEntry>> & {
    readonly g2p?: ManifestEntry;
  };
  /** Files read from Cache Storage rather than the network. */
  readonly fromCache: number;
  /**
   * Where the manifest came from: the network, or the copy kept from the
   * last load when the network failed (offline, FR-UI-03).
   */
  readonly manifestFrom: "network" | "cache";
}

export type Progress = (loaded: number, total: number) => void;

async function sha256(bytes: Uint8Array): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes as BufferSource));
  return Array.from(d, (b) => b.toString(16).padStart(2, "0")).join("");
}

function entryOf(m: Record<string, unknown>, key: string): ManifestEntry {
  const v = m[key];
  if (typeof v !== "object" || v === null) throw new Error(`version.json: no ${key}`);
  const { file, sha256: sum, bytes } = v as Partial<ManifestEntry>;
  // The file is a name under the site root; refuse anything that could
  // point elsewhere (another origin, a parent directory).
  if (typeof file !== "string" || !/^artefacts\/[\w.-]+$/.test(file) || file.includes(".."))
    throw new Error(`version.json: bad file for ${key}`);
  if (typeof sum !== "string" || !/^[0-9a-f]{64}$/.test(sum))
    throw new Error(`version.json: bad sha256 for ${key}`);
  if (typeof bytes !== "number" || !Number.isSafeInteger(bytes) || bytes < 0)
    throw new Error(`version.json: bad bytes for ${key}`);
  return { file, sha256: sum, bytes };
}

/** Reads a body, reporting each chunk's size. */
async function readBody(res: Response, onChunk: (n: number) => void): Promise<Uint8Array> {
  if (!res.body) {
    const b = new Uint8Array(await res.arrayBuffer());
    onChunk(b.length);
    return b;
  }
  const parts: Uint8Array[] = [];
  let size = 0;
  const reader = res.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    size += value.length;
    onChunk(value.length);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

export async function loadArtefacts(
  base: string,
  deps: LoadDeps,
  progress: Progress = () => {},
): Promise<Loaded> {
  const url = (path: string): string => new URL(path, base).href;
  const cache = await deps.caches?.open(ARTEFACT_CACHE).catch(() => undefined);
  // The manifest is never cached by HTTP (§10); the loader keeps a copy of
  // the last one it loaded by, so the engine starts offline (FR-UI-03).
  let text: string;
  let manifestFrom: Loaded["manifestFrom"] = "network";
  try {
    const res = await deps.fetch(url("version.json"), { cache: "no-cache" });
    if (!res.ok) throw new Error(`version.json: HTTP ${res.status}`);
    text = await res.text();
  } catch (e) {
    const kept = await cache?.match(url("version.json")).catch(() => undefined);
    const keptText = await kept?.text().catch(() => undefined);
    if (keptText === undefined) throw e;
    text = keptText;
    manifestFrom = "cache";
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("version.json is not JSON");
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw))
    throw new Error("version.json is not an object");
  const named = raw as Record<string, unknown>;
  const manifest: Loaded["manifest"] = {
    catalogue: entryOf(named, "catalogue"),
    lexicon: entryOf(named, "lexicon"),
    ...(MODEL in named ? { g2p: entryOf(named, MODEL) } : {}),
  };
  const entries: [Key, ManifestEntry][] = [
    ["catalogue", manifest.catalogue],
    ...(manifest.g2p ? [[MODEL, manifest.g2p] as [Key, ManifestEntry]] : []),
    ["lexicon", manifest.lexicon],
  ];

  // A failure to open the cache only costs the download.
  const total = entries.reduce((n, [, e]) => n + e.bytes, 0);
  let loaded = 0;
  let fromCache = 0;
  progress(0, total);
  const bytes: Partial<Record<Key, Uint8Array>> = {};
  for (const [key, entry] of entries) {
    const at = url(entry.file);
    // An entry that cannot be read counts as damaged: fetch it again.
    const hit = await cache?.match(at).catch(() => undefined);
    let b: Uint8Array | undefined = hit
      ? await hit.arrayBuffer().then(
          (a) => new Uint8Array(a),
          () => undefined,
        )
      : undefined;
    if (b && (await sha256(b)) === entry.sha256) {
      fromCache++;
      loaded += entry.bytes;
      progress(loaded, total);
    } else {
      const start = loaded;
      const r = await deps.fetch(at);
      if (!r.ok) throw new Error(`${entry.file}: HTTP ${r.status}`);
      b = await readBody(r, (n) => {
        loaded = Math.min(start + entry.bytes, loaded + n);
        progress(loaded, total);
      });
      if ((await sha256(b)) !== entry.sha256)
        throw new Error(`${entry.file}: content does not match its SHA-256`);
      loaded = start + entry.bytes;
      progress(loaded, total);
      await cache?.put(at, new Response(b as BodyInit)).catch(() => undefined);
    }
    bytes[key] = b;
  }

  // Drop artefacts of earlier versions.
  if (cache) {
    if (manifestFrom === "network")
      await cache.put(url("version.json"), new Response(text)).catch(() => undefined);
    const keep = new Set([url("version.json"), ...entries.map(([, e]) => url(e.file))]);
    for (const req of await cache.keys().catch(() => [] as readonly Request[]))
      if (!keep.has(req.url)) await cache.delete(req).catch(() => false);
  }

  const lexicon = bytes.lexicon;
  const catalogue = bytes.catalogue;
  if (!lexicon || !catalogue) throw new Error("artefacts missing");
  return {
    artefacts: {
      lexicon,
      catalogue: JSON.parse(new TextDecoder().decode(catalogue)) as unknown,
      ...(bytes.g2p ? { g2p: bytes.g2p } : {}),
    },
    manifest,
    fromCache,
    manifestFrom,
  };
}
