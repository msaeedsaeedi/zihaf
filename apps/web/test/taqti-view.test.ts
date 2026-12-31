// SPDX-License-Identifier: GPL-2.0-only
// What the taqti view shows (#142), on the built artefacts and real scans. The
// bahr row is checked against the catalogue and the scan, not against the
// view's own arithmetic.
import { beforeAll, describe, expect, test } from "bun:test";
import { createEngine, type Engine, type PoemResult } from "@zihaf/engine";
import { loadArtefacts } from "../src/engine/loader.ts";
import {
  bahrOf,
  type Catalogue,
  filling,
  footColours,
  type Level,
  lineView,
  needsIslah,
  numbers,
  otherBahrs,
  type PoemView,
  poemView,
  summary,
  type Taqti,
  type View,
} from "../src/taqti/view.ts";
import { catalogueDir, loadMetres } from "../src/metres/catalogue.ts";
import { findMetres } from "../src/taqti/metre-search.ts";
import { metreModule } from "../integrations/metre-feet.ts";
import { BASE, fakeSite, LINES } from "./engine-fakes.ts";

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

const [C02 = "", C03 = "", PROSE = "", UNKNOWN = ""] = LINES;
const NONE: ReadonlyMap<number, number> = new Map();
const id = (line: string): string => engine.scanLine(line).matches[0]?.metreId ?? "?";

/** Every line of a poem as the page ends up showing it, diagnoses included. */
function show(lines: readonly string[], pin: string | null = null) {
  const r = engine.scanPoem([...lines], pin === null ? {} : { metre: pin });
  const poem = poemView(r, pin, cat);
  const views = lines.map((_, i) =>
    lineView(
      r,
      i,
      poem,
      cat,
      NONE,
      needsIslah(r, i, poem, NONE)
        ? engine.islah([...lines], i, pin === null ? {} : { metre: pin })
        : undefined,
    ),
  );
  return { r, poem, views };
}
const levels = (vs: readonly View[]): Level[] => vs.map((v) => v.level);
const sums = (poem: PoemView, vs: readonly View[], accepted: readonly string[] = []) =>
  summary(poem, new Map(vs.map((v, i) => [i, v])), [...vs.keys()], new Set(accepted));
const needs = (t: Taqti | null): string => (t?.cols ?? []).map((c) => c.need ?? ".").join("");
const has = (t: Taqti | null): string => (t?.cols ?? []).map((c) => c.has ?? ".").join("");

describe("#142: a metre as places to fill", () => {
  test("has the catalogue's weights, and a name for every foot of every metre", () => {
    let laid = 0;
    for (const m of cat.metres.values()) {
      const b = bahrOf(m.id, cat);
      if (m.group === "hindi" || m.group === "zamzama") {
        expect(b).toBeNull();
        continue;
      }
      if (!b) throw new Error(`${m.id} has no bahr`);
      expect(b.weights.join("")).toBe(m.pattern.replace(/[^=-]/g, ""));
      expect(b.feet.length).toBe(cat.feet[m.id]?.length ?? -1);
      expect(b.feet.filter((f) => f.ur === "" || f.en === "")).toEqual([]);
      expect([b.foot[0], b.foot.at(-1)]).toEqual([0, b.feet.length - 1]);
      laid++;
    }
    expect(laid).toBeGreaterThan(100);
  });
  test("no metre, or one that is not in the catalogue, has none", () => {
    expect([bahrOf(null, cat), bahrOf("nonesuch", cat)]).toEqual([null, null]);
  });
});

describe("#142: a misra while it is typed", () => {
  const bahr = () => bahrOf(id(C03), cat);
  test("nothing typed is the whole bahr, waiting", () => {
    const t = filling(null, undefined, bahr());
    expect(needs(t)).toBe((cat.metres.get(id(C03))?.pattern ?? "").replace(/[^=-]/g, ""));
    expect(t?.cols.every((c) => c.word === -1 && c.has === null)).toBe(true);
    expect(filling(null, undefined, null)).toBeNull();
  });
  test("its words fill the bahr from the start, and no fault is marked", () => {
    const t = filling(engine.scanLine("دلِ ناداں"), undefined, bahr());
    const n = t?.cols.filter((c) => c.word >= 0).length ?? 0;
    expect(n).toBeGreaterThan(2);
    expect(t?.cols.slice(0, n).every((c) => c.word >= 0)).toBe(true);
    expect(t?.cols.some((c) => c.edit !== null)).toBe(false);
    expect(t?.cols).toHaveLength(bahr()?.weights.length ?? -1);
  });
  test("a misra longer than the bahr keeps every sound; without a bahr none is needed", () => {
    const long = engine.scanLine(`${C03} ${C03}`);
    const t = filling(long, undefined, bahr());
    expect(t?.cols.length).toBeGreaterThan(bahr()?.weights.length ?? 99);
    expect(t?.cols.at(-1)?.need).toBeNull();
    expect(needs(filling(engine.scanLine(C03), undefined, null))).toMatch(/^\.+$/);
  });
});

