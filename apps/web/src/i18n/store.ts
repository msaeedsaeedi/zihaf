// SPDX-License-Identifier: GPL-2.0-only
// The page's language, shared by islands (ADR-018: signals for shared state).
// Static text needs no script: both languages are in the HTML and CSS shows
// the one that matches <html lang>. Islands read `lang` and re-render.
import { signal } from "@preact/signals";
import { DIRECTION, messages, pickLanguage, type Lang, type MessageKey } from "./messages.ts";

export const STORAGE_KEY = "zihaf.lang";

function initial(): Lang {
  return typeof document === "undefined" ? "ur" : pickLanguage(document.documentElement.lang);
}

export const lang = signal<Lang>(initial());

export function t(key: MessageKey): string {
  return messages[lang.value][key];
}

/** Switch the whole page in place and remember the choice. */
export function setLanguage(next: Lang): void {
  lang.value = next;
  const root = document.documentElement;
  root.lang = next;
  root.dir = DIRECTION[next];
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Storage can be blocked; the switch still works for this page.
  }
}
