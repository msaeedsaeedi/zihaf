// SPDX-License-Identifier: GPL-2.0-only
// Whether an izafat follows a word (R-CRW-012): a yes and a no side by side,
// the one that holds pressed. Pressed again it is no answer, and the engine
// reads the misra as it finds best. The row is there whatever the answer, so
// nothing moves under the hand.
import { useTexts } from "../prefs.ts";
import type { Zer } from "./view.ts";

/** An answer on one izafat: null takes it back. */
export type OnAnswer = (zer: Zer, answer: boolean | null) => void;

export function Zers({ zers, onAnswer }: { readonly zers: readonly Zer[]; onAnswer: OnAnswer }) {
  const { t } = useTexts();
  return zers.map((z) => (
    <div className="zer-row" key={z.word} role="group" aria-label={z.words}>
      <bdi lang="ur" className="w">
        {z.words}
      </bdi>
      <span className="two">
        {([true, false] as const).map((is) => (
          <button
            key={String(is)}
            type="button"
            aria-pressed={z.answer === is}
            onClick={() => onAnswer(z, z.answer === is ? null : is)}
          >
            {t(is ? "zer.is" : "zer.not")}
          </button>
        ))}
      </span>
    </div>
  ));
}
