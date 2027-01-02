// SPDX-License-Identifier: GPL-2.0-only
// FR-UI-02: the harness that runs legacy's keyboard.js. A stand-in with the
// same plugin shape shows it reads what the handler inserts, tells a key the
// handler lets through from one it types, and follows legacy's double wrap.
import { describe, expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { KEYBOARD_SHA256, legacyKeys, loadKeyboard } from "../src/keyboard.ts";

const SOURCE = `(function ($) {
  var currEdit = null;
  $.fn.UrduEditor = function () {
    return this.each(function () {
      var el = $(this);
      $(el).on('keypress', function (e) {
        if (e.charCode == 46) return;
        currEdit.value += e.charCode == 97 ? String.fromCharCode(0x0627) : String.fromCharCode(e.charCode);
        e.preventDefault();
      });
      $(el).on('focus', function (e) { currEdit = e.target; });
    });
  };
})(jQuery, document);`;

describe("FR-UI-02: the legacy keyboard harness", () => {
  test("every printable key, typed or let through", () => {
    const keys = legacyKeys(SOURCE);
    expect(Object.keys(keys).length).toBe(95);
    expect(keys.a).toBe("ا");
    expect(keys.b).toBe("b");
    expect(keys["."]).toBeNull();
  });

  test("a source that defines no editor is refused", () => {
    expect(() => legacyKeys("(function ($) {})(jQuery, document);")).toThrow("UrduEditor");
  });

  test("a copy of keyboard.js that is not the pinned one is refused", async () => {
    const dir = await mkdtemp(join(tmpdir(), "zihaf-kb-"));
    try {
      const path = join(dir, "keyboard.js");
      await writeFile(path, SOURCE);
      await expect(loadKeyboard(path)).rejects.toThrow(`expected ${KEYBOARD_SHA256}`);
    } finally {
      await rm(dir, { recursive: true });
    }
  });
});
