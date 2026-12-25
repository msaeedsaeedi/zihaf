// SPDX-License-Identifier: GPL-2.0-only
// Choosing a bahr (FR-TAQ-05): by name, by its feet or by its weights, with the
// ones near the poem first. A list of 150 is searched, not read.
import { Dialog } from "@base-ui/react/dialog";
import { Tabs } from "@base-ui/react/tabs";
import { Check, Info, MagnifyingGlass, X } from "@phosphor-icons/react";
import { Command } from "cmdk";
import { type RefObject, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useTexts } from "../prefs.ts";
import { Btn, Digits, IconBtn } from "../ui/controls.tsx";
import { BahrInfo } from "./BahrInfo.tsx";
import { feetOf, findMetres } from "./metre-search.ts";
import { feetOfWeights, OWN, ownFeet, startFeet } from "./own.ts";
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
  /** The bahr whose details lie over the list. */
  const [info, setInfo] = useState<string | null>(null);
  return (
    <Dialog.Root
      open={p.open}
      onOpenChange={(open, why) => {
        if (open) return;
        // Escape goes one step back at a time.
        if (info !== null && why.reason === "escape-key") setInfo(null);
        else p.onClose();
      }}
      onOpenChangeComplete={(open) => {
        if (!open) setInfo(null);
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
          <Choosing {...p} input={input} info={info} onInfo={setInfo} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

interface InsideProps extends Props {
  readonly input: RefObject<HTMLInputElement | null>;
  readonly info: string | null;
  readonly onInfo: (id: string | null) => void;
}
/** Two ways to a bahr: one of ours, or one of the user's own. */
function Choosing(p: InsideProps) {
  const { t } = useTexts();
  const [tab, setTab] = useState<Tab>(ownFeet(p.pin) ? "own" : "choose");
  const [feet, setFeet] = useState(() => startFeet(p.cat, p.pin, p.poem.metreId));
  /** What had the focus when the details were opened. */
  const from = useRef<Element | null>(null);
  const { info } = p;
  useLayoutEffect(() => {
    if (info !== null) return;
    if (from.current instanceof HTMLElement) from.current.focus({ preventScroll: true });
    from.current = null;
  }, [info]);
  const onInfo = (id: string | null): void => {
    from.current = document.activeElement;
    p.onInfo(id);
  };
  const ways = (
    <Tabs.Root
      value={tab}
      onValueChange={(v: Tab) => setTab(v)}
      className="two-ways"
      inert={info !== null}
    >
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
          onInfo={onInfo}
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
  return (
    <>
      {ways}
      {info !== null && (
        <BahrInfo
          cat={p.cat}
          id={info}
          onOther={p.onInfo}
          onPin={p.onPin}
          onBack={() => p.onInfo(null)}
          onClose={p.onClose}
        />
      )}
    </>
  );
}

interface SearchProps extends InsideProps {
  readonly onBuild: (query: string) => void;
}
function Search({ cat, poem, onPin, input, onBuild, onInfo }: SearchProps) {
  const { t, lang } = useTexts();
  const [query, setQuery] = useState("");
  /** The bahr the keys are at. */
  const [at, setAt] = useState("");
  const atMetre = cat.metres.get(at);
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
        {/* For a finger or the mouse. A row of a list is one thing to press, so
            the keyboard and a screen reader have the button after the search. */}
        {id !== OWN && (
          <span
            className="about"
            title={t("bahr.info")}
            aria-hidden="true"
            // The focus stays in the search, to be there again after Back.
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.stopPropagation();
              onInfo(id);
            }}
          >
            <Info />
          </span>
        )}
      </Command.Item>
    );
  };
  return (
    <Command shouldFilter={false} loop label={t("bahr.choose")} value={at} onValueChange={setAt}>
      <div className="search">
        <MagnifyingGlass aria-hidden="true" />
        <Command.Input
          ref={input}
          value={query}
          onValueChange={setQuery}
          placeholder={t("picker.search")}
        />
        {atMetre && at !== OWN && (
          <button
            type="button"
            className="btn about-this"
            // The list takes every Enter for the bahr the keys are at.
            onKeyDown={(e) => {
              if (e.key === "Enter") e.stopPropagation();
            }}
            onClick={() => onInfo(at)}
          >
            {t("bahr.infoOf").replace("N", lang === "ur" ? atMetre.nameUr : atMetre.nameEn)}
          </button>
        )}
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
