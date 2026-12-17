// SPDX-License-Identifier: GPL-2.0-only
// The taqti view's logic (WP-WEB-03) on the built artefacts. The grid is
// checked against the catalogue's metre patterns and the words' own
// readings, not against the view's arithmetic.
import { beforeAll, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  createEngine,
  type Engine,
  type LineResult,
  type MetreEntry,
  type MetreMatchResult,
} from "@zihaf/engine";
import { lineLetters } from "../src/taqti/letters.ts";
import { loadArtefacts } from "../src/engine/loader.ts";
import {
  breaks,
  brokenGrid,
  distinctMatches,
  type Doc,
  clearDoc,
  editDoc,
  type Fixes,
  resultKey,
  fixedFor,
  grid,
  guessedWords,
  insertMark,
  freeGrid,
  lineInPoem,
  metreWeights,
  type Past,
  plainGrid,
  poemFirst,
  poemKey,
  poemScan,
  poemLines,
  remember,
  setFix,
  showWeight,
  showWeights,
  summarise,
  summaryOf,
  suspects,
  UNDO_PAUSE_MS,
  zerPhrases,
} from "../src/taqti/model.ts";
import { BASE, fakeSite, LINES } from "./engine-fakes.ts";

const ROOT = join(import.meta.dir, "..", "..", "..");
let engine: Engine;
let metres: Map<string, MetreEntry>;
beforeAll(async () => {
  const site = await fakeSite();
  engine = createEngine((await loadArtefacts(BASE, { fetch: site.fetch })).artefacts);
  metres = new Map(engine.metres().map((m) => [m.id, m]));
});

// Lines of Ghalib's from the CLI's tests and a few common shapes.
const VERSE = [
  ...LINES.slice(0, 2),
  "یہ نہ تھی ہماری قسمت کہ وصالِ یار ہوتا",
  "کوئی امید بر نہیں آتی",
  "دل ہی تو ہے نہ سنگ و خشت درد سے بھر نہ آئے کیوں",
];

/** The pattern as weights, with the variant's extra shorts (R-MTR-002, R-MTR-003). */
function expected(pattern: string, variant: string): string {
  let p = pattern;
  if (variant === "caesuraShort" || variant === "both") p = p.replace("+", "-+");
  if (variant === "finalShort" || variant === "both") p += "-";
  return p.replace(/[/+]/g, "");
}

describe("WP-WEB-03 R-MTR-060: the metre's reading of each syllable", () => {
  test("is the metre's pattern, and agrees with every fixed weight", () => {
    let checked = 0;
    for (const profile of ["improved", "parity"] as const)
      for (const line of VERSE)
        for (const m of engine.scanLine(line, { profile }).matches) {
          const metre = metres.get(m.metreId);
          if (!m.feet || !metre) continue;
          const read: (string | null)[] = metreWeights(m, metre);
          expect(read.join("")).toBe(expected(metre.pattern, m.variant));
          Array.from(m.weights ?? "").forEach((w, i) => {
            if (w !== "x") expect(read[i]).toBe(w);
          });
          checked++;
        }
    expect(checked).toBeGreaterThan(5);
  });

  test("leaves flexible weights open where there are no feet", () => {
    const m = engine.scanLine(VERSE[0] ?? "").matches[0];
    if (!m) throw new Error("no match");
    const read: (string | null)[] = metreWeights({ ...m, feet: null }, metres.get(m.metreId));
    Array.from(m.weights ?? "").forEach((w, i) => expect(read[i]).toBe(w === "x" ? null : w));
  });
});

describe("FR-TAQ-07 R-G2P-001: guessed words are marked", () => {
  test("by name on the line, and on their word in the grid", () => {
    const line = engine.scanLine("ژپِ ناداں تجھے ہوا کیا ہے");
    expect(guessedWords(line)).toEqual(["ژپِ"]);
    const m = line.matches[0];
    if (!m) throw new Error("no match");
    expect(grid(line, m, metres.get(m.metreId))?.words.map((w) => w.guessed)).toEqual([
      true,
      ...line.words.slice(1).map(() => false),
    ]);
    expect(guessedWords(engine.scanLine(VERSE[0] ?? ""))).toEqual([]);
  });
});

describe("WP-WEB-03 R-MTR-070: the grid", () => {
  test("puts each word over its own syllables, in order, covering the line", () => {
    for (const line of VERSE) {
      const r = engine.scanLine(line);
      for (const m of r.matches) {
        const g = grid(r, m, metres.get(m.metreId));
        if (!g) throw new Error(`no grid for ${line}`);
        expect(g.words.map((w) => w.surface)).toEqual(r.words.map((w) => w.surface));
        expect(g.words.flatMap((w) => w.cells.map((c) => c.at))).toEqual(
          Array.from(m.weights ?? "", (_, i) => i),
        );
        g.words.forEach((w) => {
          const reading = r.words[w.word]?.readings[w.reading];
          // A word no cross-word rule touched has as many cells as its reading has weights.
          if (reading && !w.rules.some((x) => x.startsWith("R-CRW-")))
            expect(w.cells.length).toBe(reading.weights.length);
        });
        // Every cell sits in the foot whose band covers it.
        for (const c of g.words.flatMap((w) => w.cells)) {
          const f = g.feet[c.foot];
          if (m.feet) expect(f && c.at >= f.first && c.at <= f.last).toBe(true);
        }
      }
    }
  });

  test("is null where the match keeps no path", () => {
    const r = engine.scanLine(VERSE[0] ?? "");
    const m = r.matches[0];
    if (!m) throw new Error("no match");
    expect(grid(r, { ...m, path: null, spans: null, weights: null }, undefined)).toBeNull();
  });
});