describe("R-POEM-010 R-RNK-060: which bahr the poem is held to", () => {
  test("a pin, the poem's own, or the first misra's that fits", () => {
    const basis = (lines: string[], pin?: string) => {
      const { poem } = show(lines, pin);
      return [poem.basis, poem.metreId];
    };
    expect(basis([C03])).toEqual(["line", id(C03)]);
    expect(basis([PROSE, C03])).toEqual(["line", id(C03)]);
    expect(basis([C02, C02, C02])).toEqual(["poem", id(C02)]);
    expect(basis([C02, C02, C02], id(C03))).toEqual(["pin", id(C03)]);
    expect(basis([PROSE])).toEqual([null, null]);
    expect(poemView(null, null, cat).metreId).toBeNull();
    expect(poemView(null, id(C02), cat).bahr?.weights).toHaveLength(16);
  });
  // One poem may close with فعلن and فِعْلن (handbook §6.1, #14 and #15).
  test("a kept bahr takes its other forms, and says where another bahr breaks it", () => {
    const poem = ["درد مِنّت کشِ دوا نہ ہوا", "موت کا ایک دن معین ہے", C02];
    for (const line of poem.slice(0, 2)) {
      const { poem: held, views } = show(poem, id(line));
      expect(held.metreId).toBe(id(line));
      expect(levels(views).slice(0, 2)).toEqual(["fits", "fits"]);
      expect(levels(views)[2]).not.toBe("fits");
    }
    expect(id(poem[0] ?? "")).not.toBe(id(poem[1] ?? ""));
  });
  // One word changed in the misra above: دن to رات, one short too many.
  const ONE_OFF = "موت کا ایک رات معین ہے";
  const familyOf = (metre: string): readonly string[] =>
    cat.families.find((f) => f.includes(metre)) ?? [];
  const faults = (v: View | undefined): string[] =>
    v?.taqti?.cols.flatMap((c) => (c.edit === null ? [] : [`${c.word} ${c.edit}`])) ?? [];
  test("R-RNK-060: a broken misra is laid against the nearest form, whichever is kept (#270)", () => {
    const poem = ["درد مِنّت کشِ دوا نہ ہوا", "موت کا ایک دن معین ہے", ONE_OFF];
    const [open = "", shut = ""] = poem.map(id);
    expect(familyOf(open)).toContain(shut);
    expect(familyOf(open)).toHaveLength(4);
    for (const pin of familyOf(open)) {
      const v = show(poem, pin).views[2];
      expect([pin, v?.level, v?.metreId, faults(v)]).toEqual([pin, "broken", shut, ["3 del"]]);
      expect(v?.breaks).toHaveLength(1);
    }
  });
  test("R-RNK-060: so it is with no bahr kept, in a sher and in a poem (#270)", () => {
    const open = "درد مِنّت کشِ دوا نہ ہوا";
    for (const [lines, basis] of [
      [[open, ONE_OFF], "line"],
      [[open, open, open, ONE_OFF], "poem"],
    ] as const) {
      const { poem, views } = show(lines);
      expect([poem.basis, poem.metreId]).toEqual([basis, id(open)]);
      expect(faults(views.at(-1))).toEqual(["3 del"]);
    }
  });
  test("R-RNK-060: at the same cost it is laid against the kept form (#270)", () => {
    const poem = [C03, C03, ONE_OFF];
    const pin = id("درد مِنّت کشِ دوا نہ ہوا");
    const r = engine.scanPoem(poem, { metre: pin });
    const islah = engine.islah(poem, 2, { metre: pin });
    const level = {
      ...islah,
      candidates: islah.candidates.map((c) => ({ ...c, cost: 16 })),
    };
    expect(islah.candidates[0]?.metreId).not.toBe(pin);
    expect(lineView(r, 2, poemView(r, pin, cat), cat, NONE, level).metreId).toBe(pin);
  });
  test("R-RNK-060: a bahr outside the family is never the nearest while one in it is there (#270)", () => {
    const poem = [C03, C03, ONE_OFF];
    const r = engine.scanPoem(poem);
    const islah = engine.islah(poem, 2);
    const [near] = islah.candidates;
    if (!near) throw new Error("no candidate");
    const other = { ...near, metreId: id(C02), cost: 0 };
    const v = (candidates: (typeof near)[]) =>
      lineView(r, 2, poemView(r, null, cat), cat, NONE, { ...islah, candidates });
    expect(v([other, near]).metreId).toBe(near.metreId);
    expect(v([other]).metreId).toBe(id(C02));
  });
  // The rubai's forms have 10 to 13 sounds. Ten here, in none of them, then eight.
  test("R-RNK-060: unfinished is counted from the shortest form, whichever is kept (#270)", () => {
    const rubai = [...cat.metres.values()].filter((m) => m.group === "rubai").map((m) => m.id);
    expect(rubai).toHaveLength(12);
    const whole = "محبت آسماں دنیا نظر";
    const cut = "محبت آسماں دنیا";
    for (const pin of rubai) {
      const level = (line: string) => show([line], pin).views[0]?.level;
      expect([pin, level(whole), level(cut)]).toEqual([pin, "broken", "unfinished"]);
    }
  });
  test("a close choice says so, but not when pinned", () => {
    const r = engine.scanPoem([C02, C02, C02]);
    if (!r.dominant) throw new Error("no metre for the poem");
    const close: PoemResult = { ...r, dominant: { ...r.dominant, margin: "close" } };
    expect([poemView(close, null, cat).close, poemView(close, id(C02), cat).close]).toEqual([
      true,
      false,
    ]);
  });
});

