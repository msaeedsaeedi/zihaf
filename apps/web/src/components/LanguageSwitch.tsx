// SPDX-License-Identifier: GPL-2.0-only
// The language switch (FR-UI-01): the one island on every page.
import { lang, setLanguage, t } from "../i18n/store.ts";

export function LanguageSwitch() {
  const other = lang.value === "ur" ? "en" : "ur";
  return (
    <button
      type="button"
      class="lang-switch"
      lang={other}
      aria-label={t("lang.switchLabel")}
      onClick={() => setLanguage(other)}
    >
      {t("lang.switch")}
    </button>
  );
}
