// SPDX-License-Identifier: GPL-2.0-only
// The what's new page (WP-OPS-03): what a poet would notice, by the day it
// went live. This is the layout only: the entries are files, one per day, in
// content/changelog (integrations/changelog.ts reads them). When one is
// added: CONTRIBUTING.md, "What's new".
import { Both } from "../i18n/T.tsx";
import { Prose, type Section } from "./prose.tsx";
import { SITE_PAGES } from "./site.ts";

export interface Day {
  /** The day the changes went live, `YYYY-MM-DD` in UTC. */
  readonly date: string;
  readonly changes: readonly { readonly ur: string; readonly en: string }[];
}

const day = (date: string, locale: string): string =>
  new Date(date).toLocaleDateString(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

/** The version: the commit, filled in by the page's script (client/built.ts), and the data files. */
const VERSION: Section = {
  id: "version",
  heading: { ur: "نسخہ", en: "Version" },
  paras: [
    [
      {
        ur: "لغت اور بحروں کی فائلوں کے نسخے ",
        en: "The versions of the site's dictionary and metre files are in ",
      },
      { ur: "version.json", en: "version.json", href: "/version.json" },
      { ur: " میں ہیں۔", en: "." },
    ],
  ],
  body: (
    <p id="built" hidden>
      <Both ur="یہ سائٹ کوڈ کے نسخے " en="This site was built from version " />
      <a dir="ltr" translate="no" />
      <Both ur=" سے بنی ہے۔" en=" of the code." />
    </p>
  ),
};

export const Changelog = (p: { readonly days: readonly Day[] }) => (
  <Prose
    title={SITE_PAGES.changelog.title}
    sections={[
      ...p.days.map((e): Section => ({
        id: `d-${e.date}`,
        heading: { ur: day(e.date, "ur-PK-u-nu-arabext"), en: day(e.date, "en-GB") },
        paras: e.changes.map((c) => [c]),
        list: true,
      })),
      VERSION,
    ]}
  />
);
