// SPDX-License-Identifier: GPL-2.0-only
// #271, ADR-047: the bahr row says which feet may take another form, and lists
// the forms. The feet expected here are written by hand from the catalogue.
import { beforeAll, describe, expect, test } from "bun:test";
import { createEngine, type Engine } from "@zihaf/engine";
import { Tooltip } from "@base-ui/react/tooltip";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { metreModule } from "../integrations/metre-feet.ts";
import { loadArtefacts } from "../src/engine/loader.ts";
import { catalogueDir, loadMetres } from "../src/metres/catalogue.ts";
import { Forms } from "../src/taqti/Forms.tsx";
import { changingFeet } from "../src/taqti/metre-search.ts";
import { Rack } from "../src/taqti/Rack.tsx";
import { type Catalogue, filling, lineView, poemView, type Taqti } from "../src/taqti/view.ts";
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
const inOrder = (feet: ReadonlySet<number>): number[] => [...feet].toSorted((a, b) => a - b);
const count = (text: string, part: string): number => text.split(part).length - 1;

describe("#271: the feet that may take another form", () => {
  test("those that differ in some form of the family, and no others", () => {
    const at = (id: string) => inOrder(changingFeet(cat, id));
    // فاعلاتن مفاعلن فَعِلن: the first may be فعلاتن, the last فِعْلن.
    expect(at(KHAFIF)).toEqual([0, 2]);
    // مفاعلن فعلاتن مفاعلن فَعِلن: the second may be مفعولن, the last فِعْلن.
    expect(at("mujtass-musamman-makhbun-mahzuf")).toEqual([1, 3]);
    // The first is مفعول or مفعولن; every other foot changes too.
    expect(at("rubai-hazaj-musamman-akhrab-makfuf-majbub")).toEqual([0, 1, 2, 3]);
    for (const one of ["hazaj-musamman-salim", "own", "nonesuch"]) expect(at(one)).toEqual([]);
  });
  test("they are the same whichever form of the family the row shows", () => {
    expect(cat.families.length).toBeGreaterThan(10);
    for (const family of cat.families) {
      const sets = new Set(family.map((id) => inOrder(changingFeet(cat, id)).join()));
      expect([family[0], sets.size]).toEqual([family[0], 1]);
    }
  });
});

describe("#271: the marks in the row", () => {
  const rack = (taqti: Taqti | null, metre = KHAFIF): string => {
    if (!taqti) throw new Error("no taqti");
    return html(
      <Rack
        id={7}
        taqti={taqti}
        result={null}
        width={900}
        ok
        open={null}
        chosen={undefined}
        said={new Map()}
        doubts={undefined}
        bahr="b"
        status="s"
        changing={changingFeet(cat, metre)}
        onWord={() => {}}
        onForms={() => {}}
      />,
    );
  };
  const bahr = (metre = KHAFIF) => poemView(null, metre, cat).bahr;
  test("an empty misra and one being written have a button on each foot that may change", () => {
    const empty = rack(filling(null, undefined, bahr()));
    const begun = rack(filling(engine.scanLine("دلِ ناداں"), undefined, bahr()));
    for (const row of [empty, begun]) {
      expect(row).toContain('data-forms="7-0"');
      expect(row).toContain('data-forms="7-2"');
      expect(count(row, "data-forms")).toBe(2);
    }
  });
  test("a misra with nothing left to write has none, whether it fits or not", () => {
    const poem = ["درد مِنّت کشِ دوا نہ ہوا", "موت کا ایک رات معین ہے"];
    const r = engine.scanPoem(poem, { metre: KHAFIF });
    const view = poemView(r, KHAFIF, cat);
    for (const [i, level] of (["fits", "broken"] as const).entries()) {
      const v = lineView(r, i, view, cat, new Map(), engine.islah(poem, i, { metre: KHAFIF }));
      expect(v.level).toBe(level);
      expect(count(rack(v.taqti), "data-forms")).toBe(0);
    }
  });
  test("a misra that stopped early keeps them", () => {
    const r = engine.scanPoem(["آخر اس درد"], { metre: KHAFIF });
    const v = lineView(r, 0, poemView(r, KHAFIF, cat), cat, new Map());
    expect(v.level).toBe("unfinished");
    expect(count(rack(v.taqti), "data-forms")).toBe(2);
  });
  test("a bahr with one form has none", () => {
    const one = "hazaj-musamman-salim";
    expect(count(rack(filling(null, undefined, bahr(one)), one), "data-forms")).toBe(0);
  });
});

describe("#271: the list of forms", () => {
  const list = (id: string): string => html(<Forms cat={cat} id={id} onPin={() => {}} />);
  test("has every form of the family once, the row's first and marked", () => {
    for (const family of cat.families)
      for (const id of family) {
        const row = list(id);
        expect([id, count(row, "<li")]).toEqual([id, family.length]);
        expect(count(row, "aria-current")).toBe(1);
        expect(row.indexOf("aria-current")).toBeLessThan(row.indexOf("</li>"));
      }
  });
  test("C-08: forms are said to mix only where a source is recorded", () => {
    const mix = "ایک کلام میں یہ صورتیں مل سکتی ہیں";
    expect(list(KHAFIF)).toContain(mix);
    expect(list("rajaz-musamman-matvi")).not.toContain(mix);
    expect(list("rajaz-musamman-matvi")).toContain("قریب کی صورتیں");
  });
  test("the extra short is told where the metre allows it", () => {
    const end = "آخر میں ایک زائد ہجائے کوتاہ";
    const middle = "وقفے سے پہلے ایک زائد ہجائے کوتاہ";
    expect([list(KHAFIF).includes(end), list(KHAFIF).includes(middle)]).toEqual([true, false]);
    expect(list("rajaz-musamman-matvi-makhbun")).toContain(middle);
  });
});
