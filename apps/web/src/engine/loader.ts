// SPDX-License-Identifier: GPL-2.0-only
// Loads the engine's artefacts (RS-01, §7 "Versioning", §10 "Offline and
// caching"). The script knows the files it was built with, so it starts by
// them without asking the server (ADR-044); only if that fails is the manifest
// (version.json) fetched, fresh. The artefacts have content-hashed names, so a
// copy in Cache Storage is used as is, and only files the manifest names are
// kept there. Every file is checked against its SHA-256 before the engine sees
// it, so a truncated download or a damaged cache entry is fetched again, never
// used.
//
// For a minute or two after a deploy the edge can answer with either version
// (#166), so a manifest may name a file that is gone or not there yet, or an
// artefact of another format. Then the manifest is read again, with growing
// waits, before the load fails.
import { CATALOGUE_FORMAT, G2P_FORMAT, LEXICON_FORMAT } from "@zihaf/engine/internal";
import type { EngineArtefacts } from "@zihaf/engine";

/** Cache Storage bucket for artefacts. */
export const ARTEFACT_CACHE = "zihaf-artefacts";

/** The artefacts the engine needs. */
const NEEDED = ["catalogue", "lexicon"] as const;
/**
 * The unknown-word model (WP-ENG-10): loaded when the manifest names it. A
 * manifest kept from before it existed does not, and must still start offline.
 */
const MODEL = "g2p";
type Key = (typeof NEEDED)[number] | typeof MODEL;

/** The artefact formats this script's engine reads. */
const FORMAT: Readonly<Record<Key, number>> = {
  catalogue: CATALOGUE_FORMAT,
  lexicon: LEXICON_FORMAT,
  g2p: G2P_FORMAT,
};

/** Waits before each new try, in ms: a minute in all. */
const WAITS = [1000, 2000, 4000, 8000, 15_000, 30_000];

/** The manifest and the rest of the site are of different versions. */
class ChangeoverError extends Error {}

export interface ManifestEntry {
  readonly file: string;
  readonly sha256: string;
  readonly bytes: number;
}

export interface LoadDeps {
  readonly fetch: (url: string, init?: RequestInit) => Promise<Response>;
  /** Absent where Cache Storage is (private windows, some embedded views). */
  readonly caches?: Pick<CacheStorage, "open"> | undefined;
  /** The manifest of the files this script was built with; checked like any other. */
  readonly built?: unknown;
  /** Waits between tries; a timer unless a test replaces it. */
  readonly wait?: (ms: number) => Promise<void>;
}

export interface Loaded {
  readonly artefacts: EngineArtefacts;
  readonly manifest: Readonly<Record<(typeof NEEDED)[number], ManifestEntry>> & {
    readonly g2p?: ManifestEntry;
  };
  /** Files read from Cache Storage rather than the network. */
  readonly fromCache: number;
  /**
   * Where the manifest came from: this script's own build, the network, or the
   * copy kept from the last load when the network failed (offline, FR-UI-03).
   */
  readonly manifestFrom: "build" | "network" | "cache";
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
  const wait = deps.wait ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  // A new try counts from zero again; what is shown never goes back.
  let shown = 0;
  const forward: Progress = (loaded, total) => {
    if (loaded < shown) return;
    shown = loaded;
    progress(loaded, total);
  };
  if (deps.built !== undefined)
    try {
      return await loadFrom(JSON.stringify(deps.built), "build", base, deps, forward);
    } catch {
      // Its files are not there: gone with a later deploy, or this is a new
      // version's first start, offline. The manifest decides, and reports.
    }
  for (const ms of WAITS)
    try {
      return await loadOnce(base, deps, forward);
    } catch (e) {
      if (!(e instanceof ChangeoverError)) throw e;
      await wait(ms);
    }
  return loadOnce(base, deps, forward);
}

