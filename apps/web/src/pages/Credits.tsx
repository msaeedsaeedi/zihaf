// SPDX-License-Identifier: GPL-2.0-only
// The credits page (WP-OPS-03, §10 "Licensing and attribution"): who built
// it, Aruuz and its author, the licence, the sources, the fonts, and the packages the
// site's scripts carry. That last list is made by the build from what it
// bundled (Vite's `build.license`, integrations/static-pages.ts), so it
// cannot fall behind the dependencies. The Urdu is provisional until the
// maintainer reads it (#62, #190).
import { formatNumber } from "../i18n/messages.ts";
import { Both } from "../i18n/T.tsx";
import { Prose, type Section, type Words } from "./prose.tsx";

export const CREDITS_TITLE: Words = { ur: "اعتراف", en: "Credits" };

const REPO = "https://github.com/msaeedsaeedi/zihaf";
/** The file whose full texts the page links to; written by the build. */
export const LICENCES_FILE = "licences.txt";

/** A package the site's scripts carry, as the build found it. */
export interface Bundled {
  readonly name: string;
  readonly version: string;
  /** Its SPDX licence expression, where its package.json gives one. */
  readonly identifier?: string;
}

/** Packages of one scope (`@radix-ui/...`), named once on the page. */
export interface Family {
  readonly scope: string;
  readonly members: readonly Bundled[];
}

/** The packages under one licence: those of a scope with more than one are a family. */
export interface LicenceGroup {
  /** Undefined where the packages state none. */
  readonly identifier?: string;
  readonly count: number;
  readonly single: readonly Bundled[];
  readonly families: readonly Family[];
}

const byName = (a: Bundled, b: Bundled) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
const scopeOf = (name: string): string | undefined =>
  name.startsWith("@") && name.includes("/") ? name.slice(0, name.indexOf("/")) : undefined;

/**
 * The packages grouped by licence, the largest group first and those that
 * state no licence last, so a licence is named once and not on every row.
 */
export function groupPackages(bundled: readonly Bundled[]): LicenceGroup[] {
  const byLicence = new Map<string | undefined, Bundled[]>();
  for (const b of bundled) byLicence.set(b.identifier, [...(byLicence.get(b.identifier) ?? []), b]);
  const groups = [...byLicence].map(([identifier, list]): LicenceGroup => {
    const scopes = new Map<string, Bundled[]>();
    for (const b of list) {
      const scope = scopeOf(b.name);
      if (scope !== undefined) scopes.set(scope, [...(scopes.get(scope) ?? []), b]);
    }
    const families = [...scopes]
      .filter(([, members]) => members.length > 1)
      .map(([scope, members]) => ({ scope, members: members.toSorted(byName) }))
      .toSorted((a, b) => (a.scope < b.scope ? -1 : 1));
    const inFamily = new Set(families.flatMap((f) => f.members));
    return {
      ...(identifier === undefined ? {} : { identifier }),
      count: list.length,
      single: list.filter((b) => !inFamily.has(b)).toSorted(byName),
      families,
    };
  });
  return groups.toSorted(
    (a, b) =>
      Number(a.identifier === undefined) - Number(b.identifier === undefined) ||
      b.count - a.count ||
      ((a.identifier ?? "") < (b.identifier ?? "") ? -1 : 1),
  );
}

// Names and versions are not words of either language: they are set left to
// right, so in Urdu too a scoped name keeps its @ in front and every name
// starts at the same edge.
const Grid = (p: { readonly list: readonly Bundled[]; readonly prefix?: string }) => (
  <ul className="pkg-grid" dir="ltr" translate="no">
    {p.list.map((b) => (
      <li key={b.name}>
        <span className="pkg-name">{p.prefix ? b.name.slice(p.prefix.length) : b.name}</span>{" "}
        <span className="pkg-version">{b.version}</span>
      </li>
    ))}
  </ul>
);