describe("WP-WEB-03 FR-TAQ-06: fixed readings in the view", () => {
  test("follow the line's text, not its place", () => {
    const text = VERSE[1] ?? "";
    const word = engine.scanLine(text).words.findIndex((w) => w.readings.length >= 2);
    expect(word).toBeGreaterThanOrEqual(0);
    const fixes = setFix(new Map(), text, word, 1);
    // The line moved down one place: its choice moves with it.
    const lines = poemLines(["", VERSE[0] ?? "", "", text]);
    expect(lines.map((l) => l.at)).toEqual([1, 3]);
    const fixed = fixedFor(lines, fixes);
    expect(fixed).toEqual([{ line: 1, word, reading: 1 }]);
    const r = engine.scanPoem(
      lines.map((l) => l.text),
      {},
      fixed,
    );
    expect(r.lines[1]?.diagnostics.map((d) => d.code)).not.toContain("inp.no_such_reading");
    for (const m of r.lines[1]?.matches ?? []) expect(m.path?.[word]).toBe(1);
    // An edit to the line drops it; clearing the choice removes the entry.
    expect(fixedFor(poemLines([`${text} اور`]), fixes)).toEqual([]);
    expect(setFix(fixes, text, word, null).size).toBe(0);
  });
});

describe("WP-WEB-03 R-RNK-060 FR-TAQ-06: a shown result belongs to the current pin and choices", () => {
  test("a line's key changes with the pin and its own choices, not another line's", () => {
    const a = "دل ہے";
    const b = "جاں ہے";
    const none: Fixes = new Map();
    const fixedA = setFix(none, a, 0, 1);
    const base = resultKey(a, null, none);
    expect(resultKey(a, "hazaj-musamman-salim", none)).not.toBe(base);
    expect(resultKey(a, null, fixedA)).not.toBe(base);
    expect(resultKey(a, null, setFix(fixedA, a, 0, 0))).not.toBe(resultKey(a, null, fixedA));
    expect(resultKey(a, null, setFix(none, b, 0, 1))).toBe(base);
    expect(resultKey(b, null, none)).not.toBe(base);
    // The order choices were made in does not matter.
    const ab = setFix(setFix(none, a, 0, 1), a, 2, 0);
    const ba = setFix(setFix(none, a, 2, 0), a, 0, 1);
    expect(resultKey(a, null, ab)).toBe(resultKey(a, null, ba));
  });
});

