// SPDX-License-Identifier: GPL-2.0-only
// Choosing a bahr (FR-TAQ-05): by name, by its feet or by its weights, with the
// ones near the poem first. A list of 150 is searched, not read.
import { Dialog } from "@base-ui/react/dialog";
import { Tabs } from "@base-ui/react/tabs";
import { Check, MagnifyingGlass, X } from "@phosphor-icons/react";
import { Command } from "cmdk";
import { type RefObject, useMemo, useRef, useState } from "react";
import { useTexts } from "../prefs.ts";
import { Btn, Digits, IconBtn } from "../ui/controls.tsx";
import { feetOf, findMetres } from "./metre-search.ts";
import { feetOfWeights, ownFeet, startFeet } from "./own.ts";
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
type Tab = "choose" | "own";
const isTouch = (): boolean => matchMedia("(pointer: coarse)").matches;

export function Picker(p: Props) {
  const { t } = useTexts();
  const input = useRef<HTMLInputElement>(null);
  return (
    <Dialog.Root
      open={p.open}
      onOpenChange={(open) => {
        if (!open) p.onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="scrim" />
        {/* On a touch screen the keyboard would cover the bahrs near the poem; and
            with a bahr of the user's own the search is on the tab not shown. */}
        <Dialog.Popup
          className="picker choosing"
          initialFocus={() => (isTouch() || !input.current?.offsetParent ? true : input.current)}
        >
          <Dialog.Title className="vh">{t("bahr.choose")}</Dialog.Title>
          <Choosing {...p} input={input} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

interface InsideProps extends Props {
  readonly input: RefObject<HTMLInputElement | null>;
}
/** Two ways to a bahr: one of ours, or one of the user's own. */
function Choosing(p: InsideProps) {
  const { t } = useTexts();
  const [tab, setTab] = useState<Tab>(ownFeet(p.pin) ? "own" : "choose");
  const [feet, setFeet] = useState(() => startFeet(p.cat, p.pin, p.poem.metreId));
  return (
    <Tabs.Root value={tab} onValueChange={(v: Tab) => setTab(v)} className="two-ways">
      <header>
        <Tabs.List className="way-tabs">
          <Tabs.Tab value="choose">{t("bahr.choose")}</Tabs.Tab>
          <Tabs.Tab value="own">{t("own.make")}</Tabs.Tab>
          <Tabs.Indicator render={<i />} />
        </Tabs.List>
        <IconBtn icon={<X />} label={t("do.close")} onClick={p.onClose} />
      </header>
      {/* The search is kept while the other tab is looked at. */}
      <Tabs.Panel value="choose" className="way" keepMounted tabIndex={-1}>
        <Search
          {...p}
          onBuild={(query) => {
            const typed = feetOfWeights(p.cat, query);
            if (typed) setFeet(typed);
            setTab("own");
          }}
        />
      </Tabs.Panel>
      <Tabs.Panel value="own" className="way" tabIndex={-1}>
        <OwnBahr cat={p.cat} feet={feet} onChange={setFeet} onUse={p.onFeet} />
      </Tabs.Panel>
    </Tabs.Root>
  );
}

interface SearchProps extends InsideProps {
  readonly onBuild: (query: string) => void;
}
function Search({ cat, poem, onPin, input, onBuild }: SearchProps) {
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
          ref={input}
          value={query}
          onValueChange={setQuery}
          placeholder={t("picker.search")}
        />
      </div>
      <Command.List>
        <Command.Empty>
          <p>{t("picker.none")}</p>
          <Btn label={t("own.make")} onClick={() => onBuild(query)} />
        </Command.Empty>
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
