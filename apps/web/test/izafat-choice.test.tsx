// SPDX-License-Identifier: GPL-2.0-only
// R-CRW-012, FR-TAQ-06 on the page (#294): a misra that fits only with an
// izafat nobody typed says so, and the user says yes or no to each. Checked on
// the built artefacts and real scans.
import { beforeAll, describe, expect, test } from "bun:test";
import { createEngine, type Engine } from "@zihaf/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { metreModule } from "../integrations/metre-feet.ts";
import { loadArtefacts } from "../src/engine/loader.ts";
import { catalogueDir, loadMetres } from "../src/metres/catalogue.ts";
import { dashes, isMiss } from "../src/taqti/misses.ts";
import {
  type Choices,
  choicesFrom,
  chooseWeight,
  fixedFor,
  NO_CHOICES,
  refuseIzafat,
  rewritten,
  stored,
} from "../src/taqti/own.ts";
import { kindOf, Zers } from "../src/taqti/Verdict.tsx";
import { type Catalogue, lineView, needsIslah, poemView, type View } from "../src/taqti/view.ts";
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
const HAZAJ = "hazaj-musamman-salim";
const A = "دل ناداں تجھے ہوا کیا ہے";
/** Ghalib 29:12, its three marks taken off. */
const THREE = "حباب موجہ رفتار ہے نقش قدم میرا";

/** A misra as the page shows it with these choices, its diagnosis included. */
function show(text: string, metre: string, c: Choices = NO_CHOICES): View {
  const fixed = fixedFor([{ at: 0, text }], c);
  const r = engine.scanPoem([text], { metre }, fixed);
  const poem = poemView(r, metre, cat);
  const none = new Map<number, number>();
  const islah = needsIslah(r, 0, poem, none)
    ? engine.islah([text], 0, { metre }, fixed)
    : undefined;
  return lineView(r, 0, poem, cat, none, islah, c.refused.get(text));
}
const asked = (v: View) => v.zers.map((z) => [z.words, z.text === null]);

describe("R-CRW-012: a fit that rests on an izafat nobody typed", () => {
  test("is not a plain fit: it has a sign of its own, and asks", () => {
    const v = show(A, KHAFIF);
    expect(v.level).toBe("fits");
    expect(kindOf(v, false)).toBe("zer");
    expect(kindOf(v, true)).toBe("ok");
    expect(v.zers).toEqual([{ word: 0, words: "دلِ ناداں", text: "دلِ ناداں تجھے ہوا کیا ہے" }]);
    // Not said a second time as a note.
    expect(v.notes.some((n) => n.kind === "zer")).toBe(false);
  });

  test("yes writes that zer, and then it is a plain fit with nothing to ask", () => {
    const v = show(show(A, KHAFIF).zers[0]?.text ?? "", KHAFIF);
    expect([kindOf(v, false), v.zers]).toEqual(["fits", []]);
  });

  test("no breaks the bahr at that word, and the answer is there to take back", () => {
    const c = refuseIzafat(NO_CHOICES, A, 0, true);
    const v = show(A, KHAFIF, c);
    expect(v.level).toBe("broken");
    expect(v.breaks.map((b) => b.at)).toEqual([0]);
    expect(v.zers).toEqual([{ word: 0, words: "دل ناداں", text: null }]);
    expect(refuseIzafat(c, A, 0, false)).toEqual(NO_CHOICES);
  });

  test("each izafat has its own question, and a yes to one leaves the others", () => {
    const v = show(THREE, HAZAJ);
    expect(asked(v)).toEqual([
      ["حبابِ موجہ", false],
      ["موجۂ رفتار", false],
      ["نقشِ قدم", false],
    ]);
    const one = v.zers[2]?.text ?? "";
    expect(one).toBe("حباب موجہ رفتار ہے نقشِ قدم میرا");
    const next = show(one, HAZAJ);
    expect([kindOf(next, false), next.zers.map((z) => z.word)]).toEqual(["zer", [0, 1]]);
  });

  test("a no to one stays beside the questions of the others", () => {
    // In either bahr of this family, with the first izafat refused.
    const c = refuseIzafat(NO_CHOICES, THREE, 0, true);
    const v = show(THREE, HAZAJ, c);
    expect(v.zers[0]).toEqual({ word: 0, words: "حباب موجہ", text: null });
    expect(v.zers.filter((z) => z.word === 0)).toHaveLength(1);
  });

  test("a typed zer, and a misra that needs none, ask nothing", () => {
    for (const text of ["دلِ ناداں تجھے ہوا کیا ہے", "آخر اس درد کی دوا کیا ہے"]) {
      const v = show(text, KHAFIF);
      expect([text, kindOf(v, false), v.zers]).toEqual([text, "fits", []]);
    }
  });

  test("it is no miss, and a dash of the rail shows it before a plain fit", () => {
    expect(isMiss("zer")).toBe(false);
    expect(dashes(["fits", "zer", "fits"], 1)[0]?.kind).toBe("zer");
    expect(dashes(["zer", "broken"], 1)[0]?.kind).toBe("broken");
  });
});