describe("#142: one verdict for each misra", () => {
  test("a misra in the bahr has the bahr over it, cell for cell", () => {
    const { views } = show([C03, C03]);
    expect(levels(views)).toEqual(["fits", "fits"]);
    const [v] = views;
    expect(needs(v?.taqti ?? null)).toBe(has(v?.taqti ?? null));
    expect(v?.breaks).toEqual([]);
    expect(v?.taqti?.feet).toHaveLength(3);
  });
  test("one that fits another bahr is broken in this one, with a place", () => {
    const { views } = show([C02, C02, C03, C02]);
    expect(engine.scanLine(C03).level).toBe("fits");
    expect(views[2]?.level).not.toBe("fits");
    const broken = show([C03, C03, C03, "آخر اس بہت درد کی دوا کیا ہے"]).views[3];
    expect(broken?.level).toBe("broken");
    expect(broken?.breaks.length).toBeGreaterThan(0);
    expect(broken?.taqti?.cols.some((c) => c.edit !== null)).toBe(true);
    expect(broken?.metreId).toBe(id(C03));
  });
  test("one that stops early is unfinished, not wrong, and stays at the start", () => {
    for (const lines of [
      [C03, "آخر اس درد"],
      [C03, C03, C03, "آخر"],
    ]) {
      const { r, poem, views } = show(lines);
      const v = views.at(-1);
      expect(v?.level).toBe("unfinished");
      expect(v?.taqti?.cols[0]?.word).toBe(0);
      expect(v?.taqti?.cols.at(-1)?.word).toBe(-1);
      expect(needsIslah(r, lines.length - 1, poem, NONE)).toBe(false);
    }
  });
  test("prose alone is in no bahr: it is not called wrong", () => {
    const [v] = show([PROSE]).views;
    expect(v?.level).toBe("unknown");
    expect(v?.breaks).toEqual([]);
    expect(needs(v?.taqti ?? null)).toMatch(/^\.+$/);
  });
  test("a line the engine did not check says why, and is no fault", () => {
    const { r, poem, views } = show([C02, UNKNOWN, C02, C02]);
    expect(views[1]?.level).toBe("unchecked");
    expect(views[1]?.reason?.en).toBeTruthy();
    expect(needsIslah(r, 1, poem, NONE)).toBe(false);
  });
  test("until its diagnosis is there, a misra off the bahr says nothing", () => {
    const { r, poem } = show([C03, C03, C03, `${C03} ${C03}`]);
    expect(needsIslah(r, 3, poem, NONE)).toBe(true);
    const v = lineView(r, 3, poem, cat, NONE);
    expect([v.level, v.breaks]).toEqual(["pending", []]);
    expect(lineView(r, 3, poem, cat, NONE, null).level).toBe("broken");
  });
});

