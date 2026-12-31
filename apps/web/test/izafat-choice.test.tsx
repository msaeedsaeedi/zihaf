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
  answerZer,
  type Choices,
  choicesFrom,
  chooseWeight,
  fixedFor,
  NO_CHOICES,
  refuseIzafat,
  stored,
} from "../src/taqti/own.ts";
import { WordPanel } from "../src/taqti/Panels.tsx";
import { kindOf } from "../src/taqti/Verdict.tsx";
import { Zers } from "../src/taqti/ZerAnswer.tsx";
import {
  type Catalogue,
  lineView,
  needsIslah,
  phraseOf,
  poemView,
  type View,
} from "../src/taqti/view.ts";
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
const RAMAL = "ramal-musamman-mahzuf";
const KHAFIF = "khafif-musaddas-makhbun-mahzuf";
const HAZAJ = "hazaj-musamman-salim";
const A = "دل ناداں تجھے ہوا کیا ہے";
/** Ghalib 29:12, its three marks taken off. */
const THREE = "حباب موجہ رفتار ہے نقش قدم میرا";

/** A misra as the page shows it with these choices, its diagnosis included. */
function show(text: string, metre: string, c: Choices = NO_CHOICES): View {
  const lines = [{ at: 0, text }];
  const fixed = fixedFor(lines, c);
  const r = engine.scanPoem([text], { metre }, fixed);
  const poem = poemView(r, metre, cat);
  const none = new Map<number, number>();
  const islah = needsIslah(r, 0, poem, none)
    ? engine.islah([text], 0, { metre }, fixed)
    : undefined;
  const refused = c.refused.get(text);
  const asked =
    refused && engine.scanPoem([text], { metre }, fixedFor(lines, { ...c, refused: new Map() }));
  return lineView(r, 0, poem, cat, none, islah, { refused, asked: asked?.lines[0] });
}
/** Each question with its answer. */
const rows = (v: View) => v.zers.map((z) => [z.words, z.answer]);
/** The misra and the choices once the user gives `answer` for the izafat after `word`. */
function answered(text: string, c: Choices, metre: string, word: number, answer: boolean | null) {
  const z = show(text, metre, c).zers.find((x) => x.word === word);
  if (!z) throw new Error("not asked");
  const to = answer === true ? z.yes : z.bare;
  return { text: to, c: answerZer(c, text, to, word, answer) };
}

