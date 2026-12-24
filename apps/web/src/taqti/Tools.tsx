// SPDX-License-Identifier: GPL-2.0-only
// The writing tools that open: the diacritics (§8) and the settings.
import { Dialog } from "@base-ui/react/dialog";
import { Menu } from "@base-ui/react/menu";
import { Popover } from "@base-ui/react/popover";
import { Check, GearSix, X } from "@phosphor-icons/react";
import { useState } from "react";
import { setNotation, useNotation, useTexts } from "../prefs.ts";
import { IconBtn, Tip } from "../ui/controls.tsx";
import { KEYMAP } from "./keyboard.ts";
import { DIACRITICS, type Notation } from "./model.ts";

/** Keeps the caret in the misra being written. */
const keepFocus = (e: { preventDefault: () => void }): void => e.preventDefault();

export function Marks({ onMark }: { readonly onMark: (mark: string) => void }) {
  const { t } = useTexts();
  return (
    <Popover.Root>
      <Tip label={t("tools.marks")}>
        <Popover.Trigger
          className="ib marks-btn"
          aria-label={t("tools.marks")}
          onMouseDown={keepFocus}
        >
          <i aria-hidden="true" />
        </Popover.Trigger>
      </Tip>
      <Popover.Portal>
        <Popover.Positioner className="pop-at" sideOffset={6} align="end">
          <Popover.Popup className="pop marks" initialFocus={false} finalFocus={false}>
            {DIACRITICS.map((d) => (
              <button
                type="button"
                key={d.key}
                onMouseDown={keepFocus}
                onClick={() => onMark(d.mark)}
              >
                <b lang="ur" aria-hidden="true">{`ب${d.mark}`}</b>
                <span>{t(`marks.${d.key}`)}</span>
              </button>
            ))}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

const SIGNS: readonly (readonly [Notation, string])[] = [
  ["digits", "2 1"],
  ["marks", "= -"],
];

interface SettingsProps {
  readonly phonetic: boolean;
  readonly onPhonetic: (on: boolean) => void;
}
export function Settings(p: SettingsProps) {
  const { t } = useTexts();
  const notation = useNotation();
  const [layout, setLayout] = useState(false);
  return (
    <>
      <Menu.Root>
        <Tip label={t("tools.settings")}>
          <Menu.Trigger className="ib gear" aria-label={t("tools.settings")}>
            <GearSix />
          </Menu.Trigger>
        </Tip>
        <Menu.Portal>
          <Menu.Positioner className="pop-at" sideOffset={6} align="end">
            <Menu.Popup className="menu settings">
              <Menu.CheckboxItem
                className="menu-item"
                checked={p.phonetic}
                onCheckedChange={p.onPhonetic}
              >
                <span>{t("settings.keyboard")}</span>
                <Menu.CheckboxItemIndicator>
                  <Check />
                </Menu.CheckboxItemIndicator>
              </Menu.CheckboxItem>
              <Menu.Item className="menu-item" onClick={() => setLayout(true)}>
                {t("settings.layout")}
              </Menu.Item>
              <Menu.RadioGroup value={notation} onValueChange={(v: Notation) => setNotation(v)}>
                <Menu.Group>
                  <Menu.GroupLabel className="menu-label">{t("settings.notation")}</Menu.GroupLabel>
                  {SIGNS.map(([value, signs]) => (
                    <Menu.RadioItem key={value} value={value} className="menu-item">
                      <b dir="ltr">{signs}</b>
                      <Menu.RadioItemIndicator>
                        <Check />
                      </Menu.RadioItemIndicator>
                    </Menu.RadioItem>
                  ))}
                </Menu.Group>
              </Menu.RadioGroup>
              <div className="legend">
                <p>{t("sound.long")}</p>
                <p className="hint">{t("sound.longHint")}</p>
                <p>{t("sound.short")}</p>
                <p className="hint">{t("sound.shortHint")}</p>
              </div>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
      <Dialog.Root open={layout} onOpenChange={setLayout}>
        <Dialog.Portal>
          <Dialog.Backdrop className="scrim" />
          <Dialog.Popup className="picker panel">
            <header>
              <Dialog.Title className="small">{t("settings.layout")}</Dialog.Title>
              <IconBtn icon={<X />} label={t("do.close")} onClick={() => setLayout(false)} />
            </header>
            <ul className="keys" dir="ltr">
              {Object.entries(KEYMAP).map(([key, urdu]) => (
                // The two Arabic ligatures (U+FDFA, U+FDFD) are many letters wide.
                <li key={key} className={/[\uFDF0-\uFDFF]/u.test(urdu) ? "wide" : undefined}>
                  <kbd>{key}</kbd>
                  <span lang="ur">{/\p{M}/u.test(urdu) ? `\u25CC${urdu}` : urdu}</span>
                </li>
              ))}
            </ul>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
