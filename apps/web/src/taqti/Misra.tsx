// SPDX-License-Identifier: GPL-2.0-only
// One misra: its text, its taqti under it and what is said of it. The rows
// keep their place from the first letter on, so a result moves nothing.
import { memo, type RefObject, useLayoutEffect, useRef } from "react";
import { formatNumber } from "../i18n/messages.ts";
import { useTexts } from "../prefs.ts";
import { LoneWord } from "./Panels.tsx";
import { Rack } from "./Rack.tsx";
import type { Editor } from "./useEditor.ts";
import { Status, Verdict } from "./Verdict.tsx";
import type { Catalogue, Taqti, View } from "./view.ts";

export type Spot = "report" | number;

/** What a misra can ask for: the latest functions, in a box that stays the same. */
export interface Acts {
  readonly editor: Editor;
  open(id: number, spot: Spot): void;
}

interface Props {
  readonly id: number;
  /** Its number among the misras, for its name and beside it. */
  readonly n: number;
  /** The first misra of a sher. */
  readonly first: boolean;
  readonly text: string;
  readonly placeholder: string | undefined;
  readonly typing: boolean;
  /** Its finished words, while it is typed. */
  readonly typed: Taqti | null;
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
  readonly acts: RefObject<Acts>;
}

export const Misra = memo(function Misra(p: Props) {
  const { t, lang } = useTexts();
  const { id, acts } = p;
  const field = useRef<HTMLTextAreaElement>(null);
  const held = useRef<Taqti | null>(null);
  const text = p.text.trim();
  const current = p.view?.text === text && !p.typing ? p.view : undefined;
  const ok = p.accepted && !p.typing;
  // Between two results the last taqti stays, without its faults.
  const taqti = text === "" && !p.typing ? p.typed : (current?.taqti ?? p.typed ?? held.current);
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
    const el = field.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [p.text, p.width, p.size, line]);
  return (
    <li className={`misra${p.first ? " first" : ""}`} data-heard={p.heard ?? undefined}>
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
        value={p.text}
        placeholder={p.placeholder}
        aria-label={`${t("misra.label")} ${formatNumber(p.n, lang)}`}
        onChange={(e) => acts.current.editor.write(id, e.target.value.replace(/\n/g, " "))}
        onKeyDown={(e) => acts.current.editor.onKeyDown(id, e)}
        onPaste={(e) => acts.current.editor.onPaste(id, e)}
        onFocus={() => {
          acts.current.editor.lastField.current = id;
        }}
        onBlur={() => {
          if (p.typing) acts.current.editor.rest();
        }}
      />
      {lone ? (
        <LoneWord word={lone} />
      ) : (
        (taqti || text !== "") && (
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
                status={current && <Status view={current} ok={ok} />}
                onWord={(x, word) => acts.current.open(x, word)}
              />
            ) : (
              // Its place, while the engine loads.
              <div className="rack hold" />
            )}
            <Verdict
              id={id}
              view={current}
              ok={ok}
              inFree={p.inFree}
              cat={p.cat}
              onReport={() => acts.current.open(id, "report")}
              onPin={(metre) => acts.current.editor.setPin(metre)}
              onText={(to) => acts.current.editor.write(id, to, to.length)}
              onAccept={() => acts.current.editor.accept(text)}
              onWord={() =>
                acts.current.open(id, current?.taqti?.cols.find((c) => c.edit)?.word ?? 0)
              }
            />
          </>
        )
      )}
    </li>
  );
});
