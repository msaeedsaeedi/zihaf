// SPDX-License-Identifier: GPL-2.0-only
// The files a page asks for, when this server does not have them (ADR-054,
// #166). For a moment after a deploy a server can give out the new page and
// not yet its scripts. The deploy puts them in KV before it goes live
// (scripts/new-files.ts), and the host runs the script for a file it lacks.
import type { Env } from "./env.ts";

/** As the host sends them; .bin as public/_headers has it, so it is compressed. */
const TYPES: ReadonlyMap<string, string> = new Map([
  ["js", "text/javascript; charset=utf-8"],
  ["css", "text/css; charset=utf-8"],
  ["woff2", "font/woff2"],
  ["json", "application/json"],
  ["bin", "application/x-protobuf"],
  ["webp", "image/webp"],
]);

/** The folders whose files pages ask for. A page itself never comes from KV. */
export const FOLDERS = ["artefacts", "assets", "help"] as const;
const FILE = new RegExp(`^(?:${FOLDERS.join("|")})/[\\w.-]+\\.([a-z0-9]+)$`);

/** The content type of a file kept in KV; null for a path that is never there. */
export const fileType = (path: string): string | null =>
  TYPES.get(FILE.exec(path)?.[1] ?? "") ?? null;

/**
 * The file from KV, or null when it is not there. A store that fails or is
 * over its daily limit is the same as one without the file: a 404, as before.
 */
export async function newFile(files: Env["FILES"], path: string): Promise<Response | null> {
  const type = fileType(path);
  if (!files || type === null) return null;
  let body: ReadableStream | null;
  try {
    body = await files.get(path, "stream");
  } catch {
    return null;
  }
  if (body === null) return null;
  return new Response(body, {
    headers: {
      "content-type": type,
      "cache-control": "public, max-age=300",
      // public/_headers does not reach what the script answers. A web worker
      // is held by its own script's policy (§10), so it gets one here.
      "content-security-policy": "default-src 'none'; script-src 'self'; connect-src 'self'",
    },
  });
}
