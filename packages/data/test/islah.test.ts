// SPDX-License-Identifier: GPL-2.0-only
// Islah (WP-ENG-08) on the real lexicon and catalogue, checked against the
// scan and against lines broken on purpose, whose fault is known.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEngine, type Engine, OPERATIONS } from "@zihaf/engine";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { readTable } from "../src/corpus/model.ts";
import { acceptedForms, fitsForm, type Word } from "../src/generated/index.ts";
import {
  type BrokenLine,
  breakVerse,
  isBroken,
  namedWords,
  scoreInPoem,
  scoreIslah,
  wordBound,
} from "../src/generated/islah.ts";
import { generate, vocabulary } from "../src/generated/run.ts";
import { encodeLexicon, keyReadings } from "../src/lexicon/index.ts";
import { ROOT, rows } from "./dictionaries.ts";

const metres = readMetres(readFileSync(join(ROOT, "data", "catalogue", "metres.tsv"), "utf8"));
const engine: Engine = createEngine({
  lexicon: encodeLexicon(keyReadings(rows)).bytes,
  catalogue: JSON.parse(
    JSON.stringify(
      catalogueArtefact(
        metres,
        readFeet(readFileSync(join(ROOT, "data", "catalogue", "feet.tsv"), "utf8")),
      ),
    ),
  ) as unknown,
});
const verse = readTable(
  "ghalib",
  readFileSync(join(ROOT, "data", "corpus", "ghalib.tsv"), "utf8"),
  "ghalib.tsv",
)
  .map((r) => r.text)
  .slice(0, 150);
const vocab = vocabulary(
  engine,
  verse.flatMap((l) => l.split(" ")),
  "improved",
);
const regular = metres.filter((m) => m.group === "regular").slice(0, 25);
const made = generate(engine, vocab, regular, "improved", 2, "islah-test");
const generated = made.corrupted;
const tiledIn = (metre: string): string | undefined =>
  made.tiled.find((t) => t.metre === metre && t.form === "base")?.text;

describe("R-ISL-010: the nearest metres", () => {
  test("with no edits they are the scan's matches, at the scan's costs", () => {
    let fits = 0;
    for (const line of verse) {
      const r = engine.islah([line], 0, { islahBudget: 0 });
      const want = r.line.matches.slice(0, 10).map((m) => [m.metreId, m.cost, 0]);
      if (r.line.level === "notChecked") expect(r.candidates).toEqual([]);
      else expect(r.candidates.map((c) => [c.metreId, c.cost, c.edits])).toEqual(want);
      if (want.length > 0) fits++;
    }
    expect(fits).toBeGreaterThan(50);
  });

  // The cascade stops early; pinning each family in turn (R-RNK-060) does not.
  test("the list is the cheapest of all metres, each family diagnosed alone", () => {
    // Equal costs go in the matcher's search order (R-MTR-050), not the catalogue's.
    const ids = engine.traceImproved("دل")?.catalogue.metres.map((m) => m.id) ?? [];
    expect(ids.length).toBe(engine.metres().length);
    const family = new Map(metres.map((m) => [m.id, m.family]));
    const leads = ids.filter(
      (id, i) => ids.findIndex((x) => family.get(x) === family.get(id)) === i,
    );
    let tied = 0;
    for (const l of generated.slice(0, 6)) {
      const all = leads
        .flatMap((id) => engine.islah([l.text], 0, { metre: id }).candidates)
        .map((c) => ({ id: c.metreId, cost: c.cost, i: ids.indexOf(c.metreId) }))
        .sort((a, b) => a.cost - b.cost || a.i - b.i);
      if (all[9] !== undefined && all[9].cost === all[10]?.cost) tied++;
      const got = engine.islah([l.text], 0).candidates;
      expect(got.map((c) => c.metreId)).toEqual(all.slice(0, 10).map((c) => c.id));
      for (const c of got)
        expect(engine.islah([l.text], 0, { metre: c.metreId }).candidates).toContainEqual(c);
    }
    // A tie for the last place is where stopping early could go wrong.
    expect(tied).toBeGreaterThan(0);
  });

  test("FR-ISL-03: every deviation names a word, a syllable and the rules behind it", () => {
    let seen = 0;
    for (const l of generated) {
      const r = engine.islah([l.text], 0, { metre: l.metre });
      for (const d of r.candidates[0]?.deviations ?? []) {
        seen++;
        expect(r.line.words[d.word]).toBeDefined();
        expect(d.rules[0]).toBe("R-ISL-010");
        expect(d.expected === null).toBe(d.operation === "del");
        expect(d.message.en).not.toBe("");
      }
    }
    expect(seen).toBeGreaterThan(generated.length - 1);
  });

  test("words that are not scanned keep their place in the count", () => {
    const l = generated.find((x) => x.op === "replace");
    if (!l) throw new Error("no replaced word");
    const plain = engine.islah([l.text], 0, { metre: l.metre }).candidates[0];
    const numbered = engine.islah([`12 ${l.text}`], 0, { metre: l.metre });
    // Digits are shown as a word and not scanned (R-TOK-030), so each index is one on.
    expect(numbered.line.words[0]?.surface).toBe("12");
    expect(numbered.candidates[0]?.deviations.map((d) => d.word - 1)).toEqual(
      plain?.deviations.map((d) => d.word) ?? [],
    );
  });

  test("a line with a word that has no reading is not diagnosed", () => {
    const r = engine.islah(["دل ٹٹڑڑٹٹ ہے"], 0);
    expect([r.line.level, r.candidates]).toEqual(["notChecked", []]);
  });
});