describe("R-CRW-012: izafats the text has no mark for", () => {
  // M. H. Azad's "Hubb-e vatan" with no izafat marks: the first line lacks one.
  const AZAD = [
    "اے آفتاب حب وطن تو کدھر ہے آج",
    "تو ہے کدھر کہ کچھ نہیں آتا نظر ہے آج",
    "تجھ بن جہاں ہے آنکھوں میں اندھیر ہو رہا",
    "اور انتظام دل ہے زبر زیر ہو رہا",
  ];
  test("the misra fits, and the zer is offered", () => {
    const { poem, views } = show(AZAD);
    expect(sums(poem, views)).toMatchObject({ total: 4, fit: 4, first: null });
    const zer = views[0]?.zers[0];
    expect(zer?.words).toBe("حب وطن");
    // With it in, there is nothing left to say.
    const fixed = show([zer?.yes ?? "", ...AZAD.slice(1)]).views[0];
    expect(fixed?.level).toBe("fits");
    expect(fixed?.zers.map((z) => z.answer)).toEqual([true]);
  });
});

describe("R-POEM-030: free verse in the view", () => {
  // Lines of Amir Minai's and Ghalib's in mutaqarib, cut and joined at their
  // feet: two to six of fauulun. The last two break a foot.
  const FREE = [
    "ہوئے نامور بے نشاں کیسے کیسے",
    "نکیلے سجیلے",
    "جواں کیسے کیسے نہ گل ہیں نہ غنچے",
    "نہ گل ہیں نہ غنچے نو بوٹے نہ پتے زمیں کھا",
    "وہاں ان کو گزرے",
    "گماں کیسے کیسے زمیں کھا",
    "قیامت کے فتنے کو کم دیکھتے",
    "ہیں تماشا",
  ];
  test("the foot is named, not a metre, and no line is off it", () => {
    const { poem, views } = show(FREE);
    expect([poem.free, poem.metreId]).toEqual([{ ur: "فعولن", en: "fauulun" }, null]);
    expect(new Set(levels(views))).toEqual(new Set(["fits"]));
    expect(views[0]?.taqti?.feet).toHaveLength(4);
  });
  test("a line off the foot is broken, and a guessed one is not sure", () => {
    const { views } = show([...FREE, C02]);
    expect(levels(views).slice(7)).toEqual(["fits", "broken"]);
    // No such word: the model guesses it.
    const odd = "نہ گل ہیں نہ زڑڑے نو بوٹے نہ پتے زمیں کھا وہاں ان کو گزرے";
    expect(show([...FREE.slice(0, 6), odd]).views[6]?.level).toBe("notSure");
  });
  test("a pin holds free verse to a bahr", () => {
    expect(show(FREE, id(C02)).poem).toMatchObject({ free: null, basis: "pin" });
  });
});

