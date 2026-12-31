// SPDX-License-Identifier: GPL-2.0-only
// The tie between two joined words (#142): one, where they meet, and none
// where the row ends between them.
import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { Rack } from "../src/taqti/Rack.tsx";
import type { Col, Taqti } from "../src/taqti/view.ts";

const none = (): void => {};
/** Two feet of four long sounds; `words` gives each sound's word, the first with an izafat. */
const rack = (words: readonly number[], width: number): string => {
  const cols: Col[] = words.map((word, i) => ({
    need: "=",
    has: "=",
    edit: null,
    word,
    letters: "با",
    foot: Math.floor(i / 4),
  }));
  const taqti = {
    cols,
    feet: [
      { ur: "الف", en: "a" },
      { ur: "ب", en: "b" },
    ],
    words: [0, 1].map((i) => ({
      surface: `w${i}`,
      guessed: false,
      rules: i === 0 ? ["R-CRW-010"] : [],
    })),
  } as unknown as Taqti;
  return renderToStaticMarkup(
    <Rack
      id={0}
      taqti={taqti}
      result={null}
      width={width}
      ok
      open={null}
      chosen={undefined}
      zers={[]}
      said={new Map()}
      doubts={undefined}
      bahr={null}
      status={null}
      onWord={none}
    />,
  );
};
const ties = (html: string): number => html.match(/class="seg[^"]* links/g)?.length ?? 0;
const bands = (html: string): number => html.match(/class="band"/g)?.length ?? 0;

describe("R-CRW-010: the tie of an izafat", () => {
  test("stands once, where the two words meet", () => {
    const html = rack([0, 0, 0, 1, 1, 1, 1, 1], 900);
    expect([bands(html), ties(html)]).toEqual([1, 1]);
  });
  test("is not drawn into the margin where the row ends between them", () => {
    const html = rack([0, 0, 0, 0, 1, 1, 1, 1], 120);
    expect([bands(html), ties(html)]).toEqual([2, 0]);
  });
  test("a word the row's end divides has it at its own end alone", () => {
    const html = rack([0, 0, 0, 0, 0, 1, 1, 1], 120);
    expect([bands(html), ties(html)]).toEqual([2, 1]);
  });
});
