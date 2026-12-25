// SPDX-License-Identifier: GPL-2.0-only
// Choosing a bahr (FR-ISL-04): by name, by its feet or by its weights, with the
// ones near the poem first and the rest by bahr, one row for its forms (#261).
import { Dialog } from "@base-ui/react/dialog";
import { Tabs } from "@base-ui/react/tabs";
import { Check, MagnifyingGlass, PushPin, X } from "@phosphor-icons/react";
import { Command } from "cmdk";
import { type RefObject, useLayoutEffect, useMemo, useRef, useState } from "react";
import { formatNumber } from "../i18n/messages.ts";
import { useTexts } from "../prefs.ts";
import { Btn, Digits, FootNames, IconBtn } from "../ui/controls.tsx";
import { BahrInfo, infoName } from "./BahrInfo.tsx";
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
  /** Hold the poem to a bahr, or null to find its own again. */
  readonly onPin: (id: string | null) => void;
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
  /** The bahrs whose details were opened, one from another; undefined until one is here. */
  const [opened, setOpened] = useState<readonly string[]>();
  const [listed, setListed] = useState(false);
  const trail = opened ?? (p.about === null ? [] : [p.about]);
  const back = (to: number): void => {
    setOpened(trail.slice(0, to));
    if (to === 0) setListed(true);
  };
  return (
    <Dialog.Root
      open={p.open}
      onOpenChange={(open, why) => {
        if (open) return;
        // Escape goes one step back at a time, and out of what the page opened.
        const first = p.about === null || listed ? 0 : 1;
        if (trail.length > first && why.reason === "escape-key") back(trail.length - 1);
        else p.onClose();
      }}
      onOpenChangeComplete={(open) => {
        if (open) return;
        setOpened(undefined);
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
            if (trail.length > 0) return infoName();
            return isTouch() || !input.current?.offsetParent ? true : input.current;
          }}
        >
          <Dialog.Title className="vh">{t("bahr.choose")}</Dialog.Title>
          <Choosing
            {...p}
            input={input}
            trail={trail}
            onInfo={(id) => setOpened([...trail, id])}
            onBack={back}
          />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

interface InsideProps extends Props {
  readonly input: RefObject<HTMLInputElement | null>;
  /** The bahrs whose details are open, the last on top; empty at the list. */
  readonly trail: readonly string[];
  readonly onInfo: (id: string) => void;
  /** Back to as many of them as are given. */
  readonly onBack: (to: number) => void;
}
/** Two ways to a bahr: one of ours, or one of the user's own. */
function Choosing(p: InsideProps) {
  const { t } = useTexts();
  const [tab, setTab] = useState<Tab>(ownFeet(p.pin) ? "own" : "choose");
  const [feet, setFeet] = useState(() => startFeet(p.cat, p.pin, p.poem.metreId));
  const chooseTab = useRef<HTMLButtonElement>(null);
  const ownTab = useRef<HTMLButtonElement>(null);
  /** What had the focus when each of the details was opened. */
  const from = useRef<(Element | null)[]>([]);
  const { trail, input } = p;
  const depth = trail.length;
  const wasDepth = useRef(depth);
  useLayoutEffect(() => {
    const was = wasDepth.current;
    if (was === depth) return;
    wasDepth.current = depth;
    if (depth > was) {
      infoName()?.focus();
      return;
    }
    // Opened from the page, there is no place in the list to go back to; on a
    // touch screen the search would bring up the keyboard, so the tab has it.
    const top = isTouch() ? chooseTab.current : input.current;
    const to = tab === "own" ? ownTab.current : (from.current[depth] ?? (infoName() || top));
    if (to instanceof HTMLElement) to.focus({ preventScroll: true });
    from.current.length = depth;
  }, [depth, input, tab]);
  const onInfo = (id: string): void => {
    const now = document.activeElement;
    from.current[depth] = now === document.body ? null : now;
    p.onInfo(id);
  };
  const buildFrom = (start: readonly string[]): void => {
    setFeet(start);
    setTab("own");
    p.onBack(0);
  };
  const ways = (
    <Tabs.Root
      value={tab}
      onValueChange={(v: Tab) => setTab(v)}
      className="two-ways"
      inert={depth > 0}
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
      {trail.map((id, i) => {
        const start = startFeet(p.cat, null, id);
        return (
          // By place: one may come back to a bahr by its forms.
          <BahrInfo
            key={i}
            cat={p.cat}
            id={id}
            kept={id === p.pin}
            under={i < depth - 1}
            deep={i > 0}
            onOther={onInfo}
            onPin={p.onPin}
            onBuild={start.length > 0 ? () => buildFrom(start) : null}
            onBack={() => p.onBack(i)}
            onClose={p.onClose}
          />
        );
      })}
    </>
  );
}

interface SearchProps extends InsideProps {
  readonly onBuild: (query: string) => void;
}
function Search({ cat, poem, pin, onPin, input, onBuild, onInfo }: SearchProps) {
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
    const kept = pin !== null && forms.includes(pin);
    return (
      <Command.Item
        key={id}
        value={id}
        // The focus stays in the search, to be there again after Back.
        onMouseDown={(e) => e.preventDefault()}
        onSelect={() => onInfo(id)}
      >
        <span className="nm">
          {lang === "ur" ? m.nameUr : m.nameEn}
          {now && <Check aria-hidden="true" />}
        </span>
        <small>
          <FootNames feet={feetOf(cat, id)} />
        </small>
        <Digits pattern={m.pattern} />
        <span className="note">
          {cat.salim.includes(id) && <span>{t("metre.basic")}</span>}
          {forms.length > 1 && (
            <span>{t("picker.forms").replace("N", formatNumber(forms.length, lang))}</span>
          )}
        </span>
        {/* For a finger or the mouse. A row of a list is one thing to press, so
            the keyboard and a screen reader have the button after the search. */}
        <span
          className={`keep${kept ? " in" : ""}`}
          title={t(kept ? "bahr.auto" : "bahr.pin")}
          aria-hidden="true"
          onClick={(e) => {
            e.stopPropagation();
            onPin(kept ? null : id);
          }}
        >
          <PushPin weight={kept ? "fill" : "regular"} />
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
            className="btn keep-this"
            // The list takes every Enter for the bahr the keys are at.
            onKeyDown={(e) => {
              if (e.key === "Enter") e.stopPropagation();
            }}
            onClick={() => onPin(at)}
          >
            {t("bahr.pinOf").replace("N", lang === "ur" ? atMetre.nameUr : atMetre.nameEn)}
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