describe("R-ISL-020: the metre a line is held to", () => {
  const l = generated[0];
  if (!l) throw new Error("nothing generated");
  test("with a pin only its forms are candidates and nothing is hedged; without one it is", () => {
    const pinned = OPERATIONS.islah.run(engine, { lines: [l.text], metre: l.metre });
    expect([pinned.poemMetre, pinned.hedged]).toEqual([l.metre, false]);
    const familyOf = (id: string) => metres.find((m) => m.id === id)?.family;
    expect(pinned.candidates.map((c) => c.metreId)).toContain(l.metre);
    for (const c of pinned.candidates) expect(familyOf(c.metreId)).toBe(familyOf(l.metre));
    const free = OPERATIONS.islah.run(engine, { lines: [l.text] });
    expect([free.poemMetre, free.hedged]).toEqual([null, true]);
    expect(free.candidates.length).toBeGreaterThan(1);
  });
  test("R-ISL-001: the parity profile names the pin, and says it has no diagnosis", () => {
    const r = engine.islah([l.text], 0, { metre: l.metre, profile: "parity" });
    expect([r.poemMetre, r.hedged, r.candidates]).toEqual([l.metre, false, []]);
    expect(r.line.diagnostics.map((d) => d.code)).toContain("api.islah_not_built");
  });
  test("a metre the catalogue does not have is an input error", () => {
    expect(() => OPERATIONS.islah.run(engine, { lines: [l.text], metre: "none" })).toThrow(
      RangeError,
    );
  });
});

describe("FR-ISL-02: the line as a fix reads it", () => {
  test("path, weights, spans, alignment and the metre's weights agree, and the metre has that form", () => {
    const seen = new Set<string>();
    for (const l of generated) {
      const r = engine.islah([l.text], 0, { metre: l.metre });
      const c = r.candidates[0];
      const m = metres.find((x) => x.id === c?.metreId);
      if (!c || !m) throw new Error(`no fix: ${l.id}`);
      expect(c.path.length).toBe(r.line.words.length);
      expect(c.spans.length).toBe(r.line.words.length);
      expect(c.spans.at(-1)?.end).toBe(c.weights.length);
      let [at, need, edit] = [0, 0, 0];
      for (const op of c.alignment) {
        seen.add(op);
        const has = c.weights[at];
        const wants = c.read[need];
        const d = op === "match" ? undefined : c.deviations[edit++];
        if (op === "match") expect(has === "x" || has === wants).toBe(true);
        if (op === "sub") expect([has === wants, d?.expected]).toEqual([false, wants as "="]);
        if (op === "ins") expect(d?.expected).toBe(wants as "=");
        if (op === "del") expect(d?.expected).toBe(null);
        if (d && op !== "ins") {
          const span = c.spans[d.word];
          expect(at).toBe((span?.start ?? -1) + d.syllable);
          expect(at).toBeLessThan(span?.end ?? -1);
        }
        if (op !== "ins") at++;
        if (op !== "del") need++;
      }
      expect([at, need, edit]).toEqual([c.weights.length, c.read.length, c.deviations.length]);
      // The generator's own forms, not the matcher's.
      expect(acceptedForms(m, "improved").some((f) => fitsForm(c.read, f.segments.join("")))).toBe(
        true,
      );
      expect(c.feet?.at(-1)?.last).toBe(c.read.length - 1);
    }
    expect([...seen].sort()).toEqual(["del", "ins", "match", "sub"]);
  });

  test("with no edits it is the scan's match", () => {
    const line = verse.find((v) => engine.scanLine(v).level === "fits") ?? "";
    const r = engine.islah([line], 0, { islahBudget: 0 });
    const [c, m] = [r.candidates[0], r.line.matches[0]];
    expect([c?.path, c?.weights, c?.spans, c?.feet, c?.variant]).toEqual([
      m?.path,
      m?.weights,
      m?.spans,
      m?.feet,
      m?.variant,
    ] as never);
  });
});

