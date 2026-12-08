// SPDX-License-Identifier: GPL-2.0-only
// The development and held-out test split (§7 "Corpora", "Development and
// test split"): once, by poem, about 70/30. A poem's part depends only on its
// ID, so adding poems never moves another one. The held-out lines are kept
// under data/corpus/test/ with a hash list; the data lint fails if any other
// corpus file holds one of them.

import { createHash } from "node:crypto";

/** Changing the salt would re-split every poem; it is fixed for good. */
const SALT = "zihaf-split-1\0";

/** Share of poems in the held-out test part. */
export const TEST_SHARE = 0.3;

/** The part a poem belongs to, from a hash of its ID. */
export function splitOf(poem: string): "dev" | "test" {
  const h = createHash("sha256")
    .update(SALT + poem)
    .digest();
  return h.readUInt32BE(0) < TEST_SHARE * 2 ** 32 ? "test" : "dev";
}

/** A line as compared for leaks: NFC, white space collapsed. */
export const lineKey = (text: string): string => text.normalize("NFC").replace(/\s+/gu, " ").trim();

/** The hash of a line in the held-out hash list (hex SHA-256 of its key). */
export const lineHash = (text: string): string =>
  createHash("sha256").update(lineKey(text)).digest("hex");
