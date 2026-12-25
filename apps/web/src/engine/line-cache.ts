// SPDX-License-Identifier: GPL-2.0-only
// The worker's line cache (FR-TAQ-04, RS-02): one line's result by its text
// and the hash of the resolved configuration, so an edit rescans only the
// lines that changed. Least recently used results go first. The cache lives
// with one engine, so a new engine (new artefacts) starts a new cache.
import type { LineResult } from "@zihaf/engine";

/** Two full poems at the worker's 1,000-line ceiling. */
export const LINE_CACHE_SIZE = 2000;

export interface LineCache {
  get(config: string, text: string): LineResult | undefined;
  set(config: string, text: string, result: LineResult): void;
  readonly size: number;
}

export function createLineCache(max: number = LINE_CACHE_SIZE): LineCache {
  const map = new Map<string, LineResult>();
  // A NUL cannot occur in a configuration hash, so keys never collide.
  const key = (config: string, text: string): string => `${config}\u0000${text}`;
  return {
    get(config, text) {
      const k = key(config, text);
      const r = map.get(k);
      if (r !== undefined) {
        // Map keeps insertion order: moving a hit to the end makes the
        // first key the least recently used.
        map.delete(k);
        map.set(k, r);
      }
      return r;
    },
    set(config, text, result) {
      const k = key(config, text);
      map.delete(k);
      map.set(k, result);
      if (map.size > max) {
        const oldest = map.keys().next();
        if (!oldest.done) map.delete(oldest.value);
      }
    },
    get size() {
      return map.size;
    },
  };
}
