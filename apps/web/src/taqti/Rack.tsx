// SPDX-License-Identifier: GPL-2.0-only
// The taqti of a misra: the bahr on top, foot by foot, and the misra's own
// sounds under it, cell for cell.
import { User } from "@phosphor-icons/react";
import { Fragment, memo, type CSSProperties, type ReactNode } from "react";
import type { LineResult } from "@zihaf/engine";
import { useNotation, useTexts } from "../prefs.ts";
import { glyph, Tip } from "../ui/controls.tsx";
import { type Col, footColours, type Taqti } from "./view.ts";

/** A long sound is half as wide again as a short one. */
const size = (c: Col): number => ((c.need ?? c.has) === "-" ? 2 : 3);
const units = (cols: readonly Col[]): number => cols.reduce((n, c) => n + size(c), 0);
const tracks = (cols: readonly Col[]): string =>
  cols.map((c) => `minmax(0,${size(c)}fr)`).join(" ");
/** Narrower than this, a letter does not fit its cell and the bahr is split at a foot. */
const LEAST_UNIT = 8.6;

interface Segment {
  readonly word: number;
  readonly from: number;
  readonly cols: Col[];
}
/** The columns of a row by word; a place still to be filled stands alone. */
function segments(cols: readonly Col[]): Segment[] {
  const out: Segment[] = [];
  cols.forEach((c, from) => {
    const last = out.at(-1);
    if (last && last.word === c.word && c.word >= 0) last.cols.push(c);
    else out.push({ word: c.word, from, cols: [c] });
  });
  return out;
}

const cellClass = (c: Col, ok: boolean): string => {
  const kind =
    c.word < 0 ? "wait" : c.has === null ? "gap" : c.has === "=" ? "l" : c.has === "-" ? "s" : "x";
  return `cell ${kind}${c.edit && !ok ? ` bad ${c.edit}` : ""}`;
};

interface Props {
  readonly id: number;
  readonly taqti: Taqti;
  /** What the cells are of, for each word's name; null while the misra is typed. */
  readonly result: LineResult | null;
  readonly width: number;
  /** Mark no faults: the misra is accepted, or still being typed. */
  readonly ok: boolean;
  /** The word whose panel is open. */
  readonly open: number | null;
  readonly chosen: ReadonlyMap<number, number> | undefined;
  /** What is wrong with a word, or not certain, by its index. */
  readonly said: ReadonlyMap<number, string>;
  /** Words where the break may be instead. */
  readonly doubts: ReadonlySet<number> | undefined;
  /** The names of the two rows: the bahr's, and the misra's own. */
  readonly bahr: ReactNode;
  readonly status: ReactNode;
  /** The feet that may take another form, marked while there is something left to write. */
  readonly changing: ReadonlySet<number>;
  readonly onWord: (id: number, word: number) => void;
  readonly onForms: (id: number, foot: number) => void;
}