describe("FR-TAQ-06: islah reads a word as the user chose", () => {
  // A reading of line one that its metre cannot take: the scan then fails.
  const line = "دلِ ناداں تجھے ہوا کیا ہے";
  const other = "آخر اس درد کی دوا کیا ہے";
  const metre = "khafif-musaddas-makhbun-mahzuf";
  const broken = (): { word: number; reading: number } => {
    const words = engine.scanLine(line).words;
    for (const [word, w] of words.entries())
      for (const reading of w.readings.keys())
        if (
          engine.scanPoem([line], { metre }, [{ line: 0, word, reading }]).lines[0]?.level ===
          "noFit"
        )
          return { word, reading };
    throw new Error("every reading fits");
  };
  test("the fix keeps the chosen reading, and the line is the scan's with it", () => {
    const f = broken();
    const r = OPERATIONS.islah.run(engine, {
      lines: [other, line],
      focus: 1,
      metre,
      fixed: [{ line: 1, ...f }],
    });
    expect(r.line.level).toBe("noFit");
    expect(r.candidates[0]?.path[f.word]).toBe(f.reading);
    expect(r.candidates[0]?.edits).toBeGreaterThan(0);
    // The choice is line one's: on the other line it changes nothing.
    const without = engine.islah([other, line], 1, { metre });
    expect(engine.islah([other, line], 1, { metre }, [{ line: 0, ...f }]).candidates).toEqual(
      without.candidates,
    );
    expect(without.candidates[0]?.edits).toBe(0);
  });
});

describe("R-ISL-020: a poem with no metre, and the line's neighbours", () => {
  const sound = "دلِ ناداں تجھے ہوا کیا ہے";
  const bad = "آخر اس پرانے درد کی دوا کیا ہے";
  const family = (id: string | undefined): string | undefined =>
    metres.find((m) => m.id === id)?.family;
  const fits = (l: string): Set<string> => new Set(engine.scanLine(l).matches.map((m) => m.family));

  test("one misra of a sher broken: the metres the other fits come first", () => {
    for (const [lines, at] of [
      [[sound, bad], 1],
      [[bad, sound], 0],
    ] as const) {
      const r = engine.islah(lines, at);
      expect([r.basis, r.poemMetre, r.hedged]).toEqual(["others", null, true]);
      expect(fits(sound).has(family(r.candidates[0]?.metreId) ?? "")).toBe(true);
      expect(family(r.candidates[0]?.metreId)).toBe("khafif-musaddas-makhbun-mahzuf");
      // The rest are the line's own nearest, each metre once.
      const ids = r.candidates.map((c) => c.metreId);
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids.length).toBeLessThanOrEqual(10);
    }
    // On its own it goes to a metre the sher is not in.
    const alone = engine.islah([bad], 0);
    expect(alone.basis).toBe("line");
    expect(fits(sound).has(family(alone.candidates[0]?.metreId) ?? "")).toBe(false);
  });

  test("the basis names what the line is held to", () => {
    const pinned = engine.islah([sound, bad], 1, { metre: "khafif-musaddas-makhbun-mahzuf" });
    expect([pinned.basis, pinned.hedged]).toEqual(["pin", false]);
    const poem = engine.islah([sound, "آخر اس درد کی دوا کیا ہے", bad], 2);
    expect([poem.basis, poem.hedged]).toEqual(["poem", false]);
    // Neighbours that fit nothing, or are not checked, say nothing.
    expect(engine.islah([bad, bad, ""], 1).basis).toBe("line");
    // Nor do the lines of free verse: what metre they have the length of is chance.
    const sher = engine.scanPoem([sound, bad]);
    const foot = { footId: "x", nameUr: "", nameEn: "", group: "regular" } as const;
    expect(engine.diagnose(sher, 1).basis).toBe("others");
    expect(engine.diagnose({ ...sher, free: { ...foot, lines: [] } }, 1).basis).toBe("line");
  });
});

