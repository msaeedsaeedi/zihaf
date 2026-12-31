// SPDX-License-Identifier: GPL-2.0-only
// The user's own weight for a word (#142, R-LEX-070): its sounds, each turned
// from short to long by a press, in one misra or in the whole poem.
import { Switch } from "@base-ui/react/switch";
import { Minus, Plus } from "@phosphor-icons/react";
import { useRef } from "react";
import { formatNumber } from "../i18n/messages.ts";
import { useNotation, useTexts } from "../prefs.ts";
import { Btn, glyph, IconBtn } from "../ui/controls.tsx";
import type { Weight } from "./model.ts";

/** As many sounds as the row has room for; no Urdu word has more. */
export const MAX_SOUNDS = 10;

/** The weights with one sound turned; one left open is first made short, which is where it differs. */
export const turned = (weights: string, i: number): string =>
  weights.slice(0, i) + (weights[i] === "-" ? "=" : "-") + weights.slice(i + 1);

interface Props {
  /** The weight in use, the user's or not; empty where none is known. */
  readonly weights: string;
  /** The letters under each sound, where they are known. */
  readonly letters: readonly string[] | null;
  /** The user gave it. */
  readonly chosen: boolean;
  /** The engine did not know it. */
  readonly unlisted: boolean;
  readonly everywhere: boolean;
  /** No more words can be given a weight for the whole poem. */
  readonly full: boolean;
  readonly onChange: (weights: string | null) => void;
  readonly onEverywhere: (on: boolean) => void;
  readonly onReport: () => void;
}
export function OwnWeight(p: Props) {
  const { t, lang } = useTexts();
  const notation = useNotation();
  const sounds = Array.from(p.weights);
  const row = useRef<HTMLDivElement>(null);
  const letters = p.letters?.length === sounds.length ? p.letters : null;
  return (
    <section className="own-weight">
      <div className="head">
        <h4 id="own-weight">{t("own.weight")}</h4>
        <IconBtn
          icon={<Minus />}
          label={t("own.less")}
          disabled={sounds.length < 2}
          onClick={() => p.onChange(p.weights.slice(0, -1))}
        />
        <IconBtn
          icon={<Plus />}
          label={t("own.more")}
          disabled={sounds.length >= MAX_SOUNDS}
          onClick={() => p.onChange(`${p.weights}=`)}
        />
      </div>
      <div ref={row} className="sounds" dir="rtl" role="group" aria-labelledby="own-weight">
        {sounds.map((c, i) => {
          const name = t(c === "-" ? "sound.short" : c === "=" ? "sound.long" : "sound.either");
          return (
            <button
              type="button"
              key={i}
              className={`cell ${c === "-" ? "s" : c === "=" ? "l" : "x"}`}
              onClick={() => p.onChange(turned(p.weights, i))}
            >
              <span className="vh">{`${formatNumber(i + 1, lang)}: ${name}`}</span>
              <em lang="ur" aria-hidden="true">
                {letters?.[i]}
              </em>
              <b dir="ltr" aria-hidden="true">
                {glyph(c as Weight | "x", notation)}
              </b>
            </button>
          );
        })}
      </div>
      <label className="switch-row">
        <Switch.Root
          className="switch everywhere"
          checked={p.everywhere}
          disabled={!p.chosen || (p.full && !p.everywhere)}
          onCheckedChange={p.onEverywhere}
        >
          <Switch.Thumb />
        </Switch.Root>
        {t("own.everywhere")}
      </label>
      {/* The way back is always there, and works once there is a weight to take back. */}
      <footer>
        <Btn
          label={t("bahr.auto")}
          disabled={!p.chosen}
          onClick={() => {
            // The button is off next, which would lose the focus.
            row.current?.querySelector("button")?.focus({ preventScroll: true });
            p.onChange(null);
          }}
        />
        {p.chosen && p.unlisted && (
          <Btn label={t("own.report")} className="tell" onClick={p.onReport} />
        )}
      </footer>
    </section>
  );
}
