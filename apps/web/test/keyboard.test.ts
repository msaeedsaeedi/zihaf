// SPDX-License-Identifier: GPL-2.0-only
// FR-UI-02 (WP-WEB-06): the phonetic keyboard's map is legacy's, checked
// key by key against what legacy's own keyboard.js types
// (test/fixtures/keyboard-legacy.json, `bun run --cwd tools/oracle parity:keyboard`).
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { KEY_ROWS, KEYMAP, phonetic } from "../src/taqti/keyboard.ts";

const legacy = JSON.parse(
  readFileSync(join(import.meta.dir, "fixtures", "keyboard-legacy.json"), "utf8"),
) as { sha256: string; keys: Record<string, string | null> };
const press = (key: string, over: Partial<Parameters<typeof phonetic>[0]> = {}) =>
  phonetic({ key, ctrlKey: false, metaKey: false, altKey: false, isComposing: false, ...over });

describe("FR-UI-02: the phonetic keyboard", () => {
  test("every printable ASCII key types what legacy types", () => {
    expect(Object.keys(legacy.keys).length).toBe(95);
    let mapped = 0;
    for (const [key, text] of Object.entries(legacy.keys)) {
      // What the page ends up with: our text, or the key itself.
      const ours = press(key) ?? key;
      // Legacy lets the browser type its exempt keys; a NUL is its bug for a
      // key it has no entry for, where the key types itself here.
      const theirs = text === null || text === "\u0000" ? key : text;
      expect([key, ours]).toEqual([key, theirs]);
      if (ours !== key) mapped++;
    }
    expect(mapped).toBe(Object.keys(KEYMAP).length);
    expect(mapped).toBeGreaterThan(60);
  });

  test("the keys legacy gets wrong are the only ones that differ", () => {
    const nul = Object.entries(legacy.keys)
      .filter(([, t]) => t === "\u0000")
      .map(([k]) => k);
    expect(nul.length).toBeGreaterThan(0);
    for (const k of nul) expect(press(k)).toBeNull();
  });

  test("shortcuts, input methods and other keys are left to the browser", () => {
    expect(press("a")).toBe("ا");
    for (const over of [
      { ctrlKey: true },
      { metaKey: true },
      { altKey: true },
      { isComposing: true },
    ])
      expect(press("a", over)).toBeNull();
    for (const key of ["Enter", "Backspace", "ArrowLeft", "ا", "Unidentified", ""])
      expect(press(key)).toBeNull();
  });

  test("the keyboard on screen has every key of the map, once", () => {
    const keys = Object.values(KEY_ROWS).flatMap((rows) => rows.flatMap((r) => Array.from(r)));
    expect(keys.toSorted()).toEqual(Object.keys(KEYMAP).toSorted());
  });
});
