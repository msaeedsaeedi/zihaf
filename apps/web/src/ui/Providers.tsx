// SPDX-License-Identifier: GPL-2.0-only
import { DirectionProvider } from "@base-ui/react/direction-provider";
import { Tooltip } from "@base-ui/react/tooltip";
import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";
import { DIRECTION } from "../i18n/messages.ts";
import { useTexts } from "../prefs.ts";

/** Around everything that runs in the browser: direction, less motion if asked, tooltips. */
export function Providers({ children }: { readonly children: ReactNode }) {
  const { lang } = useTexts();
  return (
    <DirectionProvider direction={DIRECTION[lang]}>
      <MotionConfig reducedMotion="user">
        <Tooltip.Provider delay={250}>{children}</Tooltip.Provider>
      </MotionConfig>
    </DirectionProvider>
  );
}