describe("#142: what the bar says of the poem", () => {
  test("counts what fits, and points at the first misra off the bahr", () => {
    const off = "آخر اس بہت درد کی دوا کیا ہے";
    const { poem, views } = show([C03, off, C03, C03]);
    expect(sums(poem, views)).toEqual({ total: 4, fit: 3, unsure: 0, accepted: 0, first: 1 });
    // An accepted misra is counted apart: it is never said to fit.
    expect(sums(poem, views, [off])).toEqual({
      total: 4,
      fit: 3,
      unsure: 0,
      accepted: 1,
      first: null,
    });
  });
  test("a misra that only perhaps fits is counted apart, so the poem is not said to fit whole", () => {
    const { poem, views } = show([C03, C03, C03]);
    const [a, b, c] = views as [View, View, View];
    expect(sums(poem, [a, { ...b, level: "notSure" }, c])).toMatchObject({
      total: 3,
      fit: 2,
      unsure: 1,
      first: null,
    });
  });
  test("nothing for one misra, or while a diagnosis is on its way", () => {
    const one = show([C03]);
    expect(sums(one.poem, one.views)).toBeNull();
    const { r, poem, views } = show([C03, C03, C03, `${C03} ${C03}`]);
    expect(sums(poem, [...views.slice(0, 3), lineView(r, 3, poem, cat, NONE)])).toBeNull();
  });
  // Every mix of line kinds, so no poem out of one metre looks right.
  for (const [k, start] of LINES.entries())
    test(`a mixed poem is never said to fit whole (from line kind ${k + 1})`, () => {
      let mixed = 0;
      const check = (texts: string[]): void => {
        const { r, poem, views } = show(texts);
        const checked = r.lines.filter((l) => l.level !== "notChecked");
        const families = checked.map((l) => new Set(l.matches.map((m) => m.family)));
        const shared = [...(families[0] ?? [])].some((f) => families.every((x) => x.has(f)));
        if (checked.length < 2 || shared) return;
        mixed++;
        const s = sums(poem, views);
        const said = s === null ? poem.metreId === null : s.fit < s.total;
        expect([texts, said]).toEqual([texts, true]);
      };
      const grow = (texts: string[]): void => {
        if (texts.length > 1) check(texts);
        if (texts.length < 4) for (const l of LINES) grow([...texts, l]);
      };
      grow([start]);
      expect(mixed).toBeGreaterThan(10);
    }, 60_000);
});

describe("FR-MTR-01: finding a bahr", () => {
  test("by weights in any notation, from the start of the pattern", () => {
    const want = [...cat.metres.values()]
      .filter((m) => m.pattern.replace(/[^=-]/g, "").startsWith("=-=="))
      .map((m) => m.id);
    expect(want.length).toBeGreaterThan(3);
    for (const q of ["2122", "۲۱۲۲", "=-==", "2 1 2 2"]) {
      const got = findMetres(cat, q);
      expect(want.filter((m) => !got.includes(m))).toEqual([]);
      expect(got.length).toBeLessThan(cat.metres.size);
    }
  });
  test("by name in either language, words in any order; nothing for nonsense", () => {
    expect(findMetres(cat, "mahzuf RAMAL")).toContain("ramal-musamman-mahzuf");
    expect(findMetres(cat, "رمل محذوف")).toContain("ramal-musamman-mahzuf");
    expect(findMetres(cat, "faailaatun")).toContain("ramal-musamman-mahzuf");
    expect(findMetres(cat, "zzz")).toEqual([]);
    expect(findMetres(cat, " ")).toHaveLength(cat.metres.size);
  });
});

describe("#142: colours, numbers and other bahrs", () => {
  const foot = (ur: string) => ({ ur, en: ur });
  test("a foot that comes again has the same colour, and four are enough for five", () => {
    expect(footColours(["ا", "ب", "ا", "ب"].map(foot))).toEqual([0, 1, 0, 1]);
    expect(footColours(["ا", "ا", "ب"].map(foot))).toEqual([0, 0, 1]);
    expect(footColours(["ا", "ب", "ج", "د", "ہ"].map(foot))).toEqual([0, 1, 2, 3, 0]);
    expect(footColours([])).toEqual([]);
  });

  test("blank lines have no number of their own", () => {
    expect(numbers(["الف", "ب", "", " ", "ج"])).toEqual([1, 2, 3, 3, 3]);
    expect(numbers([""])).toEqual([1]);
    // An empty sher being written: its two misras are the third and the fourth.
    expect(numbers(["الف", "ب", "", ""], 2)).toEqual([1, 2, 3, 4]);
  });

  test("the misra's own bahr is not offered beside it, by name", () => {
    const [view] = show([C02]).views;
    if (!view) throw new Error("no view");
    const nameOf = (x: string): string => cat.metres.get(x)?.nameUr ?? x;
    const own = view.metreId ?? "";
    const fits = [own, "a", "b"];
    expect(otherBahrs({ ...view, fits }, "fits", nameOf)).toEqual(["a", "b"]);
    // Broken in it, it is one of the bahrs to choose.
    expect(otherBahrs({ ...view, level: "broken", near: fits }, "near", nameOf)).toEqual(fits);
    expect(
      otherBahrs({ ...view, fits: ["a", "b", "c", "d", "e", "f", "g"] }, "fits", nameOf),
    ).toHaveLength(5);
    expect(view.level).toBe("fits");
  });
});
