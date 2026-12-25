// SPDX-License-Identifier: GPL-2.0-only
// #271, ADR-047: the page says how many forms the poem's bahr has, and lists them.
import { beforeAll, describe, expect, test } from "bun:test";
import { createEngine, type Engine } from "@zihaf/engine";
import { Tooltip } from "@base-ui/react/tooltip";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { metreModule } from "../integrations/metre-feet.ts";
import { loadArtefacts } from "../src/engine/loader.ts";
import { catalogueDir, loadMetres } from "../src/metres/catalogue.ts";
import { Forms, FormsLink } from "../src/taqti/Forms.tsx";
import type { Catalogue } from "../src/taqti/view.ts";
import { BASE, fakeSite } from "./engine-fakes.ts";

let engine: Engine;
let cat: Catalogue;
beforeAll(async () => {
  const site = await fakeSite();
  engine = createEngine((await loadArtefacts(BASE, { fetch: site.fetch })).artefacts);
  cat = {
    metres: new Map(engine.metres().map((m) => [m.id, m])),
    ...metreModule(loadMetres(catalogueDir())),
  };
});
const KHAFIF = "khafif-musaddas-makhbun-mahzuf";
const html = (node: ReactNode): string =>
  renderToStaticMarkup(<Tooltip.Provider>{node}</Tooltip.Provider>);
const count = (text: string, part: string): number => text.split(part).length - 1;

describe("#271: the number of forms beside the bahr's name", () => {
  const link = (id: string): string => html(<FormsLink cat={cat} id={id} />);
  test("counts the whole family, the same whichever form the bahr is named by", () => {
    // The first foot and the last have two kinds each; the rubai has twelve metres.
    expect(link(KHAFIF)).toContain(">۴ صورتیں<");
    expect(link(`${KHAFIF}-maqtu-2`)).toBe(link(KHAFIF));
    expect(link("rubai-hazaj-musamman-akhrab-makfuf-majbub")).toContain(">۱۲ صورتیں<");
  });
  test("is not there for a bahr with one form, nor for one of the user's own", () => {
    for (const one of ["hazaj-musamman-salim", "own", "nonesuch"]) expect(link(one)).toBe("");
  });
});

describe("#271: the list of forms", () => {
  const list = (id: string): string => html(<Forms cat={cat} id={id} />);
  test("has every form of the family once, the bahr's own first and whole", () => {
    for (const family of cat.families)
      for (const id of family) {
        const rows = list(id).split("<li>").slice(1);
        expect([id, rows.length]).toEqual([id, family.length]);
        expect(rows.map((row) => row.includes('class="own"'))).toEqual(
          family.map((_, i) => i === 0),
        );
        const names = rows.map((row) => row.match(/class="vh">([^<]*)</)?.[1]);
        expect(names[0]).toBe(cat.metres.get(id)?.nameUr);
        expect(new Set(names)).toEqual(new Set(family.map((x) => cat.metres.get(x)?.nameUr)));
      }
  });
  test("weights stand at the bahr's own feet and at those another form changes, no others", () => {
    const rows = list(KHAFIF).split("<li>").slice(1);
    // فاعلاتن مفاعلن فَعِلن, then its first foot, its last, and both changed.
    expect(rows.map((row) => [...row.matchAll(/dir="ltr">([12]+)</g)].map((m) => m[1]))).toEqual([
      ["2122", "1212", "112"],
      ["1122"],
      ["22"],
      ["1122", "22"],
    ]);
  });
  test("is to read: nothing in it can be pressed", () => {
    for (const [id = ""] of cat.families) expect(list(id)).not.toMatch(/<(button|a|input)\b/);
  });
  test("C-08: forms are said to mix only where a source is recorded", () => {
    const mix = "ایک کلام میں یہ صورتیں مل سکتی ہیں";
    expect(list(KHAFIF)).toContain(mix);
    expect(list("rajaz-musamman-matvi")).not.toContain(mix);
    expect(list("rajaz-musamman-matvi")).toContain("قریب کی صورتیں");
  });
  test("the extra short is told once if every form allows it, else at the forms that do", () => {
    const end = "آخر میں ایک زائد ہجائے کوتاہ";
    const middle = "وقفے سے پہلے ایک زائد ہجائے کوتاہ";
    expect([count(list(KHAFIF), end), count(list(KHAFIF), middle)]).toEqual([1, 0]);
    // Of the three orders of رجز مطوی, the two with a caesura allow it there.
    for (const id of ["rajaz-musamman-matvi", "rajaz-musamman-matvi-makhbun"]) {
      const rows = list(id).split("<li>").slice(1);
      const at = rows.map((row) => row.split("</li>")[0]?.includes(middle));
      expect([rows.length, count(list(id), end), count(list(id), middle)]).toEqual([3, 1, 2]);
      expect(at[0]).toBe(id !== "rajaz-musamman-matvi");
    }
  });
});
