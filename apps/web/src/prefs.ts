// SPDX-License-Identifier: GPL-2.0-only
// What the user chose of the page itself: language, day or night, and how
// weights are written. Kept in the browser. The page is built in Urdu and in
// daylight; the script in BEFORE sets the other choice before the first paint.
import { useSyncExternalStore } from "react";
import { DIRECTION, type Lang, type MessageKey, messages, pickLanguage } from "./i18n/messages.ts";
import type { Notation } from "./taqti/model.ts";
import { load, save } from "./storage.ts";
import { createStore, useStore } from "./store.ts";

export const LANG_KEY = "zihaf.lang";
export const THEME_KEY = "zihaf.theme";
const NOTATION_KEY = "zihaf.notation";

export type Theme = "light" | "dark";

/** The mode a tab is in, for as long as it is open. */
export const OPEN_KEY = "zihaf.open";
/**
 * Also on the writing page: a page loaded again, or a link that says what to
 * open, hides the start screen before it is drawn (Start.tsx).
 */
export const BEFORE_HOME = `try{if(sessionStorage.getItem("${OPEN_KEY}")||/[?&](mode|metre)=/.test(location.search))document.documentElement.dataset.begun=""}catch{}`;

/** Runs in the head of every page, before anything is drawn. */
export const BEFORE = `try{const d=document.documentElement;if(localStorage.getItem("${LANG_KEY}")==="en"){d.lang="en";d.dir="ltr"}if(localStorage.getItem("${THEME_KEY}")==="dark")d.dataset.theme="dark"}catch{}`;

const page = typeof document === "undefined" ? null : document.documentElement;

export const lang = createStore<Lang>(pickLanguage(page?.lang));
export const theme = createStore<Theme>(page?.dataset["theme"] === "dark" ? "dark" : "light");
/** Weights as poets write them, 2122, unless the user chose = and -. */
export const notation = createStore<Notation>(load(NOTATION_KEY) === "marks" ? "marks" : "digits");

/** Switches the whole page in place and remembers the choice. */
export function setLanguage(next: Lang): void {
  if (page) {
    page.lang = next;
    page.dir = DIRECTION[next];
  }
  lang.value = next;
  save(LANG_KEY, next);
}
export function setTheme(next: Theme): void {
  if (page) page.dataset["theme"] = next;
  theme.value = next;
  save(THEME_KEY, next);
}
export function setNotation(next: Notation): void {
  notation.value = next;
  save(NOTATION_KEY, next);
}

export interface Texts {
  readonly lang: Lang;
  readonly t: (key: MessageKey) => string;
}
export function useTexts(): Texts {
  const l = useStore(lang, "ur");
  return { lang: l, t: (key) => messages[l][key] };
}
export const useNotation = (): Notation => useStore(notation, "digits");

const PHONE = "(max-width: 640px)";
export const usePhone = (): boolean =>
  useSyncExternalStore(
    (fn) => {
      const m = matchMedia(PHONE);
      m.addEventListener("change", fn);
      return () => m.removeEventListener("change", fn);
    },
    () => matchMedia(PHONE).matches,
    () => false,
  );
