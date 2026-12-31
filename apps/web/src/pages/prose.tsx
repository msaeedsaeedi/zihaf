// SPDX-License-Identifier: GPL-2.0-only
// Text of a page of its own, in both languages (FR-UI-01). Rendered at build
// time only: none of it is in the browser's scripts. A link is a part of its
// own, around both languages, so each language's text stays one plain span
// that the site check can pair.
import type { ReactNode } from "react";
import { Both } from "../i18n/T.tsx";

/** A run of text in both languages; with `href`, a link. */
export interface Words {
  readonly ur: string;
  readonly en: string;
  readonly href?: string;
}
/** A paragraph, or a list item: runs of text, read in order. */
export type Para = readonly Words[];

export interface Section {
  readonly id: string;
  readonly heading?: Words;
  /** Markup of its own, before the paragraphs (the How to use page's sher). */
  readonly lead?: ReactNode;
  readonly paras: readonly Para[];
  /** Its paragraphs are a list. */
  readonly list?: boolean;
  /** Markup of its own, after the paragraphs (the credits page's packages). */
  readonly body?: ReactNode;
}

const Run = ({ w }: { readonly w: Words }) =>
  w.href === undefined ? (
    <Both ur={w.ur} en={w.en} />
  ) : (
    <a href={w.href}>
      <Both ur={w.ur} en={w.en} />
    </a>
  );

const Runs = ({ p }: { readonly p: Para }) => p.map((w, i) => <Run key={i} w={w} />);

export const Prose = (p: { readonly title: Words; readonly sections: readonly Section[] }) => (
  <article className="prose">
    <h1>
      <Both ur={p.title.ur} en={p.title.en} />
    </h1>
    {p.sections.map((s) => (
      <section key={s.id} id={s.id}>
        {s.heading && (
          <h2>
            <Both ur={s.heading.ur} en={s.heading.en} />
          </h2>
        )}
        {s.lead}
        {s.list ? (
          <ul>
            {s.paras.map((para, i) => (
              <li key={i}>
                <Runs p={para} />
              </li>
            ))}
          </ul>
        ) : (
          s.paras.map((para, i) => (
            <p key={i}>
              <Runs p={para} />
            </p>
          ))
        )}
        {s.body}
      </section>
    ))}
  </article>
);