describe("WP-WEB-03: small parts", () => {
  test("each metre is named once, at its best match", () => {
    let repeated = 0;
    for (const line of VERSE) {
      const ms = engine.scanLine(line).matches;
      const name = (id: string): string => metres.get(id)?.nameEn ?? id;
      const d = distinctMatches(ms, name);
      expect(new Set(d.map((m) => name(m.metreId))).size).toBe(d.length);
      expect(new Set(d.map((m) => name(m.metreId)))).toEqual(
        new Set(ms.map((m) => name(m.metreId))),
      );
      // Each name keeps its first (best-ranked) match.
      for (const m of d)
        expect(m).toBe(ms.find((x) => name(x.metreId) === name(m.metreId)) as typeof m);
      if (d.length < ms.length) repeated++;
    }
    expect(repeated).toBeGreaterThan(0);
  });

  test("blank lines are not scanned", () => {
    expect(poemLines(["  ", "دل", "\t", "ہے"])).toEqual([
      { at: 1, text: "دل" },
      { at: 3, text: "ہے" },
    ]);
  });

  test("the notation switch shows = - or 2 1", () => {
    expect([
      showWeight("=", "marks"),
      showWeight("-", "digits"),
      showWeight(null, "marks"),
    ]).toEqual(["=", "1", "x"]);
    expect(showWeights("=-x", "digits")).toBe("2 1 x");
    expect(showWeights("=-x", "marks")).toBe("=-x");
  });

  describe("R-POEM-010: the poem's metre in the view (#173)", () => {
    const [C02 = "", C03 = "", PROSE = "", UNKNOWN = ""] = LINES;
    const say = (lines: string[], pin?: string) =>
      summarise(engine.scanPoem(lines, pin === undefined ? {} : { metre: pin }), pin !== undefined);
    const id = (line: string) => engine.scanLine(line).matches[0]?.metreId ?? "?";
    const nothing = {
      metreId: null,
      foot: null,
      close: false,
      none: false,
      apart: false,
      apartIn: [],
      allFit: false,
      breakAt: -1,
      withZers: null,
    };

    test("it is named, and the break is the first line off it, even one that fits another metre", () => {
      expect(say([C02, C02])).toEqual({ ...nothing, metreId: id(C02), allFit: true });
      expect(engine.scanLine(C03).level).toBe("fits");
      expect(say([C02, C03, C02, PROSE, C02])).toEqual({
        ...nothing,
        metreId: id(C02),
        breakAt: 1,
      });
    });

    test("every line fits only when each is in the poem's metre; a break can be the first line", () => {
      // All three fit a metre, the last not the poem's.
      expect(say([C02, C02, C03])).toEqual({ ...nothing, metreId: id(C02), breakAt: 2 });
      expect(say([PROSE, C02])).toEqual({ ...nothing, breakAt: 0 });
      const two = poemLines([C02, C02]);
      const pinned = engine.scanPoem([C02, C02], { metre: id(C02) });
      expect(summaryOf(poemScan(two, id(C02), new Map(), pinned), two, id(C02), new Map())).toEqual(
        { ...nothing, allFit: true },
      );
    });

    test("two lines that only share a third metre at a strain are still apart", () => {
      // Pritchett: hazaj ashtar, and ramal mashkul musakkan (ADR-033). Both can be read in hindi.
      const pair = ["کہتے ہو نہ دیں گے ہم دل اگر پڑا پایا", "میں اور بزمِ مے سے یوں تشنہ کام آؤں"];
      const [a, b] = pair.map((l) => new Set(engine.scanLine(l).matches.map((m) => m.family)));
      expect([...(a ?? [])].filter((f) => b?.has(f)).length).toBeGreaterThan(0);
      expect(say(pair)).toEqual({ ...nothing, apart: true, apartIn: pair.map(id) });
    });

    test("a line that was not checked is no break, but not every line fits", () => {
      expect(say([C02, UNKNOWN, C02])).toEqual({ ...nothing, metreId: id(C02) });
    });

    test("without a metre: two lines apart, many that share none, and the first that fits none", () => {
      // A sher in two metres, also with a third line that was not checked.
      expect(say([C02, C03])).toEqual({ ...nothing, apart: true, apartIn: [id(C02), id(C03)] });
      expect(say([C02, UNKNOWN, C03])).toEqual({
        ...nothing,
        apart: true,
        apartIn: [id(C02), id(C03)],
      });
      // One of the two fits nothing: the link to it says what is wrong.
      expect(say([C03, PROSE])).toEqual({ ...nothing, breakAt: 1 });
      expect(say([C02, PROSE])).toEqual({ ...nothing, breakAt: 1 });
      expect(say([C02, PROSE, UNKNOWN])).toEqual({ ...nothing, breakAt: 1 });
      expect(say([C02, C03, PROSE])).toEqual({ ...nothing, none: true, breakAt: 2 });
      expect(say([C02, UNKNOWN])).toBeNull();
    });

    test("R-RNK-060: a pin is not named twice, and its lines are judged by it", () => {
      expect(say([C02, C02], id(C02))).toEqual({ ...nothing, allFit: true });
      expect(say([C02, C03], id(C02))).toEqual({ ...nothing, breakAt: 1 });
    });

    test("a close choice says so, but not when pinned", () => {
      const poem = engine.scanPoem([C02, C02]);
      const close = {
        ...poem,
        dominant: poem.dominant && { ...poem.dominant, margin: "close" as const },
      };
      expect([summarise(close, false)?.close, summarise(close, true)?.close]).toEqual([
        true,
        false,
      ]);
    });

    test("a line is shown in the poem's family first; the rest keep their order", () => {
      const ms = engine.scanLine(C03).matches;
      const later = ms.find((m) => m.family !== ms[0]?.family)?.family ?? "?";
      const got = poemFirst(ms, later);
      expect(got[0]?.family).toBe(later);
      expect(got.filter((m) => m.family !== later)).toEqual(ms.filter((m) => m.family !== later));
      expect(got).toHaveLength(ms.length);
      expect(poemFirst(ms, null)).toEqual([...ms]);
      expect(poemFirst(ms, "none")).toEqual([...ms]);
    });

    test("the summary is of the poem on screen, and the marks of the lines off its metre", () => {
      const lines = poemLines([C02, "", C03, C02, PROSE, C02, C02]);
      const none: Fixes = new Map();
      const scan = poemScan(lines, null, none, engine.scanPoem(lines.map((l) => l.text)));
      const off = lines.filter((l) => lineInPoem(scan, l.at, l.text).off);
      expect(off.map((l) => l.text)).toEqual([C03, PROSE]);
      // A line moved since the scan is found by its text; one not scanned is not off.
      expect(lineInPoem(scan, 9, PROSE)).toEqual({ off: true, free: null, zer: null });
      expect(lineInPoem(scan, 2, "نیا")).toEqual({ off: false, free: null, zer: null });
      expect(lineInPoem(null, 2, C03)).toEqual({ off: false, free: null, zer: null });
      const s = summaryOf(scan, lines, null, none);
      expect(s).toEqual(summarise(scan.result, false));
      // Of the scanned lines, so the link skips the blank one.
      expect(lines[s?.breakAt ?? -1]?.at).toBe(2);
      // Edited, pinned, or with a reading chosen since: nothing until the new scan.
      expect(summaryOf(scan, lines.slice(1), null, none)).toBeNull();
      expect(summaryOf(scan, lines, id(C02), none)).toBeNull();
      expect(summaryOf(scan, lines, null, new Map([[C02, new Map([[0, 0]])]]))).toBeNull();
      expect(summaryOf(null, lines, null, none)).toBeNull();
      const one = poemLines([PROSE]);
      expect(
        summaryOf(poemScan(one, null, none, engine.scanPoem([PROSE])), one, null, none),
      ).toBeNull();
    });

    describe("R-ISL-050: izafat marks the poem may lack", () => {
      // M. H. Azad's "Hubb-e vatan" with no izafat marks: the first line lacks one.
      const AZAD = [
        "اے آفتاب حب وطن تو کدھر ہے آج",
        "تو ہے کدھر کہ کچھ نہیں آتا نظر ہے آج",
        "تجھ بن جہاں ہے آنکھوں میں اندھیر ہو رہا",
        "اور انتظام دل ہے زبر زیر ہو رہا",
      ];
      // Ghalib's first ghazal so: most of its lines no longer fit one metre.
      const GHALIB = readFileSync(join(import.meta.dir, "../../../data/corpus/ghalib.tsv"), "utf8")
        .split("\n")
        .filter((l) => l.startsWith("ghalib:29:1\t"))
        .map((l) =>
          (l.split("\t")[2] ?? "")
            .replaceAll(/[\u0650\u0654]/gu, "")
            .replaceAll("ۂ", "ہ")
            .replaceAll("ئ ", "ی "),
        );

      test("a line off the metre says which words, with the word each joins", () => {
        const lines = poemLines(AZAD);
        const scan = poemScan(lines, null, new Map(), engine.scanPoem(AZAD));
        const { off, zer } = lineInPoem(scan, 0, AZAD[0] ?? "");
        expect([off, zer?.text]).toEqual([true, "اے آفتاب حبِ وطن تو کدھر ہے آج"]);
        if (!zer) throw new Error("no hint");
        expect(zerPhrases(scan.result.lines[0] as LineResult, zer)).toEqual(["حبِ وطن"]);
        expect(lineInPoem(scan, 1, AZAD[1] ?? "").zer).toBeNull();
        // Moved since the scan, or after a blank line, it keeps its own hint.
        expect(lineInPoem(scan, 7, AZAD[0] ?? "").zer).toEqual(zer);
        const below = poemLines(["", AZAD[1] ?? "", "", ...AZAD]);
        const late = poemScan(below, null, new Map(), engine.scanPoem(below.map((l) => l.text)));
        expect(lineInPoem(late, 3, AZAD[0] ?? "").zer).toEqual(zer);
        expect(lineInPoem(late, 1, AZAD[1] ?? "").zer).toBeNull();
        // The metre is named already, so the summary says nothing more.
        expect(summarise(scan.result, false)?.withZers).toBeNull();
        // Once the mark is in, the line is in the metre and the hint is gone.
        const fixed = engine.scanPoem([zer.text, ...AZAD.slice(1)]);
        expect([fixed.outliers, fixed.missingZer]).toEqual([[], null]);
      });

      test("words that follow one another are one phrase", () => {
        const line = engine.scanLine("شوق دل عاشق اور راہ وفا");
        const words = [
          { word: 0, spelling: "شوقِ" },
          { word: 1, spelling: "دلِ" },
          { word: 4, spelling: "راہِ" },
        ];
        expect(zerPhrases(line, { words, text: "" })).toEqual(["شوقِ دلِ عاشق", "راہِ وفا"]);
      });

      test("a poem with no metre as typed: the summary names the one it could have", () => {
        expect(GHALIB.length).toBeGreaterThan(6);
        const r = engine.scanPoem(GHALIB);
        expect(r.dominant).toBeNull();
        const s = summarise(r, false);
        expect(s?.metreId).toBeNull();
        expect(s?.withZers?.metreId).toBe("ramal-musamman-mahzuf");
        const inIt = (texts: string[]) =>
          texts.filter((l) =>
            engine.scanLine(l).matches.some((m) => m.family === r.missingZer?.family),
          ).length;
        const typed = GHALIB.map((l, i) => r.missingZer?.lines[i]?.text ?? l);
        const of = r.lines.filter((l) => l.level !== "notChecked").length;
        expect(s?.withZers).toMatchObject({ lines: inIt(typed), of });
        expect(inIt(typed)).toBeGreaterThan(inIt(GHALIB));
      });
    });

    describe("R-POEM-030: free verse in the view", () => {
      // Lines of Amir Minai's and Ghalib's in mutaqarib, cut and joined at
      // their feet: two to six of fauulun. The last two break a foot.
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
        const s = say(FREE);
        expect(s).toEqual({
          ...nothing,
          foot: { nameUr: "فعولن", nameEn: "fauulun" },
          allFit: true,
        });
        // By the catalogue's metres alone some would be faults.
        expect(FREE.filter((l) => engine.scanLine(l).level === "noFit").length).toBeGreaterThan(0);
      });

      test("guessed words: an unlikely one is not sure, and a line not checked is no evidence", () => {
        // No such words; the model guesses them, and the second as nothing that fits.
        const long = (w: string) => `نہ گل ہیں نہ ${w} نو بوٹے نہ پتے زمیں کھا وہاں ان کو گزرے`;
        const unlikely = engine.scanPoem([...FREE.slice(0, 6), long("زڑڑے")]);
        expect(unlikely.free?.lines.map((l) => l?.level)).toEqual([
          ...Array(6).fill("fits"),
          "notSure",
        ]);
        expect(summarise(unlikely, false)?.allFit).toBe(false);

        // Seven lines of six syllables or more fit, and three of prose do not: four to spare.
        const prose = [PROSE, "ہم نے آج دفتر میں بہت کام کیا", "میں نے کتاب پڑھی اور سو گیا"];
        const r = engine.scanPoem([...FREE, ...prose, long("زسڑ")]);
        expect(r.lines[11]?.level).toBe("notChecked");
        // The last line is neither for nor against, and no outlier.
        expect([r.free?.footId, r.free?.lines[11], r.outliers]).toEqual([
          "fauulun",
          null,
          [8, 9, 10],
        ]);
        expect(engine.scanPoem([...FREE, ...prose, `${PROSE} تھی`]).free).toBeNull();
      });

      test("a line off the foot is the break, and its mark goes by place", () => {
        expect(say([...FREE, C02])).toMatchObject({ metreId: null, allFit: false, breakAt: 8 });
        // The last line again: here no foot before it is left to finish.
        const lines = poemLines([...FREE, "ہیں تماشا"]);
        const texts = lines.map((l) => l.text);
        const scan = poemScan(lines, null, new Map(), engine.scanPoem(texts));
        const at = (i: number) => lineInPoem(scan, i, texts[i] ?? "");
        expect([at(7).off, at(7).free?.startsInFoot]).toEqual([false, true]);
        expect([at(8).off, at(8).free]).toEqual([true, null]);
      });

      test("the grid lays the feet over the words and marks a broken one", () => {
        const r = engine.scanPoem(FREE);
        r.lines.forEach((l, i) => {
          const f = r.free?.lines[i];
          const g = f && freeGrid(l, f);
          if (!g) throw new Error(`no grid for line ${i}`);
          const cells = g.words.flatMap((w) => w.cells);
          const read = g.feet.map((x) =>
            cells
              .slice(x.first, x.last + 1)
              .map((c) => c.weight)
              .join(""),
          );
          const want = read.map(() => "-==");
          if (i === 6) want[want.length - 1] = "-=";
          if (i === 7) want[0] = "=";
          expect(read).toEqual(want);
          expect(g.feet.map((x) => x.broken)).toEqual(read.map((x) => x !== "-=="));
        });
      });
    });

    // Every mix of line kinds, so no poem out of one metre looks right.
    test("ticks alone are never all a mixed poem gets", () => {
      const kinds = [C02, C03, PROSE, UNKNOWN];
      let mixed = 0;
      const check = (texts: string[]): void => {
        const r = engine.scanPoem(texts);
        const s = summarise(r, false);
        const checked = r.lines.filter((l) => l.level !== "notChecked");
        if (checked.length < 2) return;
        // With two lines or more checked there is always something to say.
        expect([texts, s]).not.toEqual([texts, null]);
        const families = checked.map((l) => new Set(l.matches.map((m) => m.family)));
        const shared = [...(families[0] ?? [])].some((f) => families.every((x) => x.has(f)));
        if (shared) return;
        mixed++;
        expect(s?.allFit).toBe(false);
        expect(s !== null && (s.apart || s.none || s.breakAt >= 0)).toBe(true);
        if (checked.some((l) => l.level === "noFit")) expect(s?.breakAt).toBeGreaterThanOrEqual(0);
      };
      const grow = (texts: string[]): void => {
        if (texts.length > 1) check(texts);
        if (texts.length < 5) for (const k of kinds) grow([...texts, k]);
      };
      grow([]);
      expect(mixed).toBeGreaterThan(50);
    }, 60_000);

    test("a poem's key changes with its lines, their order, the pin and a choice", () => {
      const at = (texts: string[]) => texts.map((text, i) => ({ at: i, text }));
      const keys = [
        poemKey(at(["a", "b"]), null, new Map()),
        poemKey(at(["b", "a"]), null, new Map()),
        poemKey(at(["a"]), null, new Map()),
        poemKey(at(["a", "b"]), "m", new Map()),
        poemKey(at(["a", "b"]), null, new Map([["a", new Map([[0, 1]])]])),
      ];
      expect(new Set(keys).size).toBe(keys.length);
      // A blank line between them changes nothing that is scanned.
      expect(poemKey(poemLines(["a", "", "b"]), null, new Map())).toBe(keys[0] ?? "?");
    });
  });

  test("a mark goes in at the caret, replacing a selection", () => {
    expect(insertMark("دل ناداں", 2, 2, "ِ")).toEqual({ text: "دلِ ناداں", caret: 3 });
    expect(insertMark("abc", 1, 2, "x")).toEqual({ text: "axc", caret: 2 });
  });
});

