// SPDX-License-Identifier: GPL-2.0-only
// The language switch (FR-UI-01): the one island on every page. It holds the
// label for both page languages and CSS shows the right one, so the server
// HTML is already correct for a reader whose stored choice is English, before
// hydration. The visible name of the other language is the accessible name
// (WCAG 2.5.3). Without JavaScript the page stays in Urdu.
import { Icon } from "./Icon.tsx";
import { setLanguage } from "../i18n/store.ts";
import { messages, pickLanguage } from "../i18n/messages.ts";

export function LanguageSwitch() {
  return (
    <button
      type="button"
      class="act lang-switch"
      onClick={() =>
        setLanguage(pickLanguage(document.documentElement.lang) === "ur" ? "en" : "ur")
      }
    >
      <Icon name="globe" />
      <span class="on-ur" lang="en" dir="ltr">
        {messages.ur["lang.switch"]}
      </span>
      <span class="on-en" lang="ur" dir="rtl">
        {messages.en["lang.switch"]}
      </span>
    </button>
  );
}
