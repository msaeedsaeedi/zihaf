// SPDX-License-Identifier: GPL-2.0-only
// The legacy phonetic keyboard (FR-UI-02, WP-WEB-06), run unchanged: the
// 2015 site's `Content/keyboard.js` is evaluated with a stand-in for jQuery
// and an input element, and its keypress handler is given every printable
// ASCII key. What lands in the input is legacy's key map, quirks included.
import { createHash } from "node:crypto";
import { runInNewContext } from "node:vm";

export const KEYBOARD_URL =
  "https://raw.githubusercontent.com/sayedzeeshan/Aruuz/058fcd6/Aruuz.Website/Content/keyboard.js";
export const KEYBOARD_SHA256 = "a34d76e45fa55d473c4936048cc21f71e3d2bf773f7bacb3e1b3ed037faca486";

/** The source, checked against KEYBOARD_SHA256; from a local copy if given. */
export async function loadKeyboard(path?: string): Promise<string> {
  const bytes = path
    ? new Uint8Array(await Bun.file(path).arrayBuffer())
    : new Uint8Array(await (await fetch(KEYBOARD_URL)).arrayBuffer());
  const sha = createHash("sha256").update(bytes).digest("hex");
  if (sha !== KEYBOARD_SHA256)
    throw new Error(`keyboard.js SHA-256 ${sha}, expected ${KEYBOARD_SHA256}`);
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

/** What a key gives: the text legacy inserts, or null where it lets the browser type the key. */
export type LegacyKeys = Record<string, string | null>;

type Handler = (e: Record<string, unknown>) => void;

/** Every printable ASCII key, space to tilde, through legacy's keypress handler. */
export function legacyKeys(source: string): LegacyKeys {
  const handlers = new Map<string, Handler>();
  // Legacy wraps twice (`$(el)` of `$(this)`); a wrapped wrapper is the same element.
  const wrapped = new WeakMap<object, unknown>();
  const wrap = (x: unknown): object => {
    const target = typeof x === "object" && x !== null && wrapped.has(x) ? wrapped.get(x) : x;
    const w = {
      attr: () => "UrduEditor_1",
      on: (type: string, fn: Handler) => {
        if (target === element) handlers.set(type, fn);
      },
      get: () => target,
      is: () => false,
    };
    wrapped.set(w, target);
    return w;
  };
  const element = {};
  const $ = Object.assign((x: unknown) => wrap(x), {
    fn: {} as Record<string, (this: unknown) => unknown>,
  });
  const context: Record<string, unknown> = { jQuery: $, document: {}, String };
  runInNewContext(source, context);
  const editor = $.fn.UrduEditor;
  if (typeof editor !== "function") throw new Error("keyboard.js did not define $.fn.UrduEditor");
  editor.call({ each: (fn: (this: unknown) => void) => fn.call(element) });
  const keypress = handlers.get("keypress");
  const focus = handlers.get("focus");
  if (!keypress || !focus) throw new Error("keyboard.js did not bind keypress and focus");

  const out: LegacyKeys = {};
  for (let code = 32; code <= 126; code++) {
    const input = { value: "", selectionStart: 0, selectionEnd: 0, scrollTop: 0, focus: () => {} };
    focus({ target: input });
    let prevented = false;
    keypress({
      charCode: code,
      ctrlKey: false,
      preventDefault: () => {
        prevented = true;
      },
      stopPropagation: () => {},
    });
    out[String.fromCharCode(code)] = prevented ? input.value : null;
  }
  return out;
}
