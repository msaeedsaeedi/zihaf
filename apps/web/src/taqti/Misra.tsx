// SPDX-License-Identifier: GPL-2.0-only
// One misra: its text, its taqti under it and what is said of it. The rows
// keep their place from the first letter on, so a result moves nothing.
import { DotsThreeVertical } from "@phosphor-icons/react";
import type { LineResult } from "@zihaf/engine";
import { memo, type ReactNode, type RefObject, useLayoutEffect, useRef } from "react";
import { formatNumber } from "../i18n/messages.ts";
import { useTexts } from "../prefs.ts";
import { Tip } from "../ui/controls.tsx";
import { LoneWord } from "./Panels.tsx";
import { Rack } from "./Rack.tsx";
import type { Editor } from "./useEditor.ts";
import { wordTexts } from "./faults.ts";
import { BahrName, Status, useVerdict } from "./Verdict.tsx";
import { type Catalogue, sameWords, type Taqti, type View } from "./view.ts";

export type Spot = "report" | number;

/** What a misra can ask for: the latest functions, in a box that stays the same. */
export interface Acts {
  readonly editor: Editor;
  /** Has the engine start on a misra's finished words. */
  hear(text: string): void;
  open(id: number, spot: Spot): void;
  remove(id: number): void;
  /** Opens the misra's menu (LineMenu.tsx), or shuts it. */
  menu(id: number): void;
}

const NOTHING: ReadonlyMap<number, string> = new Map();

interface Props {
  readonly id: number;
  /** Its number among the misras, for its name and beside it. */
  readonly n: number;
  /** Folded away: it stays in the page unseen, so it is there at once when it is opened. */
  readonly away: boolean;
  /** The first misra of a sher. */
  readonly first: boolean;
  /** The misra last written in: on a touch screen it alone shows its menu. */
  readonly at: boolean;
  /** Its menu is open. */
  readonly menu: boolean;
  readonly text: string;
  readonly placeholder: string | undefined;
  /** There is something to delete: a word, or another misra beside an empty one. */
  readonly removable: boolean;
  readonly typing: boolean;
  /** Its finished words, while it is typed. */
  readonly typed: Taqti | null;
  /** A bahr the user chose, with nothing in it yet; null for none. */
  readonly blankBahr: Taqti | null;
  /** The finished words `typed` is of, for the speed harness (BM-INT-01). */
  readonly heard: string | null;
  readonly view: View | undefined;
  readonly cat: Catalogue;
  readonly accepted: boolean;
  readonly inFree: boolean;
  /** The verse is one word. */
  readonly lone: boolean;
  readonly open: number | null;
  readonly width: number;
  /** Size of the verse in pixels: the field's height follows it. */
  readonly size: number;
  /** The keys on screen are open, so a phone's own keyboard stays away. */
  readonly keys: boolean;
  readonly acts: RefObject<Acts>;
  /** The panel of one of its words, open under it. */
  readonly below: ReactNode;
}

/** A field as tall as its text. One that is not on show cannot be measured, and is marked. */
function fit(el: HTMLTextAreaElement): void {
  if (el.closest("[hidden]")) {
    el.dataset["unfit"] = "";
    return;
  }
  delete el.dataset["unfit"];
  // Not `field-sizing`: it leaves out the letters that reach past their line.
  el.style.height = "auto";
  el.style.height = `${el.scrollHeight}px`;
}

/** Its row, apart from what is in it, so folding a poem away draws no misra again. */
export const Misra = memo(function Misra({ away, ...p }: Props) {
  const row = useRef<HTMLLIElement>(null);
  useLayoutEffect(() => {
    const el = away ? null : row.current?.querySelector<HTMLTextAreaElement>("[data-unfit]");
    if (el) fit(el);
  }, [away]);
  return (
    <li
      ref={row}
      className={`misra${p.first ? " first" : ""}${p.at ? " at" : ""}`}
      data-heard={p.heard ?? undefined}
      hidden={away}
      aria-hidden={away || undefined}
    >
      <Inside {...p} />
    </li>
  );
});