const Packages = (p: { readonly bundled: readonly Bundled[] }) => (
  // Closed at first: a long list that few come for, open without a script.
  <details className="pkgs">
    <summary>
      <Both
        ur={`${formatNumber(p.bundled.length, "ur")} پیکج`}
        en={p.bundled.length === 1 ? "The package" : `The ${p.bundled.length} packages`}
      />
    </summary>
    {groupPackages(p.bundled).map((g) => (
      <section key={g.identifier ?? ""} className="pkg-group">
        <h3>
          {g.identifier === undefined ? (
            <Both ur="لائسنس درج نہیں" en="Licence not stated" />
          ) : (
            <span dir="ltr" translate="no">
              {g.identifier}
            </span>
          )}{" "}
          <span className="pkg-count">
            <Both
              ur={`${formatNumber(g.count, "ur")} پیکج`}
              en={`${g.count} ${g.count === 1 ? "package" : "packages"}`}
            />
          </span>
        </h3>
        {g.single.length > 0 && <Grid list={g.single} />}
        {g.families.map((f) => (
          <div key={f.scope} className="pkg-family">
            <h4 dir="ltr" translate="no">
              {f.scope}
            </h4>
            <Grid list={f.members} prefix={`${f.scope}/`} />
          </div>
        ))}
      </section>
    ))}
  </details>
);