describe("R-WGT-090 R-MTR-070: the letters in the grid (#140)", () => {
  /** Each word's cells in the first match, `+` after a cell where words join, `?` for no letters. */
  const cells = (line: string): string[] => {
    const r = engine.scanLine(line);
    const m = r.matches[0];
    if (!m) throw new Error(`no match: ${line}`);
    return (grid(r, m, metres.get(m.metreId))?.words ?? []).map((w) =>
      w.cells.map((c) => `${c.letters ?? "?"}${c.joined ? "+" : ""}`).join(" "),
    );
  };

  test("a word that keeps its reading shows its syllables", () => {
    const got = cells("کوئی امید بر نہیں آتی");
    // اُمّید here, `==-`: khafif opens `=-==`.
    expect(got[1]).toBe("اُم مِی د");
    // بَر, بِر and بُر weigh the same, so no vowel is claimed.
    expect(got[2]).toBe("بر");
    // An exception, without a split in the lexicon (R-WGT-091).
    expect(got[4]).toBe("آ تی");
  });

  test("R-CRW-010 R-CRW-011: izafat moves the last letter to the added vowel", () => {
    expect(cells("نقش فریادی ہے کس کی شوخئ تحریر کا")[5]).toBe("شو خ+ ئ+");
    expect(cells("یہ نہ تھی ہماری قسمت کہ وصالِ یار ہوتا")[6]).toBe("وِ صا لِ+");
    expect(cells("ہلاکِ بے خبری نغمۂ وجود و عدم")[3]).toBe("نَغ مَ+ ۂ+");
  });

  test("R-CRW-020 R-CRW-030: و and alif-wasl, in real lines", () => {
    expect(cells("ہلاکِ بے خبری نغمۂ وجود و عدم").slice(4)).toEqual(["وُ جُو دو+", "", "عَ دَم"]);
    expect(cells("ہے اب اس معمورے میں قحطِ غمِ الفت اسدؔ").slice(1, 3)).toEqual(["اَ+", "بس+"]);
    expect(cells("ظلم کر ظلم! اگر لطف دریغ آتا ہو").slice(5, 7)).toEqual(["دَ ری", "غا+ تا"]);
  });

  test("R-WGT-091: letters shared out by rule say so, and only those", () => {
    const marks = (line: string) => {
      const r = engine.scanLine(line);
      const m = r.matches[0];
      if (!m) throw new Error(`no match: ${line}`);
      return (grid(r, m, metres.get(m.metreId))?.words ?? []).map((w) =>
        w.cells.map((c) => `${c.letters ?? "?"}${c.byRule ? "*" : ""}`).join(" "),
      );
    };
    const got = marks("کوئی امید بر نہیں آتی");
    expect(got[0]).toBe("کو* ئی*");
    expect(got[1]).toBe("اُم مِی د");
    // One syllable is the word itself, with nothing to share out.
    expect(got[2]).toBe("بر");
    // No letters, nothing to mark: ہوئے has a silent و.
    expect(marks("ہزاروں خواہشیں ایسی کہ ہر خواہش پہ دم نکلے").join(" ")).not.toContain("?*");
  });

  test("R-WGT-091: few cells of Ghalib's lines are left without letters", () => {
    const lines = readFileSync(join(ROOT, "data", "corpus", "ghalib.tsv"), "utf8")
      .trim()
      .split("\n")
      .slice(1)
      .map((l) => l.split("\t")[2] ?? "");
    let cells = 0;
    let empty = 0;
    let byRule = 0;
    let without = 0;
    for (const text of lines) {
      const line = engine.scanLine(text);
      const m = line.matches[0];
      if (!m) continue;
      for (const c of lineLetters(line, m).flat()) {
        cells++;
        if (c.letters === null) empty++;
        if (c.byRule) byRule++;
        expect(c.byRule && c.letters === null).toBe(false);
      }
      const words = line.words.map((w) => ({
        ...w,
        readings: w.readings.map((r) => ({ ...r, ruleSyllables: null })),
      }));
      without += lineLetters({ ...line, words }, m)
        .flat()
        .filter((c) => c.letters === null).length;
    }
    expect(cells).toBeGreaterThan(30_000);
    // 2.4%; without the rule 16.7%.
    expect(Math.round((1000 * without) / cells)).toBe(167);
    expect(empty / cells).toBeLessThan(0.03);
    expect(byRule / cells).toBeGreaterThan(0.14);
  }, 60_000);

  interface W {
    surface: string;
    weights: string;
    syllables: string[] | null;
    got: string;
    rules?: string[];
    own?: string[];
  }
  /** A made-up result, so each shape the rules give is checked by itself. */
  const by = (...ws: W[]): string[] => {
    let at = 0;
    const line = {
      words: ws.map((w) => ({
        surface: w.surface,
        readings: [{ weights: w.weights, syllables: w.syllables, rules: w.own ?? [] }],
      })),
    } as unknown as LineResult;
    const match = {
      path: ws.map(() => 0),
      weights: ws.map((w) => w.got).join(""),
      spans: ws.map((w) => {
        const start = at;
        at += w.got.length;
        return { start, end: at, rules: w.rules ?? [] };
      }),
    } as unknown as MetreMatchResult;
    return lineLetters(line, match).map((cs) =>
      cs.map((c) => `${c.letters ?? "?"}${c.joined ? "+" : ""}`).join(" "),
    );
  };
  const word = (
    surface: string,
    weights: string,
    parts: string | null,
    got: string,
    ...r: string[]
  ) => ({
    surface,
    weights,
    syllables: parts === null ? null : parts.split(" "),
    got,
    rules: r,
  });

  test("each shape of izafat, by hand", () => {
    expect(by(word("نگاہِ", "-=-", "نِ گا ہ", "-=x", "R-CRW-010"))).toEqual(["نِ گا ہِ+"]);
    expect(by(word("دلِ", "=", "دِل", "xx", "R-CRW-010"))).toEqual(["دِ+ لِ+"]);
    // No split, but one syllable: the word's own letters.
    expect(by(word("غمِ", "=", null, "xx", "R-CRW-010"))).toEqual(["غ+ مِ+"]);
    // The aspirate moves whole.
    expect(by(word("دکھِ", "=", "دُکھ", "xx", "R-CRW-010"))).toEqual(["دُ+ کھِ+"]);
    // After a kept ی, and after ا, the vowel has its own cell.
    expect(by(word("شوخیِ", "=x", "شو خی", "=xx", "R-CRW-011"))).toEqual(["شو خی+ یِ+"]);
    expect(by(word("دنیاِ", "==", "دُن یا", "==x", "R-CRW-011"))).toEqual(["دُن یا+ ئِ+"]);
    // Unknown syllables stay unknown; the last letter is still the word's.
    expect(by(word("ہنوزِ", "-=-", null, "-=x", "R-CRW-010"))).toEqual(["? ? زِ+"]);
  });

  test("each shape of و, alif-wasl and the article, by hand", () => {
    const o = word("و", "=", null, "");
    expect(by(word("سنگ", "=-", "سَن گ", "=x", "R-CRW-020"), o)[0]).toBe("سَن گو+");
    expect(by(word("دل", "=", "دِل", "xx", "R-CRW-020"), o)[0]).toBe("دِ+ لو+");
    expect(by(word("مے", "=", "مَے", "xx", "R-CRW-020"), o)[0]).toBe("مَ+ یو+");
    const ab = word("اب", "=", "اَب", "=");
    expect(by(word("دل", "=", "دِل", "-", "R-CRW-030"), ab)).toEqual(["دِ+", "لَب+"]);
    expect(by(word("یار", "=-", "یا ر", "=", "R-CRW-030"), word("آپ", "=-", "آ پ", "=-"))).toEqual([
      "یا",
      "را+ پ",
    ]);
    expect(
      by(
        word("دارُ", "=-", "دا ر", "==", "R-CRW-040"),
        word("السلام", "=-=-", "اَس سَ لا م", "-=-", "R-CRW-040"),
      ),
    ).toEqual(["دا رُس+", "سَ+ لا م"]);
  });

  test("R-WGT-091: at a join, only letters that are shown are marked", () => {
    const marks = (last: string[] | null): boolean[][] => {
      const of = (surface: string, weights: string, ruleSyllables: string[] | null) => ({
        surface,
        readings: [{ weights, syllables: null, ruleSyllables, rules: [] }],
      });
      const line = { words: [of("یار", "=-", ["یا", "ر"]), of("میرا", "=x", last)] };
      const spans = [
        { start: 0, end: 1, rules: ["R-CRW-030"] },
        { start: 1, end: 3, rules: [] },
      ];
      const match = { path: [0, 0], weights: "==x", spans };
      return lineLetters(line as unknown as LineResult, match as unknown as MetreMatchResult).map(
        (cs) => cs.map((c) => c.byRule),
      );
    };
    // میرا does not open with an alif, so its first cell has no letters.
    expect(marks(["می", "را"])).toEqual([[true], [false, true]]);
    expect(marks(null)).toEqual([[true], [false, false]]);
    // No split at all: the last letter comes from the word, not from the rule.
    const line = {
      words: [
        {
          surface: "ہنوزِ",
          readings: [{ weights: "-=-", syllables: null, ruleSyllables: null, rules: [] }],
        },
      ],
    };
    const match = {
      path: [0],
      weights: "-=x",
      spans: [{ start: 0, end: 3, rules: ["R-CRW-010"] }],
    };
    expect(
      lineLetters(line as unknown as LineResult, match as unknown as MetreMatchResult)
        .flat()
        .map((c) => [c.letters, c.byRule]),
    ).toEqual([
      [null, false],
      [null, false],
      ["زِ", false],
    ]);
  });

  test("shows no letters where the rules do not account for the weights", () => {
    expect(by(word("دل", "=", "دِل", "=-=", "R-CRW-010"))).toEqual(["?+ ?+ ?+"]);
    // Parity readings are taken after the rules.
    expect(by({ ...word("دلِ", "xx", null, "xx", "R-CRW-010"), own: ["R-CRW-010"] })).toEqual([
      "?+ ?+",
    ]);
    expect(by(word("کتابیے", "-==", null, "-=="))).toEqual(["? ? ?"]);
  });
});