const NO_ZERS: View["zers"] = [];
const Inside = memo(function Inside(p: Omit<Props, "away">) {
  const { t, lang } = useTexts();
  const { id, acts } = p;
  const field = useRef<HTMLTextAreaElement>(null);
  const held = useRef<Taqti | null>(null);
  const text = p.text.trim();
  const current = p.view?.text === text && !p.typing ? p.view : undefined;
  // A mark was put in from the sign's pop-up: that stays, with what it said, until the scan is there.
  const about =
    current ?? (p.view && !p.typing && sameWords(p.view.text, text) ? p.view : undefined);
  const ok = p.accepted && !p.typing;
  // Between two results the last taqti stays, without its faults.
  const taqti =
    (text === "" && !p.typing ? null : (current?.taqti ?? p.typed ?? held.current)) ?? p.blankBahr;
  useLayoutEffect(() => {
    held.current = text === "" ? null : taqti;
  });

  const place = (el: HTMLElement | null): void => {
    const { fields } = acts.current.editor;
    if (el) fields.current.set(id, el);
    else fields.current.delete(id);
  };
  const lone = p.lone && !p.typing ? current?.result.words[0] : undefined;
  const line = `line${/\s/.test(text) ? "" : " one"}${lone ? " lone-line" : ""}`;
  useLayoutEffect(() => {
    if (field.current) fit(field.current);
  }, [p.text, p.width, p.size, line]);
  return (
    <>
      <span className="nth" aria-hidden="true">
        {formatNumber(p.n, lang)}
      </span>
      <textarea
        ref={(el) => {
          field.current = el;
          place(el);
        }}
        className={line}
        rows={1}
        dir="rtl"
        lang="ur"
        spellCheck={false}
        inputMode={p.keys ? "none" : undefined}
        value={p.text}
        placeholder={p.placeholder}
        aria-label={`${t("misra.label")} ${formatNumber(p.n, lang)}`}
        onChange={(e) => {
          const to = e.target.value.replace(/\n/g, " ");
          acts.current.hear(to);
          acts.current.editor.write(id, to);
        }}
        onKeyDown={(e) => acts.current.editor.onKeyDown(id, e)}
        onPaste={(e) => acts.current.editor.onPaste(id, e)}
        onFocus={() => {
          acts.current.editor.setHere(id);
        }}
        onBlur={() => {
          if (p.typing) acts.current.editor.rest();
        }}
      />
      {p.removable && (
        <Tip label={t("misra.menu")}>
          <button
            type="button"
            className="line-btn"
            data-line={id}
            aria-label={`${t("misra.menu")} ${formatNumber(p.n, lang)}`}
            aria-haspopup="menu"
            aria-expanded={p.menu}
            onClick={() => acts.current.menu(id)}
          >
            <DotsThreeVertical weight="bold" />
          </button>
        </Tip>
      )}
      <Under
        id={id}
        view={current}
        about={about}
        taqti={taqti}
        written={text !== ""}
        ok={ok}
        inFree={p.inFree}
        lone={lone}
        cat={p.cat}
        width={p.width}
        open={p.open}
        acts={acts}
      />
      {p.below}
    </>
  );
});

interface UnderProps extends Pick<Props, "id" | "inFree" | "cat" | "width" | "open" | "acts"> {
  /** What is known of the misra as it stands. */
  readonly view: View | undefined;
  /** What its sign opens: `view`, or the last one while only its marks have changed. */
  readonly about: View | undefined;
  readonly taqti: Taqti | null;
  readonly written: boolean;
  readonly ok: boolean;
  readonly lone: LineResult["words"][number] | undefined;
}
/**
 * The taqti and the verdict: apart from the misra's text and number, so a
 * letter, or a misra put in above, does not draw them again (#144).
 */
const Under = memo(function Under(p: UnderProps) {
  const { t, lang } = useTexts();
  const { id, view: current, about, taqti, ok, lone, acts } = p;
  const verdict = useVerdict(current, ok, p.inFree);
  const status = about && (
    <Status
      id={id}
      view={about}
      ok={ok}
      inFree={p.inFree}
      cat={p.cat}
      onReport={() => acts.current.open(id, "report")}
      onPin={(metre) => acts.current.editor.setPin(metre)}
      onText={(to) => acts.current.editor.write(id, to, to.length)}
      onZer={(z, answer) => acts.current.editor.answerZer(id, about.text, z, answer)}
      onAccept={() => acts.current.editor.accept(about.text)}
      onDelete={() => acts.current.remove(id)}
    />
  );
  if (lone) return <LoneWord word={lone} />;
  if (!taqti && !p.written) return null;
  return (
    <>
      {taqti && taqti.cols.length > 0 ? (
        <Rack
          id={id}
          taqti={taqti}
          result={current?.result ?? null}
          width={p.width}
          ok={ok || !current}
          open={p.open}
          chosen={current?.chosen}
          zers={current?.zers ?? NO_ZERS}
          said={current && !ok ? wordTexts(current, t, lang) : NOTHING}
          doubts={current?.doubts}
          bahr={
            current ? (
              <BahrName
                view={current}
                cat={p.cat}
                onPin={(metre) => acts.current.editor.setPin(metre)}
              />
            ) : (
              t("row.bahr")
            )
          }
          status={status}
          onWord={(x, word) => acts.current.open(x, word)}
        />
      ) : current && current.level !== "pending" ? (
        // Nothing to lay out: the verdict alone, in words.
        <div className="unlaid">
          {status}
          <span aria-hidden="true">{verdict}</span>
        </div>
      ) : (
        // Its place, while the engine loads.
        <div className="rack hold" />
      )}
      {/* Said to a screen reader as it comes; the eye has the sign and the red word. */}
      <p
        className="verdict vh"
        role="status"
        data-result={verdict === "" ? undefined : current?.text}
      >
        {verdict}
      </p>
    </>
  );
});
