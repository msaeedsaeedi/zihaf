// SPDX-License-Identifier: GPL-2.0-only
// The quiet notice that a new version is ready (WP-WEB-07). It never
// reloads by itself: the poet chooses when.
import { useState } from "react";
import { useTexts } from "../prefs.ts";
import { useStore } from "../store.ts";
import { Btn } from "../ui/controls.tsx";
import { applyUpdate } from "./register.ts";
import { updateReady } from "./updates.ts";

export function UpdateNotice() {
  const { t } = useTexts();
  const ready = useStore(updateReady, false);
  const [going, setGoing] = useState(false);
  return (
    <div role="status">
      {ready && (
        <p className="update">
          {t("update.ready")}{" "}
          <Btn
            label={t("update.reload")}
            disabled={going}
            onClick={() => {
              // The new version may still be installing: once is enough.
              setGoing(true);
              applyUpdate();
            }}
          />
        </p>
      )}
    </div>
  );
}