function sections(bundled: readonly Bundled[]): Section[] {
  return [
    {
      id: "aruuz",
      paras: [
        [
          { ur: "زحاف ", en: "Built by " },
          {
            ur: "محمد سعید سعیدی",
            en: "Mohammad Saeed Saeedi",
            href: "https://msaeedsaeedi.com",
          },
          { ur: " نے بنایا ہے۔", en: "." },
        ],
        [
          {
            ur: "زحاف Aruuz کی آزاد، نئی تعمیر ہے، جو Sayed Zeeshan Asghar کا تقطیع کا انجن اور لغت ہے (۲۰۱۴ سے ۲۰۱۵)۔ زحاف کے عروضی قاعدے، بحروں کی فہرست اور لغت کی بنیاد ان کا کام ہے۔ زحاف میں Aruuz کا کوئی کوڈ نہیں؛ یہ شروع سے نئے سرے سے لکھا گیا۔ اصل کام کا پورا اعتراف انھی کا ہے: ",
            en: "Zihaf is an independent rebuild of Aruuz, the scansion engine and dictionary by Sayed Zeeshan Asghar (2014 to 2015). Zihaf's prosody rules, metre catalogue and dictionary started from his work. Zihaf has none of Aruuz's code; it was written again from the start. Full credit for the original work remains with him: ",
          },
          {
            ur: "Aruuz کا ذخیرہ",
            en: "the Aruuz repository",
            href: "https://github.com/sayedzeeshan/Aruuz",
          },
          { ur: "۔", en: "." },
        ],
      ],
    },
    {
      id: "licence",
      heading: { ur: "لائسنس", en: "Licence" },
      paras: [
        [
          {
            ur: "زحاف کا کوڈ، دستاویزات اور Aruuz سے آیا ڈیٹا (لغت اور بحروں کی فہرست) GNU General Public License کے نسخہ ۲ کے تحت ہیں، صرف اسی نسخے کے، جو Aruuz کا لائسنس ہے۔ جانچ کے کلام اور فونٹ کے لائسنس نیچے ہیں۔ ",
            en: "Zihaf's code, documentation and the data that comes from Aruuz (the dictionary and the metre catalogue) are under the GNU General Public License, version 2 only, the licence of Aruuz. The verse it is tested on and the fonts have their own licences, below. ",
          },
          { ur: "ماخذ", en: "The source", href: REPO },
          { ur: "، ", en: ", " },
          { ur: "NOTICE", en: "NOTICE", href: `${REPO}/blob/main/NOTICE` },
          { ur: " اور ", en: " and " },
          { ur: "AUTHORS", en: "AUTHORS", href: `${REPO}/blob/main/AUTHORS` },
          { ur: " دیکھیں۔", en: " say more." },
        ],
      ],
    },
    {
      id: "sources",
      heading: { ur: "ماخذ", en: "Sources" },
      paras: [
        [
          {
            ur: "۲۰۱۵ کے بعد شامل کیے گئے الفاظ اور بحروں کی شکلیں اس شائع شدہ کام کا حوالہ دیتی ہیں جس سے وہ لی گئیں؛ ڈیٹا کی ہر سطر میں اس کا نام ہے، اور سب کام ",
            en: "Words and bahr forms added since 2015 cite the published work they come from, named in each row of the data; all the works are listed in ",
          },
          {
            ur: "حوالوں کی فہرست",
            en: "the references",
            href: `${REPO}/blob/main/docs/appendices/e-references.md`,
          },
          { ur: " میں درج ہیں۔", en: "." },
        ],
        [
          {
            ur: "شامل یا درست کیے گئے الفاظ کے لیے سب سے زیادہ حوالہ ان لغات کا ہے: ",
            en: "The dictionaries cited most for added and corrected words are ",
          },
          {
            ur: "John T. Platts کی A Dictionary of Urdu, Classical Hindi, and English (۱۸۸۴)",
            en: "John T. Platts, A Dictionary of Urdu, Classical Hindi, and English (1884)",
            href: "https://dsal.uchicago.edu/dictionaries/platts/",
          },
          { ur: "، ", en: "; " },
          {
            ur: "ریختہ ڈکشنری",
            en: "Rekhta Dictionary",
            href: "https://www.rekhtadictionary.com/",
          },
          {
            ur: "، اور اردو لغت بورڈ کی اردو لغت۔",
            en: "; and the Urdu Lughat of the Urdu Dictionary Board.",
          },
        ],
        [
          {
            ur: "زحاف کی جانچ کا کلام عوامی ملکیت میں ہے۔ اس کا متن اردو ویکی ماخذ سے CC BY-SA 4.0 کے تحت لیا گیا ہے، اور ",
            en: "The verse Zihaf is tested on is in the public domain. Its text comes from Urdu Wikisource under CC BY-SA 4.0, and ",
          },
          {
            ur: "ہر صفحہ",
            en: "each page",
            href: `${REPO}/blob/main/data/corpus/sources.tsv`,
          },
          {
            ur: " ذخیرے میں درج ہے۔ غالب کی غزلوں کی بحریں ",
            en: " is listed in the repository. The bahrs of Ghalib's ghazals are those Frances W. Pritchett gives in ",
          },
          {
            ur: "A Desertful of Roses",
            en: "A Desertful of Roses",
            href: "https://franpritchett.com/00ghalib/",
          },
          {
            ur: " سے ہیں، جو Frances W. Pritchett کا کام ہے۔ غالب کے متن کے کچھ مصرعے بھی انھی کے نسخے سے درست کیے گئے؛ ",
            en: ". Some lines of Ghalib's text were also corrected from her edition; ",
          },
          {
            ur: "ہر تصحیح",
            en: "each correction",
            href: `${REPO}/blob/main/data/corpus/corrections.tsv`,
          },
          { ur: " درج ہے۔", en: " is listed." },
        ],
      ],
    },
    {
      id: "fonts",
      heading: { ur: "فونٹ", en: "Fonts" },
      paras: [
        [
          {
            ur: "Noto Nastaliq Urdu اور Noto Naskh Arabic (The Noto Project Authors)، اور Hanken Grotesk (The Hanken Grotesk Project Authors)، SIL Open Font License 1.1 کے تحت؛ اس کا متن بھی ",
            en: "Noto Nastaliq Urdu and Noto Naskh Arabic (The Noto Project Authors), and Hanken Grotesk (The Hanken Grotesk Project Authors), under the SIL Open Font License 1.1; its text is also in ",
          },
          { ur: "اسی فائل", en: "the licence file", href: `/${LICENCES_FILE}` },
          {
            ur: " میں ہے جس میں پیکجوں کے لائسنس ہیں۔",
            en: ".",
          },
        ],
      ],
    },
    {
      id: "software",
      heading: { ur: "سافٹ ویئر", en: "Software" },
      paras: [
        [
          {
            ur: "سائٹ کے اسکرپٹ ان پیکجوں کے کوڈ پر مشتمل ہیں۔ ان کے لائسنس کا پورا متن ",
            en: "The site's scripts carry code from these packages. The full text of their licences is in ",
          },
          { ur: "ایک فائل", en: "one file", href: `/${LICENCES_FILE}` },
          { ur: " میں ہے۔", en: "." },
        ],
      ],
      body: <Packages bundled={bundled} />,
    },
    {
      id: "contributors",
      heading: { ur: "شراکت دار", en: "Contributors" },
      paras: [
        [
          {
            ur: "ہر وہ شخص جس نے ذخیرے میں حصہ ڈالا؛ ",
            en: "Everyone who has contributed to the repository; see ",
          },
          { ur: "git کی تاریخ", en: "its history", href: `${REPO}/commits/main` },
          { ur: " دیکھیں۔", en: "." },
        ],
      ],
    },
  ];
}

export const Credits = (p: { readonly bundled: readonly Bundled[] }) => (
  <Prose title={CREDITS_TITLE} sections={sections(p.bundled)} />
);