describe("BM-ACC-05: lines broken on purpose", () => {
  test("R-ISL-030: the broken word is among the words named on most lines", () => {
    // 500 lines: the lines are drawn anew when the lexicon changes, and on 50 of
    // them the share moved between 86% and 92% by the draw alone.
    const lines = generate(engine, vocab, regular, "improved", 20, "islah-test").corrupted;
    expect(lines.length).toBe(500);
    const s = scoreIslah(engine, lines);
    // About 90%, which is what FR-ISL-04 asks for; the full set is measured in
    // docs/evidence/generated-corpora.md. This guards against a loss: the bar is
    // three standard errors below 90%.
    expect(s.among / s.lines).toBeGreaterThanOrEqual(0.86);
    expect(s.named / s.words).toBeLessThan(0.5);
    expect(s.first).toBeLessThanOrEqual(s.among);
  });

  test("a dropped word is right at either side of the gap, others at their place only", () => {
    const at = (op: BrokenLine["op"]): boolean[] =>
      [0, 1, 2, 3].map((w) => isBroken({ op, word: 2 }, w));
    expect(at("drop")).toEqual([false, true, true, false]);
    expect(at("replace")).toEqual([false, false, true, false]);
  });

  test("verse is broken so that it no longer fits its own metre, once a line", () => {
    const own = verse.flatMap((text, i) => {
      const metre = engine.scanLine(text).matches[0]?.metreId;
      return metre === undefined ? [] : [{ id: `${i}`, text, metre }];
    });
    const broken = breakVerse(engine, own, metres, vocab, "t");
    expect(broken.length).toBeGreaterThan(50);
    expect(new Set(broken.map((b) => b.id.split(":")[0])).size).toBe(broken.length);
    for (const b of broken) {
      const r = engine.islah([b.text], 0, { metre: b.metre });
      expect(r.line.level).toBe("noFit");
      for (const c of r.candidates) expect(namedWords(c).size).toBeGreaterThan(0);
    }
  });

  test("in a poem, only a line the poem settles a metre for is scored", () => {
    const line = generated.find((l) => engine.islah([l.text], 0, { metre: l.metre }).candidates[0]);
    const text = line && engine.metre(line.metre) && tiledIn(line.metre);
    if (!line || !text) throw new Error("no line to place");
    const s = scoreInPoem(
      engine,
      [
        // Its metre's own lines around it, then alone.
        { line, lines: [text, text, text, ""], at: 3 },
        { line, lines: [""], at: 0 },
      ],
      metres,
    );
    expect([s.lines, s.hedged, s.right]).toEqual([2, 1, 1]);
    // FR-ISL-01: held to the metre in its poem; alone, wherever it is listed.
    const alone = engine.islah([line.text], 0).candidates.slice(0, 3);
    expect(s.top3).toBe(1 + (alone.some((c) => c.metreId === line.metre) ? 1 : 0));
    expect(s.named).toBe(
      namedWords(
        engine.islah([text, text, text, line.text], 3).candidates[0] as Parameters<
          typeof namedWords
        >[0],
      ).size,
    );
  });

  test("the bound on naming the word, worked out by hand", () => {
    const two: Word[] = [
      { text: "a", weights: "=" },
      { text: "b", weights: "-" },
    ];
    const m = { ...(metres[0] as (typeof metres)[number]), id: "m", variants: [] };
    // `- -` for `= -`: only a replaced first word explains it.
    const one = wordBound(
      [{ id: "1", text: "b b", metre: "m", op: "replace", word: 0 }],
      [{ ...m, pattern: "=-" }],
      two,
    );
    expect(one).toEqual({ lines: 1, best: 1, single: 1 });
    // `= =` for `=`: either word may be the added one.
    const either = wordBound(
      [{ id: "2", text: "a a", metre: "m", op: "add", word: 0 }],
      [{ ...m, pattern: "=" }],
      two,
    );
    expect(either).toEqual({ lines: 1, best: 0.5, single: 0 });
  });
});
