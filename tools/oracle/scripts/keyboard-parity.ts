// SPDX-License-Identifier: GPL-2.0-only
// Writes apps/web/test/fixtures/keyboard-legacy.json: legacy's phonetic key
// map, from its own code at the pinned commit (FR-UI-02, WP-WEB-06).
// `bun run --cwd tools/oracle parity:keyboard [path/to/keyboard.js]`.
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { KEYBOARD_SHA256, KEYBOARD_URL, legacyKeys, loadKeyboard } from "../src/keyboard.ts";

const keys = legacyKeys(await loadKeyboard(process.argv[2]));
const out = join(
  import.meta.dir,
  "..",
  "..",
  "..",
  "apps",
  "web",
  "test",
  "fixtures",
  "keyboard-legacy.json",
);
await writeFile(
  out,
  `${JSON.stringify({ source: KEYBOARD_URL, sha256: KEYBOARD_SHA256, keys }, null, 2)}\n`,
);
console.log(`wrote ${out}: ${Object.keys(keys).length} keys`);
