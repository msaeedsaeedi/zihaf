// SPDX-License-Identifier: GPL-2.0-only
// A panel for one thing: beside it on a wide screen, a sheet from below on a
// phone. The poem under it never moves.
import { Popover } from "@base-ui/react/popover";
import { type ReactNode, useRef } from "react";
import { Drawer } from "vaul";
import { usePhone } from "../prefs.ts";

interface Props {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly anchor: () => HTMLElement | null;
  readonly title: string;
  readonly children: ReactNode;
}
export function Pop(p: Props) {
  const phone = usePhone();
  // What it stands beside may be drawn anew while it is open: it stays where that was.
  const rect = useRef<DOMRect | null>(null);
  const beside = useRef({
    getBoundingClientRect: (): DOMRect => {
      const el = anchor.current();
      if (el) rect.current = el.getBoundingClientRect();
      return rect.current ?? document.body.getBoundingClientRect();
    },
  });
  const anchor = useRef(p.anchor);
  // Once shut it stands beside nothing, and the focus still goes back there.
  if (p.open) anchor.current = p.anchor;
  const onOpenChange = (open: boolean) => {
    if (!open) p.onClose();
  };
  if (phone)
    return (
      <Drawer.Root open={p.open} onOpenChange={onOpenChange}>
        <Drawer.Portal>
          <Drawer.Overlay className="scrim" />
          <Drawer.Content
            className="sheet"
            aria-describedby={undefined}
            onCloseAutoFocus={(e) => {
              e.preventDefault();
              anchor.current()?.focus({ preventScroll: true });
            }}
          >
            <div className="grab" />
            <Drawer.Title className="vh">{p.title}</Drawer.Title>
            <div className="sheet-in">{p.children}</div>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    );
  return (
    <Popover.Root open={p.open} onOpenChange={onOpenChange}>
      <Popover.Portal>
        <Popover.Positioner
          className="pop-at"
          anchor={beside.current}
          side="bottom"
          align="start"
          sideOffset={10}
          collisionPadding={{ top: 120, bottom: 16, left: 16, right: 16 }}
        >
          <Popover.Popup className="pop" finalFocus={() => anchor.current()}>
            <Popover.Title className="vh">{p.title}</Popover.Title>
            {p.children}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