export const Rack = memo(function Rack(p: Props) {
  const { t, lang } = useTexts();
  const notation = useNotation();
  const { cols, feet, words } = p.taqti;
  const nFeet = Math.max(0, ...cols.map((c) => c.foot)) + 1;
  const rows = (p.width - 50) / units(cols) < LEAST_UNIT && nFeet > 1 ? 2 : 1;
  const bands = Array.from({ length: rows }, (_, b) =>
    cols.filter((c) => Math.min(rows - 1, Math.floor((c.foot * rows) / nFeet)) === b),
  ).filter((b) => b.length > 0);
  const widest = Math.max(...bands.map(units));
  const bare = cols.every((c) => c.need === null);
  const colours = footColours(feet);
  const toWrite = cols.some((c) => c.word < 0);
  const colour = (c: Col): string => (bare ? "" : ` foot${colours[c.foot] ?? 0}`);

  /** The first sound of each foot: a gap before it shows where a foot begins inside a word. */
  const opens = new Set(cols.filter((c, i) => !bare && i > 0 && cols[i - 1]?.foot !== c.foot));

  const word = (g: Segment, band: number) => {
    const w = p.result?.words[g.word];
    const surface = w?.surface ?? words[g.word]?.surface ?? "";
    // Letters that are not known for every sound are not shown for some: the
    // word stands whole over its cells.
    const spelt = g.cols.every((c) => c.letters !== null || c.has === null);
    const yours = p.chosen?.has(g.word) === true;
    const style: CSSProperties = {
      gridColumn: `${g.from + 2} / span ${g.cols.length}`,
      gridTemplateColumns: tracks(g.cols),
    };
    const cells = g.cols.map((c, k) => (
      <span
        key={k}
        className={`${cellClass(c, p.ok)}${colour(c)}${k + g.from > 0 && opens.has(c) ? " opens" : ""}`}
      >
        {c.has === null ? (
          c.edit === "ins" && <b aria-hidden="true">+</b>
        ) : (
          <>
            <em lang="ur" aria-hidden="true">
              {spelt ? c.letters : k === 0 ? surface : ""}
            </em>
            <b dir="ltr" aria-hidden="true">
              {glyph(c.has, notation)}
            </b>
          </>
        )}
      </span>
    ));
    if (g.word < 0)
      return (
        <span key={`w${g.from}`} className="seg" style={style}>
          {cells}
        </span>
      );
    const guessed = w?.confidence === "model" || words[g.word]?.guessed === true;
    const open = p.open === g.word;
    const sounds = g.cols
      .filter((c) => c.has !== null)
      .map((c) => t(c.has === "-" ? "sound.short" : c.has === "=" ? "sound.long" : "sound.either"));
    // One element from its first letter to the verdict, so nothing is drawn again.
    const said = p.said.get(g.word);
    const doubt = !p.ok && p.doubts?.has(g.word) === true;
    const button = (key?: string) => (
      <button
        key={key}
        type="button"
        disabled={!w}
        data-seg={`${p.id}-${g.word}`}
        className={`seg${spelt ? "" : " whole"}${guessed ? " guess" : ""}${doubt ? " doubt" : ""}${open ? " on" : ""}`}
        style={style}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => p.onWord(p.id, g.word)}
      >
        <span className="vh">{`${surface}: ${sounds.join("، ")}${said === undefined ? "" : `. ${said}`}`}</span>
        {cells}
        {yours && (
          <span className="who">
            <User aria-hidden="true" />
            <span className="vh">{t("verdict.yours")}</span>
          </span>
        )}
      </button>
    );
    const key = `${g.word}-${band}`;
    return said === undefined ? (
      button(key)
    ) : (
      <Tip key={key} label={said}>
        {button()}
      </Tip>
    );
  };

  return (
    <div className={`rack${bare ? " bare" : ""}`} dir="rtl">
      {bands.map((band, bi) => {
        const spare = widest - units(band);
        const columns = `var(--tag) ${tracks(band)}${spare > 0 ? ` minmax(0,${spare}fr)` : ""}`;
        return (
          <div className="band" key={bi} style={{ gridTemplateColumns: columns }}>
            {!bare && <span className="tag upper">{p.bahr}</span>}
            <span className="tag low">{(bi === 0 && p.status) || t("row.yours")}</span>
            {!bare &&
              [...new Set(band.map((c) => c.foot))].map((f) => {
                const from = band.findIndex((c) => c.foot === f);
                const [first] = band.slice(from);
                const bad = !p.ok && band.some((c) => c.foot === f && c.edit !== null);
                const n = band.filter((c) => c.foot === f).length;
                const at = { gridColumn: `${from + 2} / span ${n}` };
                const foot = <b lang={lang}>{feet[f]?.[lang]}</b>;
                const marked = toWrite && p.changing.has(f);
                return (
                  <Fragment key={`f${f}`}>
                    <span
                      className={`tray${first ? colour(first) : ""}${bad ? " bad" : ""}`}
                      style={at}
                    >
                      {!marked && foot}
                    </span>
                    {marked && (
                      <Tip label={t("row.forms")}>
                        <button
                          type="button"
                          className="may"
                          style={at}
                          data-forms={`${p.id}-${f}`}
                          aria-haspopup="dialog"
                          // The focus stays in the misra: leaving it may finish the
                          // misra, and the mark would go before the press is over.
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => p.onForms(p.id, f)}
                        >
                          {foot}
                          <span className="vh">{t("row.forms")}</span>
                        </button>
                      </Tip>
                    )}
                  </Fragment>
                );
              })}
            {!bare &&
              band.map((c, k) => (
                <span
                  key={`n${k}`}
                  aria-hidden="true"
                  className={`need${c.edit && !p.ok ? " bad" : ""}`}
                  style={{ gridColumn: k + 2 }}
                >
                  {glyph(c.need, notation)}
                </span>
              ))}
            {segments(band).map((g) => word(g, bi))}
          </div>
        );
      })}
    </div>
  );
});
