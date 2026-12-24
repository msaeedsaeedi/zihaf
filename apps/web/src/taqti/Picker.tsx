// SPDX-License-Identifier: GPL-2.0-only
// Choosing a bahr (FR-TAQ-05): by name, by its feet or by its weights, with the
// ones near the poem first. A list of 150 is searched, not read.
import { Dialog } from "@base-ui/react/dialog";
import { Check, MagnifyingGlass, X } from "@phosphor-icons/react";
import { Command } from "cmdk";
import { useMemo, useState } from "react";
import { useTexts } from "../prefs.ts";
import { Btn, Digits, IconBtn } from "../ui/controls.tsx";
import { feetOf, findMetres } from "./metre-search.ts";
import { startFeet } from "./own.ts";
import { OwnBahr } from "./OwnBahr.tsx";
import type { Catalogue, PoemView } from "./view.ts";

interface Props {
  readonly open: boolean;
  readonly poem: PoemView;
  readonly cat: Catalogue;
  /** What the user holds the poem to now. */
  readonly pin: string | null;
  readonly onPin: (id: string) => void;
  readonly onFeet: (feet: readonly string[]) => void;
  readonly onClose: () => void;
}
export function Picker(p: Props) {
  const { t } = useTexts();
  return (
    <Dialog.Root
      open={p.open}
      onOpenChange={(open) => {
        if (!open) p.onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="scrim" />
        <Dialog.Popup className="picker">
          <Dialog.Title className="vh">{t("bahr.choose")}</Dialog.Title>
          <Choosing {...p} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** The list, or in its place the user's own bahr. */
function Choosing(p: Props) {
  const { t } = useTexts();
  const [building, setBuilding] = useState(false);
  if (building)
    return (
      <OwnBahr
        cat={p.cat}
        start={startFeet(p.cat, p.pin, p.poem.metreId)}
        onUse={p.onFeet}
        onBack={() => setBuilding(false)}
        onClose={p.onClose}
      />
    );
  return (
    <>
      <Search {...p} />
      <footer className="build">
        <Btn label={t("own.make")} onClick={() => setBuilding(true)} />
      </footer>
    </>
  );
}

function Search({ cat, poem, onPin, onClose }: Props) {
  const { t, lang } = useTexts();
  const [query, setQuery] = useState("");
  const found = useMemo(() => findMetres(cat, query), [cat, query]);
  const near = query === "" ? poem.near : [];
  const item = (id: string) => {
    const m = cat.metres.get(id);
    if (!m) return null;
    const now = id === poem.metreId;
    return (
      <Command.Item key={id} value={id} onSelect={() => onPin(id)}>
        <span className="nm">
          {lang === "ur" ? m.nameUr : m.nameEn}
          {now && <Check aria-hidden="true" />}
        </span>
        <small>
          {feetOf(cat, id)
            .map(([ur, en]) => (lang === "ur" ? ur : en))
            .join(" · ")}
        </small>
        <Digits pattern={m.pattern} />
      </Command.Item>
    );
  };
  return (
    <Command shouldFilter={false} loop label={t("bahr.choose")}>
      <div className="search">
        <MagnifyingGlass aria-hidden="true" />
        <Command.Input
          autoFocus
          value={query}
          onValueChange={setQuery}
          placeholder={t("picker.search")}
        />
        <IconBtn icon={<X />} label={t("do.close")} onClick={onClose} />
      </div>
      <Command.List>
        <Command.Empty>{t("picker.none")}</Command.Empty>
        {near.length > 0 && (
          <Command.Group heading={t("picker.near")}>
            {poem.close && <p className="hint">{t("picker.close")}</p>}
            {near.map(item)}
          </Command.Group>
        )}
        <Command.Group heading={t("picker.all")}>
          {found.filter((id) => !near.includes(id)).map(item)}
        </Command.Group>
      </Command.List>
    </Command>
  );
}
