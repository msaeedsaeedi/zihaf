// SPDX-License-Identifier: GPL-2.0-only
// The metre index and one page per metre (WP-WEB-05, FR-MTR-01), in both
// languages on the same page. They are plain HTML: no script runs in them but
// the header's. Examples come from published sources (#148, ADR-036).
import type { ReactNode } from "react";
import { Both, T } from "../i18n/T.tsx";
import type { MetrePage } from "../metres/catalogue.ts";
import { Digits } from "../ui/controls.tsx";

const GROUPS = ["regular", "rubai", "hindi", "zamzama"] as const;

export const MetreIndex = ({ pages }: { readonly pages: readonly MetrePage[] }) => (
  <>
    <h1>
      <T k="metres.title" />
    </h1>
    <p className="lead">
      <T k="metres.lead" />
    </p>
    {GROUPS.map((g) => (
      <section key={g}>
        <h2>
          <T k={`pin.${g}`} />
        </h2>
        <ul className="metre-list">
          {pages
            .filter((p) => p.group === g)
            .map((p) => (
              <li key={p.id}>
                <a href={`/metres/${p.id}/`}>
                  <Both ur={p.nameUr} en={p.nameEn} />
                </a>
                <Digits pattern={p.pattern} />
              </li>
            ))}
        </ul>
      </section>
    ))}
  </>
);

const Row = ({ name, children }: { readonly name: ReactNode; readonly children: ReactNode }) => (
  <>
    <dt>{name}</dt>
    <dd>{children}</dd>
  </>
);

export const Metre = ({ page }: { readonly page: MetrePage }) => (
  <>
    <p>
      <a href="/metres/">
        <T k="metre.back" />
      </a>
    </p>
    <h1>
      <Both ur={page.nameUr} en={page.nameEn} />
    </h1>
    <p>
      <a className="btn solid" href={`/?metre=${page.id}`}>
        <T k="metre.pin" />
      </a>
    </p>
    <dl className="metre">
      <Row name={<T k="metre.pattern" />}>
        <Digits pattern={page.pattern} />{" "}
        <span className="digits" dir="ltr">
          {page.pattern}
        </span>
      </Row>
      <Row name={<T k="metre.feet" />}>
        <ol className="metre-feet">
          {page.feet.map((f, i) => (
            <li key={i}>
              <Both ur={f.nameUr} en={f.nameEn} /> <Digits pattern={f.pattern} />
            </li>
          ))}
        </ol>
      </Row>
      <Row name={<T k="metre.zihafat" />}>
        {page.zihafat.length === 0 ? (
          <T k="metre.noZihafat" />
        ) : (
          <span lang="en" dir="ltr">
            {page.zihafat.join(", ")}
          </span>
        )}
      </Row>
      {page.variants.length > 0 && (
        <Row name={<T k="metre.variants" />}>
          <ul>
            {page.variants.map((v) => (
              <li key={v}>
                <T k={`variant.${v}`} />
              </li>
            ))}
          </ul>
        </Row>
      )}
      <Row name={<T k="metre.group" />}>
        <T k={`pin.${page.group}`} />
      </Row>
      <Row name={<T k="metre.frequency" />}>
        <T k={`freq.${page.frequency}`} />
      </Row>
      <Row name={<T k="metre.family" />}>
        {page.family.id === page.id ? (
          <Both ur={page.family.nameUr} en={page.family.nameEn} />
        ) : (
          <a href={`/metres/${page.family.id}/`}>
            <Both ur={page.family.nameUr} en={page.family.nameEn} />
          </a>
        )}
      </Row>
      {page.related.length > 0 && (
        <Row name={<T k="metre.related" />}>
          <ul>
            {page.related.map((r) => (
              <li key={r.id}>
                <a href={`/metres/${r.id}/`}>
                  <Both ur={r.nameUr} en={r.nameEn} />
                </a>
              </li>
            ))}
          </ul>
        </Row>
      )}
      {page.aliases.length > 0 && (
        <Row name={<T k="metre.aliases" />}>
          <span lang="ur" dir="rtl">
            {page.aliases.join("، ")}
          </span>
        </Row>
      )}
      <Row name={<T k="metre.examples" />}>
        {page.examples.length === 0 ? (
          <T k="metre.noExamples" />
        ) : (
          <ul>
            {page.examples.map((e) => (
              <li key={e} lang="ur" dir="rtl">
                {e}
              </li>
            ))}
          </ul>
        )}
      </Row>
    </dl>
  </>
);

export const NotFound = () => (
  <>
    <h1>
      <T k="notFound.title" />
    </h1>
    <p>
      <a href="/">
        <T k="notFound.back" />
      </a>
    </p>
  </>
);