describe("R-CRW-012: a fit that rests on an izafat nobody typed", () => {
  test("is not a plain fit: it has a sign of its own, and asks", () => {
    const v = show(A, KHAFIF);
    expect(v.level).toBe("fits");
    expect([kindOf(v, false), kindOf(v, true)]).toEqual(["zer", "ok"]);
    expect(rows(v)).toEqual([["دل ناداں", null]]);
    // Not said a second time as a note.
    expect(v.notes.some((n) => n.kind === "zer")).toBe(false);
  });

  test("yes writes that zer: a plain fit, and the row stays with its answer", () => {
    const { text, c } = answered(A, NO_CHOICES, KHAFIF, 0, true);
    expect(text).toBe("دلِ ناداں تجھے ہوا کیا ہے");
    const v = show(text, KHAFIF, c);
    expect([kindOf(v, false), rows(v)]).toEqual(["fits", [["دل ناداں", true]]]);
  });

  test("no breaks the bahr at that word, and yes can still be said in its place", () => {
    const no = answered(A, NO_CHOICES, KHAFIF, 0, false);
    const v = show(no.text, KHAFIF, no.c);
    expect([v.level, v.breaks.map((b) => b.at), rows(v)]).toEqual([
      "broken",
      [0],
      [["دل ناداں", false]],
    ]);
    const yes = answered(no.text, no.c, KHAFIF, 0, true);
    expect(yes).toEqual(answered(A, NO_CHOICES, KHAFIF, 0, true));
  });

  test("from yes to no takes the mark out, and no answer is as it was at first", () => {
    const yes = answered(A, NO_CHOICES, KHAFIF, 0, true);
    const no = answered(yes.text, yes.c, KHAFIF, 0, false);
    expect(no).toEqual({ text: A, c: refuseIzafat(NO_CHOICES, A, 0, true) });
    for (const s of [yes, no])
      expect(answered(s.text, s.c, KHAFIF, 0, null)).toEqual({ text: A, c: NO_CHOICES });
  });

  test("every row stays, in its place, whatever is answered", () => {
    const start = rows(show(THREE, HAZAJ));
    expect(start).toEqual([
      ["حباب موجہ", null],
      ["موجہ رفتار", null],
      ["نقش قدم", null],
    ]);
    // First to last, in all ways: each step keeps the other rows as they were.
    for (const answers of [
      [true, true, true],
      [false, false, false],
      [false, true, null],
      [true, false, true],
      [null, false, true],
    ]) {
      let at = { text: THREE, c: NO_CHOICES };
      const want = start.map((r) => [...r]);
      for (const [k, word] of [0, 1, 4].entries()) {
        const answer = answers[k] ?? null;
        at = answered(at.text, at.c, HAZAJ, word, answer);
        want[k] = [want[k]?.[0] ?? "", answer];
        expect([answers, k, rows(show(at.text, HAZAJ, at.c))]).toEqual([answers, k, want]);
      }
    }
  });

  test("a hamza is written on a silent ہ, and taken off again", () => {
    const yes = answered("حبابِ موجہ رفتار ہے نقش قدم میرا", NO_CHOICES, HAZAJ, 1, true);
    expect(yes.text).toBe("حبابِ موجۂ رفتار ہے نقش قدم میرا");
    expect(answered(yes.text, yes.c, HAZAJ, 1, null).text).toBe("حبابِ موجہ رفتار ہے نقش قدم میرا");
  });

  test("a misra with no izafat asks nothing, nor a zer inside a word or on the last one", () => {
    for (const text of ["آخر اس درد کی دوا کیا ہے", "آخر اِس درد کی دوا کیا ہےِ"])
      expect([text, show(text, KHAFIF).zers]).toEqual([text, []]);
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
    const next = answerZer(c, THREE, to, 0, true);
    expect([next.fixes.get(to), next.refused.get(to)]).toEqual([
      new Map([[6, "=="]]),
      new Set([4]),
    ]);
    expect(answerZer(NO_CHOICES, THREE, to, 0, true)).toEqual(NO_CHOICES);
  });

  test("the same misra elsewhere in the poem keeps its weights and refusals", () => {
    const c = refuseIzafat(chooseWeight(NO_CHOICES, THREE, 6, "میرا", "=="), THREE, 4, true);
    const to = "حبابِ موجہ رفتار ہے نقش قدم میرا";
    const next = answerZer(c, THREE, to, 0, true, true);
    for (const text of [THREE, to])
      expect([next.fixes.get(text), next.refused.get(text)]).toEqual([
        new Map([[6, "=="]]),
        new Set([4]),
      ]);
    // Back to the text the other has: what each had is there, and the answer.
    const other = chooseWeight(next, THREE, 3, "ہے", "-");
    const back = answerZer(other, to, THREE, 0, false);
    expect([back.fixes.get(THREE), back.refused.get(THREE), back.fixes.has(to)]).toEqual([
      new Map([
        [6, "=="],
        [3, "-"],
      ]),
      new Set([4, 0]),
      false,
    ]);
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
  const pressed = (v: View): (string | undefined)[] =>
    [
      ...renderToStaticMarkup(<Zers zers={v.zers} onAnswer={() => {}} />).matchAll(
        /aria-pressed="(\w+)"/g,
      ),
    ].map((m) => m[1]);
  test("the same two buttons whatever the answer, the one given pressed", () => {
    expect(pressed(show(A, KHAFIF))).toEqual(["false", "false"]);
    const no = refuseIzafat(NO_CHOICES, A, 0, true);
    expect(pressed(show(A, KHAFIF, no))).toEqual(["false", "true"]);
    expect(pressed(show("دلِ ناداں تجھے ہوا کیا ہے", KHAFIF))).toEqual(["true", "false"]);
  });
});

describe("R-CRW-012: words joined by izafat open together", () => {
  test("a phrase is all the words joined to the one pressed, and no others", () => {
    const { zers } = show(THREE, HAZAJ);
    expect([0, 1, 2, 3, 4, 5, 6].map((w) => phraseOf(zers, w))).toEqual([
      [0, 1, 2],
      [0, 1, 2],
      [0, 1, 2],
      [3],
      [4, 5],
      [4, 5],
      [6],
    ]);
  });
  test("R-CRW-013: one typed with a shadda on the same letter is there, answered yes", () => {
    const { zers } = show("خطِّ جامِ مے سراسر رشتۂ گوہر ہوا", RAMAL);
    expect(zers.map((z) => [z.word, z.answer])).toEqual([
      [0, true],
      [1, true],
      [4, true],
    ]);
  });
  test("one refused stays in its phrase, where the answer can be changed", () => {
    const v = show(A, KHAFIF, refuseIzafat(NO_CHOICES, A, 0, true));
    expect(phraseOf(v.zers, 1)).toEqual([0, 1]);
  });
  const panel = (v: View, word: number): string =>
    renderToStaticMarkup(
      <WordPanel
        view={v}
        word={word}
        accepted={false}
        inFree={false}
        choices={NO_CHOICES}
        onChoose={() => {}}
        onEverywhere={() => {}}
        onZer={() => {}}
        onReport={() => {}}
        onPut={() => {}}
        onAccept={() => {}}
        onClose={() => {}}
      />,
    );
  const title = (html: string) => html.match(/<h3[^>]*>([^<]*)</)?.[1];
  const parts = (html: string) => html.match(/class="part"/g)?.length ?? 0;

  test("the panel of either word is the phrase's, with every sound and its izafat", () => {
    const v = show(A, KHAFIF);
    for (const word of [0, 1]) {
      const html = panel(v, word);
      expect([title(html), parts(html)]).toEqual(["دلِ ناداں", 2]);
      expect(html.match(/class="zer-row"/g)).toHaveLength(1);
      // The sound the izafat gives is marked.
      expect(html.match(/<em lang="ur" class="zer">([^<]*)</)?.[1]).toBe("لِ");
    }
    const chain = panel(show(THREE, HAZAJ), 1);
    expect([title(chain), parts(chain)]).toEqual(["حبابِ موجۂ رفتار", 3]);
    const no = show(A, KHAFIF, refuseIzafat(NO_CHOICES, A, 0, true));
    expect(title(panel(no, 0))).toBe("دل ناداں");
  });
  test("a word joined to none has its own panel, as before", () => {
    const html = panel(show(A, KHAFIF), 2);
    expect([title(html), parts(html), html.includes("zer-row")]).toEqual(["تجھے", 0, false]);
  });
});
