// SPDX-License-Identifier: GPL-2.0-only
// The pinned legacy dump (WP-DAT-01): downloaded from the upstream commit
// the oracle runs, or read from a local copy; either way its SHA-256 must
// match.

import { createHash } from "node:crypto";

export const DUMP_URL =
  "https://raw.githubusercontent.com/sayedzeeshan/Aruuz/058fcd6/Aruuz.Website/DB/AruuzDB.sql";
export const DUMP_SHA256 = "fce73b822453c412ed79a3071486341ffb38e61d9a1d4bb689ede245d9f2d9f8";

/** The dump as text, checked against DUMP_SHA256. */
export async function loadDump(path?: string): Promise<{ text: string; sha: string }> {
  const bytes = path
    ? new Uint8Array(await Bun.file(path).arrayBuffer())
    : new Uint8Array(await (await fetch(DUMP_URL)).arrayBuffer());
  const sha = createHash("sha256").update(bytes).digest("hex");
  if (sha !== DUMP_SHA256) throw new Error(`dump SHA-256 ${sha}, expected ${DUMP_SHA256}`);
  return { text: new TextDecoder("utf-8", { fatal: true }).decode(bytes), sha };
}
