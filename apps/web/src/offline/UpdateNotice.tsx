// SPDX-License-Identifier: GPL-2.0-only
// The quiet notice that a new version is ready (WP-WEB-07). It never
// reloads by itself: the poet chooses when.
import { t } from "../i18n/store.ts";
import { updateReady } from "./updates.ts";
import { applyUpdate } from "./register.ts";

export function UpdateNotice() {
  if (!updateReady.value) return null;
  return (
    <div class="update-notice" role="status">
      <span>{t("update.ready")}</span>
      <button type="button" onClick={applyUpdate}>
        {t("update.reload")}
      </button>
    </div>
  );
}