describe("FR-ISL-02: the grid of a line that breaks its metre", () => {
  const GOOD = "دلِ ناداں تجھے ہوا کیا ہے";
  const khafif = () => engine.scanLine(GOOD).matches[0]?.metreId ?? "";
  const broken = (line: string) => {
    const r = engine.islah([line], 0, { metre: khafif() });
    const c = r.candidates[0];
    const result = engine.scanLine(line, { metre: khafif() });
    const g = c && brokenGrid(result, c);
    if (!c || !g) throw new Error(`no grid: ${line}`);
    return { c, result, g, cells: g.words.flatMap((w) => w.cells) };
  };
  // One word too many, one too few, and one of another weight.
  const LINES_OFF = [
    "آخر اس بہت درد کی دوا کیا ہے",
    "آخر درد کی دوا کیا ہے",
    "دلِ ناداں مجھ کو ہوا کیا ہے",
    "دلِ ناداں تجھے ہوا ہے",
  ];

  test("each column is one step of the alignment, in the line's order", () => {
    const seen = new Set<string>();
    for (const line of LINES_OFF) {
      const { c, g, cells } = broken(line);
      expect(cells.map((x) => x.at)).toEqual([...c.alignment.keys()]);
      expect(cells.map((x) => x.edit ?? "match")).toEqual([...c.alignment]);
      for (const x of cells) seen.add(x.edit ?? "match");
      // Every break is in the word the diagnosis names.
      const named = g.words.flatMap((w) =>
        w.cells.filter((x) => x.edit !== null).map(() => w.word),
      );
      expect(named).toEqual(c.deviations.map((d) => d.word));
    }
    expect([...seen].sort()).toEqual(["del", "ins", "match", "sub"]);
  });

  test("what the cells need, but for the extra ones, is the metre", () => {
    // Khafif makhbun mahzuf maqtu and its permitted forms, written out.
    const forms = ["=", "-"].flatMap((a) =>
      ["==", "--=", "==-", "--=-"].map((end) => `${a}-==-=-=${end}`),
    );
    for (const line of LINES_OFF) {
      const { cells } = broken(line);
      const need = cells.filter((x) => x.edit !== "del").map((x) => x.needs ?? x.weight);
      expect(forms).toContain(need.join(""));
      for (const x of cells) expect(x.needs === null).toBe(x.edit === null || x.edit === "del");
      for (const x of cells.filter((y) => y.edit === "ins")) expect(x.weight).toBeNull();
    }
  });

  test("the feet cover every column but an extra syllable between two", () => {
    for (const line of LINES_OFF) {
      const { g, cells } = broken(line);
      expect(g.feet).toHaveLength(3);
      for (const x of cells.filter((y) => y.edit !== "del"))
        expect(g.feet.filter((f) => f.first <= x.at && x.at <= f.last)).toHaveLength(1);
      expect(g.feet.map((f) => f.first)).toEqual(g.feet.map((f) => f.first).sort((a, b) => a - b));
    }
  });

  test("the breaks and the suspects name the line's own words", () => {
    const { c, result } = broken(LINES_OFF[0] ?? "");
    // Both syllables of one word are too many: one break, twice.
    expect(c.deviations).toHaveLength(2);
    expect(breaks(result, c)).toEqual([
      {
        word: result.words[c.deviations[0]?.word ?? -1]?.surface ?? "?",
        edit: "del",
        needs: null,
        times: 2,
      },
    ]);
    for (const b of breaks(result, c)) expect(LINES_OFF[0]).toContain(b.word);
    const s = suspects(result, c);
    expect(new Set(s).size).toBe(s.length);
    expect(s[0]).toBe([...new Set(breaks(result, c).map((b) => b.word))].join(" + "));
  });

  test("a candidate that does not place the line gives no grid", () => {
    const { c, result } = broken(LINES_OFF[0] ?? "");
    expect(brokenGrid(result, { ...c, spans: [] })).toBeNull();
  });
});