describe("FR-TAQ-06: what the user answered is kept", () => {
  test("a refusal goes to the engine beside a weight for the same word", () => {
    const c = refuseIzafat(chooseWeight(NO_CHOICES, A, 0, "دل", "="), A, 0, true);
    expect(
      fixedFor(
        [
          { at: 0, text: THREE },
          { at: 1, text: A },
        ],
        c,
      ),
    ).toEqual([
      { line: 1, word: 0, weights: "=" },
      { line: 1, word: 0, izafat: false },
    ]);
  });

  test("writing a zer keeps the misra's other answers and weights", () => {
    const c = refuseIzafat(chooseWeight(NO_CHOICES, THREE, 6, "میرا", "=="), THREE, 4, true);
    const to = "حبابِ موجہ رفتار ہے نقش قدم میرا";
    const next = rewritten(c, THREE, to);
    expect([next.fixes.get(to), next.refused.get(to)]).toEqual([
      new Map([[6, "=="]]),
      new Set([4]),
    ]);
    expect(rewritten(NO_CHOICES, THREE, to)).toEqual(NO_CHOICES);
  });

  test("it is stored with the misra, and dropped when the misra is gone or it is damaged", () => {
    const c = refuseIzafat(refuseIzafat(NO_CHOICES, A, 0, true), THREE, 1, true);
    const kept = JSON.parse(JSON.stringify(stored(c, [A]))) as unknown;
    expect(choicesFrom(kept)).toEqual(refuseIzafat(NO_CHOICES, A, 0, true));
    // What an older version stored has none, and one with none is stored as before.
    expect(choicesFrom({ fixes: [], everywhere: [] })).toEqual(NO_CHOICES);
    expect(stored(NO_CHOICES, [A])).toEqual({ fixes: [], everywhere: [] });
    for (const refused of [
      3,
      [3],
      [[A]],
      [[A, 0]],
      [[A, []]],
      [[A, [-1, 0.5, "0", null]]],
      [[1, [0]]],
    ])
      expect(choicesFrom({ fixes: [], everywhere: [], refused })).toEqual(NO_CHOICES);
  });
});

describe("R-CRW-012: the question in the misra's pop-up", () => {
  const html = (v: View): string =>
    renderToStaticMarkup(<Zers zers={v.zers} onYes={() => {}} onNo={() => {}} onBack={() => {}} />);
  test("yes and no for one that is open, and only taking back for one refused", () => {
    const open = html(show(A, KHAFIF));
    expect(open).toContain("دلِ ناداں");
    expect(open.match(/<button/g)).toHaveLength(2);
    const refused = html(show(A, KHAFIF, refuseIzafat(NO_CHOICES, A, 0, true)));
    expect(refused).toContain("دل ناداں");
    expect(refused.match(/<button/g)).toHaveLength(1);
  });
});
