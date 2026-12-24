// SPDX-License-Identifier: GPL-2.0-only
// The quiet notice that a new version is ready (WP-WEB-07). It never
// reloads by itself: the poet chooses when.
import { useTexts } from "../prefs.ts";
import { useStore } from "../store.ts";
import { Btn } from "../ui/controls.tsx";
import { applyUpdate } from "./register.ts";
import { updateReady } from "./updates.ts";

export function UpdateNotice() {
  const { t } = useTexts();
  const ready = useStore(updateReady, false);
  return (
    <div role="status">
      {ready && (
        <p className="update">
          {t("update.ready")} <Btn label={t("update.reload")} onClick={applyUpdate} />
        </p>
      )}
    </div>
  );
}