const openCache = (deps: LoadDeps): Promise<Cache | undefined> | undefined =>
  deps.caches?.open(ARTEFACT_CACHE).catch(() => undefined);

async function loadOnce(base: string, deps: LoadDeps, progress: Progress): Promise<Loaded> {
  const url = new URL("version.json", base).href;
  // The manifest is never cached by HTTP (§10); the loader keeps a copy of
  // the last one it loaded by, so the engine starts offline (FR-UI-03).
  let text: string;
  let from: Loaded["manifestFrom"] = "network";
  try {
    const res = await deps.fetch(url, { cache: "no-cache" });
    if (!res.ok) throw new Error(`version.json: HTTP ${res.status}`);
    text = await res.text();
  } catch (e) {
    const kept = await (await openCache(deps))?.match(url).catch(() => undefined);
    const keptText = await kept?.text().catch(() => undefined);
    if (keptText === undefined) throw e;
    text = keptText;
    from = "cache";
  }
  return loadFrom(text, from, base, deps, progress);
}

/** Loads the files a manifest names. */
async function loadFrom(
  text: string,
  manifestFrom: Loaded["manifestFrom"],
  base: string,
  deps: LoadDeps,
  progress: Progress,
): Promise<Loaded> {
  const url = (path: string): string => new URL(path, base).href;
  const cache = await openCache(deps);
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

  // Before any download. A manifest kept for offline use will not change by
  // waiting, so there it is an error at once. One without a format is left
  // for the engine to check.
  for (const [key] of entries) {
    const { format } = named[key] as { format?: unknown };
    if (format === undefined || format === FORMAT[key]) continue;
    const problem = `version.json: ${key} has format ${JSON.stringify(format)}, expected ${FORMAT[key]}`;
    throw manifestFrom === "network" ? new ChangeoverError(problem) : new Error(problem);
  }

  // A failure to open the cache only costs the download.
  const total = entries.reduce((n, [, e]) => n + e.bytes, 0);
  let loaded = 0;
  let fromCache = 0;
  progress(0, total);
  const add = (n: number): void => {
    loaded += n;
    progress(loaded, total);
  };
  const load = async (entry: ManifestEntry): Promise<Uint8Array> => {
    const at = url(entry.file);
    // An entry that cannot be read counts as damaged: fetch it again.
    const hit = await cache?.match(at).catch(() => undefined);
    const kept = await hit?.arrayBuffer().then(
      (a) => new Uint8Array(a),
      () => undefined,
    );
    if (kept && (await sha256(kept)) === entry.sha256) {
      fromCache++;
      add(entry.bytes);
      return kept;
    }
    // Asked of the server even if the browser has an answer: the host marks
    // these immutable for a year, its 404s included.
    const r = await deps.fetch(at, { cache: "no-cache" });
    if (!r.ok) {
      const problem = `${entry.file}: HTTP ${r.status}`;
      throw r.status === 404 && manifestFrom === "network"
        ? new ChangeoverError(problem)
        : new Error(problem);
    }
    let counted = 0;
    const b = await readBody(r, (n) => {
      const more = Math.min(n, entry.bytes - counted);
      counted += more;
      add(more);
    });
    if ((await sha256(b)) !== entry.sha256)
      throw new Error(`${entry.file}: content does not match its SHA-256`);
    add(entry.bytes - counted);
    await cache?.put(at, new Response(b as BodyInit)).catch(() => undefined);
    return b;
  };
  // Together, and all of them ended before a failure is reported: none runs on
  // into the next try, which finds in the cache what did come.
  const ended = await Promise.allSettled(entries.map(([, e]) => load(e)));
  const bytes: Partial<Record<Key, Uint8Array>> = {};
  for (const [i, [key]] of entries.entries()) {
    const one = ended[i];
    if (one?.status === "rejected") throw one.reason;
    if (one) bytes[key] = one.value;
  }

  // Drop artefacts of earlier versions.
  if (cache) {
    if (manifestFrom !== "cache")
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
