// SPDX-License-Identifier: GPL-2.0-only
// What can be done with a whole misra (#142): one icon in its margin, for the
// mouse, a finger and the keyboard alike. The menu is one for the page: one for
// each misra made every new misra slower to draw (#144).
import { Menu } from "@base-ui/react/menu";
import { useRef } from "react";
import { useTexts } from "../prefs.ts";

const buttonOf = (id: number | null): HTMLElement | null =>
  id === null ? null : document.querySelector<HTMLElement>(`[data-line="${id}"]`);

interface Props {
  /** The misra it is open for; null while it is shut. */
  readonly id: number | null;
  readonly onClose: () => void;
  readonly onInsert: (id: number, where: "above" | "below") => void;
  readonly onDelete: (id: number) => void;
}
export function LineMenu({ id, onClose, onInsert, onDelete }: Props) {
  const { t } = useTexts();
  // While it closes it is still of the misra it was open for.
  const last = useRef(id);
  if (id !== null) last.current = id;
  // An action puts the caret where it belongs, and the menu must not take it back.
  const acted = useRef(false);
  const item = (key: "misra.above" | "misra.below" | "misra.delete", act: (id: number) => void) => (
    <Menu.Item
      className={`menu-item${key === "misra.delete" ? " bad" : ""}`}
      onClick={() => {
        acted.current = true;
        if (last.current !== null) act(last.current);
      }}
    >
      {t(key)}
    </Menu.Item>
  );
  return (
    <Menu.Root
      modal={false}
      open={id !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      onOpenChangeComplete={(open) => {
        // Not when it has shut: focus is given back after that.
        if (open) acted.current = false;
      }}
    >
      <Menu.Portal>
        <Menu.Positioner
          className="pop-at"
          anchor={() => buttonOf(last.current)}
          sideOffset={4}
          align="end"
          collisionPadding={12}
        >
          <Menu.Popup
            className="pop menu"
            aria-label={t("misra.menu")}
            finalFocus={() => (acted.current ? false : buttonOf(last.current))}
          >
            {item("misra.above", (to) => onInsert(to, "above"))}
            {item("misra.below", (to) => onInsert(to, "below"))}
            {item("misra.delete", onDelete)}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