describe("FR-TAQ-06: the words alone, when there is nothing to hold them to", () => {
  test("each word in its first reading, or the one chosen, with no feet", () => {
    const r = engine.scanLine("نہ تھا کچھ تو خدا تھا");
    const at = r.words.findIndex((w) => w.readings.length > 1);
    const weights = (g: ReturnType<typeof plainGrid>) =>
      g?.words.map((w) => w.cells.map((c) => c.weight ?? "x").join(""));
    const first = r.words.map((w) => w.readings[0]?.weights ?? "");
    expect(at).toBeGreaterThanOrEqual(0);
    expect(weights(plainGrid(r, undefined))).toEqual(first);
    expect(plainGrid(r, undefined)?.feet).toEqual([]);
    expect(weights(plainGrid(r, new Map([[at, 1]])))).toEqual(
      first.map((w, i) => (i === at ? (r.words[i]?.readings[1]?.weights ?? "") : w)),
    );
  });
  test("a line without a word that has a weight has none", () => {
    expect(plainGrid(engine.scanLine("۔۔"), undefined)).toBeNull();
  });
});

describe("a line keeps its place as the verse is edited", () => {
  const doc: Doc = { lines: ["a", "b", "c"], ids: [4, 7, 5] };
  const ids = (lines: string[]) => editDoc(doc, lines).ids;
  test("typing in a line, or in the only one, keeps its ID", () => {
    expect(ids(["a", "bx", "c"])).toEqual([4, 7, 5]);
    expect(editDoc({ lines: [""], ids: [0] }, ["x"]).ids).toEqual([0]);
  });
  test("Enter and paste add new IDs, and the lines below keep theirs", () => {
    expect(ids(["a", "b", "", "c"])).toEqual([4, 7, 8, 5]);
    expect(ids(["a", "b1", "b2", "c"])).toEqual([4, 7, 8, 5]);
    expect(ids(["", "a", "b", "c"])).toEqual([8, 4, 7, 5]);
    expect(ids(["a", "b", "c", "d", "e"])).toEqual([4, 7, 5, 8, 9]);
  });
  test("joining two lines drops one ID and no other", () => {
    expect(ids(["ab", "c"])).toEqual([4, 5]);
    expect(ids(["a", "bc"])).toEqual([4, 7]);
  });
  test("equal lines do not share an ID, and an empty verse is one line", () => {
    const same = editDoc({ lines: ["a", "a"], ids: [1, 2] }, ["a", "a", "a"]);
    expect(new Set(same.ids).size).toBe(3);
    expect(editDoc(doc, [])).toEqual({ lines: [""], ids: [4] });
  });
});

