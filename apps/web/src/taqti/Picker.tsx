// SPDX-License-Identifier: GPL-2.0-only
// Choosing a bahr (FR-ISL-04): by name, by its feet or by its weights, with the
// ones near the poem first and the rest by bahr, one row for its forms (#261).
import { Dialog } from "@base-ui/react/dialog";
import { Tabs } from "@base-ui/react/tabs";
import { Check, Info, MagnifyingGlass, X } from "@phosphor-icons/react";
import { Command } from "cmdk";
import { type RefObject, useLayoutEffect, useMemo, useRef, useState } from "react";
import { formatNumber } from "../i18n/messages.ts";
import { useTexts } from "../prefs.ts";
import { Btn, Digits, IconBtn } from "../ui/controls.tsx";
import { BahrInfo, INFO_NAME } from "./BahrInfo.tsx";
import { feetOf, findMetres, type Row, rowsOf, sectionsOf } from "./metre-search.ts";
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
  /** A bahr to open at the details of, in place of the list. */
  readonly about: string | null;
}
type Tab = "choose" | "own";
const isTouch = (): boolean => matchMedia("(pointer: coarse)").matches;

export function Picker(p: Props) {
  const { t } = useTexts();
  const input = useRef<HTMLInputElement>(null);
  /** The bahr whose details lie over the list; undefined until one is chosen here. */
  const [chosen, setChosen] = useState<string | null>();
  const [listed, setListed] = useState(false);
  const info = chosen === undefined ? p.about : chosen;
  const setInfo = (id: string | null): void => {
    setChosen(id);
    if (id === null) setListed(true);
  };
  return (
    <Dialog.Root
      open={p.open}
      onOpenChange={(open, why) => {
        if (open) return;
        // Escape goes one step back at a time, and out of what the page opened.
        if (info !== null && (p.about === null || listed) && why.reason === "escape-key")
          setInfo(null);
        else p.onClose();
      }}
      onOpenChangeComplete={(open) => {
        if (open) return;
        setChosen(undefined);
        setListed(false);
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="scrim" />
        {/* On a touch screen the keyboard would cover the bahrs near the poem; and
            with a bahr of the user's own the search is on the tab not shown. */}
        <Dialog.Popup
          className="picker choosing"
          initialFocus={() => {
            if (info !== null) return document.getElementById(INFO_NAME);
            return isTouch() || !input.current?.offsetParent ? true : input.current;
          }}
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
  const chooseTab = useRef<HTMLButtonElement>(null);
  const ownTab = useRef<HTMLButtonElement>(null);
  /** What had the focus when the details were opened. */
  const from = useRef<Element | null>(null);
  const { info, input } = p;
  const wasInfo = useRef(info);
  useLayoutEffect(() => {
    if (wasInfo.current === info) return;
    wasInfo.current = info;
    if (info !== null) {
      document.getElementById(INFO_NAME)?.focus();
      return;
    }
    // Opened from the page, there is no place in the list to go back to; on a
    // touch screen the search would bring up the keyboard, so the tab has it.
    const to = from.current ?? (isTouch() ? chooseTab.current : input.current);
    if (to instanceof HTMLElement) to.focus({ preventScroll: true });
    from.current = null;
  }, [info, input]);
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
          <Tabs.Tab value="choose" ref={chooseTab}>
            {t("bahr.choose")}
          </Tabs.Tab>
          <Tabs.Tab value="own" ref={ownTab}>
            {t("own.make")}
          </Tabs.Tab>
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
            ownTab.current?.focus();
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
          kept={info === p.pin}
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
  const rows = useMemo(
    () => rowsOf(cat, findMetres(cat, query), poem.metreId),
    [cat, query, poem.metreId],
  );
  // The forms of one bahr are one row, near the poem too.
  const near = rows
    .map((row) => ({ row, at: poem.near.findIndex((id) => row.forms.includes(id)) }))
    .filter((x) => query === "" && x.at >= 0)
    .toSorted((a, b) => a.at - b.at)
    .map((x) => x.row);
  const sections = sectionsOf(
    cat,
    rows.filter((row) => !near.includes(row)),
  );
  const item = ({ id, forms }: Row) => {
    const m = cat.metres.get(id);
    if (!m) return null;
    const now = poem.metreId !== null && forms.includes(poem.metreId);
    const note = [
      cat.salim.includes(id) ? t("metre.basic") : "",
      forms.length > 1 ? t("picker.forms").replace("N", formatNumber(forms.length, lang)) : "",
    ]
      .filter(Boolean)
      .join(" · ");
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
        {note !== "" && <span className="note">{note}</span>}
        {/* For a finger or the mouse. A row of a list is one thing to press, so
            the keyboard and a screen reader have the button after the search. */}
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
        {atMetre && (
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
        {sections.map((s) => (
          <Command.Group key={s.ur} heading={lang === "ur" ? s.ur : s.en}>
            {s.rows.map(item)}
          </Command.Group>
        ))}
      </Command.List>
      {rows.length > 0 && (
        <button
          type="button"
          className="build-line"
          onKeyDown={(e) => {
            if (e.key === "Enter") e.stopPropagation();
          }}
          onClick={() => onBuild(query)}
        >
          {t("picker.build")}
        </button>
      )}
    </Command>
  );
}
