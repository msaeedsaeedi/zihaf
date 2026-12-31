// SPDX-License-Identifier: GPL-2.0-only
// Stands in for react-style-singleton 2.2 (the build resolves it here,
// integrations/csp.ts), with its three exports and their behaviour: a sheet
// is added when its first user mounts and taken away when the last one
// unmounts. It adopts the CSS (adopt.ts) where the original writes a <style>
// element, which the site's policy refuses. react-remove-scroll-bar, under
// vaul's drawer, locks the page's scroll with it.
import { useEffect } from "react";
import { adopt } from "./adopt.ts";

export interface Sheet {
  add(style: string): void;
  remove(): void;
}

export function stylesheetSingleton(): Sheet {
  let counter = 0;
  let drop: (() => void) | null = null;
  return {
    add(style) {
      if (counter === 0 && typeof document !== "undefined") drop = adopt(style);
      counter++;
    },
    remove() {
      counter--;
      if (counter === 0 && drop) {
        drop();
        drop = null;
      }
    },
  };
}

export function styleHookSingleton(): (styles: string, isDynamic?: boolean) => void {
  const sheet = stylesheetSingleton();
  return (styles, isDynamic) => {
    // The original's dependency, kept as it is.
    const key = styles && isDynamic;
    useEffect(() => {
      sheet.add(styles);
      return () => sheet.remove();
    }, [key]);
  };
}

export function styleSingleton(): (props: { styles: string; dynamic?: boolean }) => null {
  const useStyle = styleHookSingleton();
  return ({ styles, dynamic }) => {
    useStyle(styles, dynamic);
    return null;
  };
}