describe("undo goes back one step of the writer's", () => {
  const of = (...lines: string[]): Doc => ({ lines, ids: lines.map((_, i) => i) });
  const undo = (past: readonly Past[]) => past.map((p) => p.doc.lines.join("/"));
  test("typing without a pause is one step; after a pause, another", () => {
    let past = remember([], of("", "z"), of("a", "z"), 0);
    past = remember(past, of("a", "z"), of("ab", "z"), 100);
    past = remember(past, of("ab", "z"), of("abc", "z"), 100 + UNDO_PAUSE_MS - 1);
    expect(undo(past)).toEqual(["/z"]);
    past = remember(past, of("abc", "z"), of("abcd", "z"), 100 + 2 * UNDO_PAUSE_MS);
    expect(undo(past)).toEqual(["/z", "abc/z"]);
  });
  test("another line, a new line and a clear are steps of their own", () => {
    let past = remember([], of("a", "b"), of("ax", "b"), 0);
    past = remember(past, of("ax", "b"), of("ax", "by"), 1);
    past = remember(past, of("ax", "by"), of("ax", "by", ""), 2);
    past = remember(past, of("ax", "by", ""), of(""), 3);
    expect(undo(past)).toEqual(["a/b", "ax/b", "ax/by", "ax/by/"]);
  });
  test("no change is no step, and the history is bounded", () => {
    expect(remember([], of("a"), of("a"), 0)).toEqual([]);
    let past: Past[] = [];
    for (let i = 0; i < 500; i++) past = remember(past, of(`${i}`), of(`${i + 1}`), i * 10_000);
    expect(past.length).toBeLessThanOrEqual(200);
    expect(past.at(-1)?.doc.lines).toEqual(["499"]);
  });
});

test("a cleared verse is one empty line on a new row, so what was open stays with the old one", () => {
  expect(clearDoc({ lines: ["a", "b"], ids: [4, 1] })).toEqual({ lines: [""], ids: [5] });
  expect(clearDoc({ lines: ["a"], ids: [0] })).toEqual({ lines: [""], ids: [1] });
});
