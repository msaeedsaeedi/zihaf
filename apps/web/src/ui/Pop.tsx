// SPDX-License-Identifier: GPL-2.0-only
// A panel for one thing: beside it on a wide screen, a sheet from below on a
// phone. The poem under it never moves.
import { Popover } from "@base-ui/react/popover";
import type { ReactNode } from "react";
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
  const onOpenChange = (open: boolean) => {
    if (!open) p.onClose();
  };
  if (phone)
    return (
      <Drawer.Root open={p.open} onOpenChange={onOpenChange}>
        <Drawer.Portal>
          <Drawer.Overlay className="scrim" />
          <Drawer.Content className="sheet" aria-describedby={undefined}>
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
          anchor={p.anchor}
          sideOffset={8}
          collisionPadding={16}
        >
          <Popover.Popup className="pop" finalFocus={p.anchor}>
            <Popover.Title className="vh">{p.title}</Popover.Title>
            {p.children}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
