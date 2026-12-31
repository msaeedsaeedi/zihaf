// SPDX-License-Identifier: GPL-2.0-only
// A row of tools that is one tab stop, moved through with the arrow keys (the
// ARIA toolbar pattern), so the keyboard reaches the verse without passing
// every tool (#142).
import { type KeyboardEvent, type ReactNode, useLayoutEffect, useRef } from "react";

/** Where an arrow key goes from tool `at` of `n`; null for a key that is not the toolbar's. */
export function toolAfter(key: string, at: number, n: number, rtl: boolean): number | null {
  const ahead = rtl ? "ArrowLeft" : "ArrowRight";
  const back = rtl ? "ArrowRight" : "ArrowLeft";
  if (n === 0) return null;
  if (key === ahead) return (at + 1) % n;
  if (key === back) return (at + n - 1) % n;
  return key === "Home" ? 0 : key === "End" ? n - 1 : null;
}

export function Toolbar(p: { readonly label: string; readonly children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const last = useRef<HTMLButtonElement | null>(null);
  const tools = (): HTMLButtonElement[] => [
    ...(box.current?.querySelectorAll<HTMLButtonElement>("button:enabled") ?? []),
  ];
  const settle = (): void => {
    const all = tools();
    const stop = all.find((b) => b === last.current) ?? all[0];
    for (const b of all) b.tabIndex = b === stop ? 0 : -1;
  };
  // Tools come, go and are disabled with the verse, so after every render.
  useLayoutEffect(settle);
  const onKeyDown = (e: KeyboardEvent): void => {
    const all = tools();
    const from: EventTarget = e.target;
    const at = all.findIndex((b) => b === from);
    if (at < 0) return;
    const to = toolAfter(e.key, at, all.length, document.documentElement.dir === "rtl");
    if (to === null) return;
    e.preventDefault();
    all[to]?.focus();
  };
  return (
    <div
      ref={box}
      className="tools"
      role="toolbar"
      aria-label={p.label}
      onKeyDown={onKeyDown}
      onFocus={(e) => {
        const to: EventTarget = e.target;
        last.current = tools().find((b) => b === to) ?? last.current;
        settle();
      }}
    >
      {p.children}
    </div>
  );
}
