// SPDX-License-Identifier: GPL-2.0-only
// The engine API (WP-ENG-12, INT-01) on artefacts built from data/: what it
// reports against the legacy oracle (fixtures/scan.jsonl, mode `scan`), the
// improved profile against the catalogue's patterns, the configuration and
// the operation table's ceilings (docs/reference/c-interface-reference.md).

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as fc from "fast-check";
import {
  checkLimits,
  createEngine,
  DEFAULT_CONFIG,
  ENGINE_VERSION,
  type Engine,
  OPERATIONS,
} from "@zihaf/engine";
import {
  type Edge,
  matchParityPaths,
  parityCatalogue,
  DIAGNOSTICS,
  CROSS_POET_COSTS,
  hash53,
  resolveConfig,
  tokenise,
} from "@zihaf/engine/internal";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { encodeLexicon, keyReadings } from "../src/lexicon/index.ts";
import { built, legacyDict, ROOT, rows, view } from "./dictionaries.ts";

const catalogue: unknown = JSON.parse(
  JSON.stringify(
    catalogueArtefact(
      readMetres(readFileSync(join(ROOT, "data", "catalogue", "metres.tsv"), "utf8")),
      readFeet(readFileSync(join(ROOT, "data", "catalogue", "feet.tsv"), "utf8")),
    ),
  ),
);
const lexicon = encodeLexicon(keyReadings(rows)).bytes;
const engine: Engine = createEngine({ lexicon, catalogue });
const metres = (
  catalogue as {
    metres: {
      id: string;
      legacyIndex: number | null;
      pattern: string;
      legacyPattern: string | null;
      supersededBy: string | null;
    }[];
  }
).metres;
const byText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const idOf = new Map(metres.map((m) => [m.legacyIndex ?? -1, m.id]));

interface Case {
  readonly id: string;
  readonly in: string;
  readonly results?: { refs: number[]; meters: number[] }[];
  readonly error?: string;
}
const cases: Case[] = readFileSync(join(import.meta.dir, "fixtures", "scan.jsonl"), "utf8")
  .replace(/\n$/, "")
  .split("\n")
  .map((l) => JSON.parse(l) as Case);

/**
 * Lines whose metres differ from legacy's with the built lexicon, all
 * explained in scan-parity.test.ts: a held lexicon row or a reading the
 * lexicon changed (R-LEX-001).
 */
const KNOWN = [
  "mir:1130:2",
  "mir:1139:8",
  "mir:6542:53",
  "mir:6542:106",
  "mir:6559:103",
  "mir:6559:191",
  "mir:6559:258",
  "mir:6559:290",
  "mir:6559:436",
  "mir:6564:167",
  "mir:6571:68",
  "mir:6624:127",
  "mir:6677:2",
  "mir:6765:13",
  "mir:6886:1",
  "mir:6889:2",
  "mir:6996:6",
];

describe("WP-ENG-12 R-RNK-001: the parity profile through the API, against the oracle", () => {
  const parity = cases.map((c) => [c, engine.scanLine(c.in, { profile: "parity" })] as const);

  test("each line fits legacy's metres; the differences are the known ones", () => {
    const differ: string[] = [];
    for (const [c, r] of parity) {
      const fault = r.diagnostics.some((d) => d.code === "eng.legacy_fault");
      const legacy =
        c.error !== undefined
          ? "!"
          : [...new Set((c.results ?? []).flatMap((p) => p.meters))]
              .map((m) => idOf.get(m) ?? "?")
              .sort(byText)
              .join();
      const got = fault
        ? "!"
        : r.matches
            .map((m) => m.metreId)
            .sort(byText)
            .join();
      if (got !== legacy) differ.push(c.id);
      else if (fault) expect([c.id, r.level, r.matches]).toEqual([c.id, "notChecked", []]);
      else if (r.words.length > 0)
        expect([c.id, r.level]).toEqual([c.id, legacy === "" ? "noFit" : "fits"]);
    }
    expect(differ).toEqual(KNOWN);
  });

  test("a fixed metre's path is one legacy lists for it, and its weights are those readings", () => {
    let checked = 0;
    let throughDictionary = 0;
    for (const [c, r] of parity) {
      if (KNOWN.includes(c.id)) continue;
      // A word legacy's dictionary reads otherwise can move the path (R-LEX-001).
      const dictDiffers = r.words.some((w) => view(built, w.key) !== view(legacyDict, w.key));
      for (const m of r.matches) {
        if (m.path === null) {
          // Hindi and zamzama keep no path (R-MTR-020).
          expect(m.weights).toBeNull();
          continue;
        }
        const legacyIndex = metres.find((x) => x.id === m.metreId)?.legacyIndex;
        const refs = (c.results ?? [])
          .filter((p) => p.meters.includes(legacyIndex ?? -1))
          .map((p) => JSON.stringify(p.refs));
        if (!refs.includes(JSON.stringify(m.path))) {
          expect([c.id, dictDiffers]).toEqual([c.id, true]);
          throughDictionary++;
        }
        const joined = m.path.map((k, w) => r.words[w]?.readings[k]?.weights ?? "?").join("");
        expect(m.weights).toBe(joined);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(2_000);
    expect(throughDictionary).toBeLessThan(checked / 20);
  });

  test("words carry their span, key and provenance", () => {
    const [, r] = parity.find(([c]) => c.id === "spot:C03") ?? [];
    // دلِ ناداں تجھے ہوا کیا ہے
    expect(r?.words.map((w) => [w.surface, w.span.start, w.span.end, w.key])).toEqual([
      ["دلِ", 0, 3, "دل"],
      ["ناداں", 4, 9, "ناداں"],
      ["تجھے", 10, 14, "تجھے"],
      ["ہوا", 15, 18, "ہوا"],
      ["کیا", 19, 22, "کیا"],
      ["ہے", 23, 25, "ہے"],
    ]);
    // Each source of R-LEX-001 as the API names it, on words of spot-check C03.
    const word = (i: number) => r?.words[i];
    expect([word(1)?.readings[0]?.source, word(1)?.confidence]).toEqual(["derived", "derived"]);
    expect([word(2)?.readings[0]?.source, word(2)?.confidence]).toEqual(["variation", "lexicon"]);
    expect([word(5)?.readings[0]?.source, word(5)?.confidence]).toEqual(["exception", "lexicon"]);
    // A derived reading names its stem's row (ناداں from نادان, R-LEX-020).
    const stem = built.readings("نادان").map((x) => x.id);
    expect(word(1)?.readings[0]?.entryIds.every((id) => stem.includes(id))).toBe(true);
    expect(word(1)?.readings[0]?.entryIds.length).toBeGreaterThan(0);
    // A word the dictionary lacks is guessed (R-G2P-900); the ی-final izafat
    // then adds a reading (R-CRW-011). Both stay guesses with no row.
    const guessed = engine.scanLine("ززکیٔ تحریر", { profile: "parity" }).words[0];
    expect(guessed?.readings.map((x) => [x.weights, x.source, x.rules, x.entryIds])).toEqual([
      ["=-x", "g2p", ["R-G2P-900", "R-CRW-011"], []],
      ["=xx", "g2p", ["R-G2P-900", "R-CRW-011"], []],
    ]);
    expect(guessed?.confidence).toBe("derived");
    // The izafat rule changes دل's reading; the row stays (R-CRW-010).
    expect(r?.words[0]?.readings[0]).toMatchObject({ rules: ["R-CRW-010"], source: "lexicon" });
    expect(r?.words[0]?.readings[0]?.entryIds.length).toBe(1);
    for (const [, l] of parity)
      for (const w of l.words)
        for (const x of w.readings) {
          if (x.source === "g2p") expect(x.entryIds).toEqual([]);
          else
            expect([w.surface, x.source, x.entryIds.length > 0]).toEqual([
              w.surface,
              x.source,
              true,
            ]);
        }
  });
});

/** The metre's pattern as a regular expression over `-` and `=` for a variant (R-MTR-001..004). */
function patternOf(pattern: string, variant: string): RegExp {
  // A Hindi or zamzama (=) is a long or two shorts (R-MTR-020).
  const [a = "", b] = pattern.replaceAll("/", "").replaceAll("(=)", "(?:=|--)").split("+");
  const body =
    variant === "caesuraShort" || variant === "both" ? `${a}-${b ?? ""}` : `${a}${b ?? ""}`;
  const tail = variant === "finalShort" || variant === "both" ? "-" : "";
  return new RegExp(`^${body}${tail}$`);
}

describe("WP-ENG-12 R-MTR-002: a metre reports the first of its forms that fits", () => {
  test("with the line fitting as written and with the final short, as written wins", () => {
    const cat = parityCatalogue(catalogue as Parameters<typeof parityCatalogue>[0]);
    const metre = cat.metres.find((m) => m.group === "regular" && !m.pattern.includes("+"));
    const tokens = Array.from((metre?.pattern ?? "").replaceAll("/", "")) as ("=" | "-")[];
    const edge = (weights: ("=" | "-")[]): Edge => ({ from: 0, to: 0, weights, cost: 0 });
    // One word per syllable, then a word read as nothing or as a short.
    const lattice = [...tokens.map((t) => [edge([t])]), [edge([]), edge(["-"])]];
    const found = matchParityPaths(cat, lattice).filter((m) => m.metre.id === metre?.id);
    expect(found.map((m) => [m.form, m.path?.at(-1)])).toEqual([["as-written", 0]]);
  });
});

describe("WP-ENG-12: the improved profile through the API", () => {
  const sample = cases.filter((_, i) => i % 7 === 0);
  const improved = sample.map((c) => engine.scanLine(c.in));

  test("every match's weights fit its metre's pattern, x as either, in both profiles", () => {
    let checked = 0;
    const parity = sample.map((c) => engine.scanLine(c.in, { profile: "parity" }));
    const p03 = engine.scanLine(cases.find((c) => c.id === "spot:P03")?.in ?? "", {
      profile: "parity",
    });
    // P03 fits through legacy's final-short forms (R-MTR-002).
    expect(p03.matches.map((m) => m.variant)).toContain("finalShort");
    const all = [
      ...improved.map((r) => [r, true] as const),
      ...[...parity, p03].map((r) => [r, false] as const),
    ];
    for (const [r, isImproved] of all)
      for (const m of r.matches) {
        if (m.weights === null) continue; // parity's Hindi and zamzama machines (R-MTR-020)
        // The path names a reading of each word, or -1 where none is taken.
        expect(m.path?.length).toBe(r.words.length);
        m.path?.forEach((k, w) => {
          const n = r.words[w]?.readings.length ?? 0;
          expect([r.input, w, k === -1 || (k >= 0 && k < n)]).toEqual([r.input, w, true]);
        });
        const row = metres.find((x) => x.id === m.metreId);
        const pattern = (isImproved ? null : row?.legacyPattern) ?? row?.pattern ?? "";
        const re = patternOf(pattern, m.variant);
        const w = m.weights ?? "";
        // Each x may stand for a short or a long: try them all.
        const fits = (s: string): boolean =>
          s.includes("x") ? fits(s.replace("x", "-")) || fits(s.replace("x", "=")) : re.test(s);
        expect([m.metreId, w, fits(w)]).toEqual([m.metreId, w, true]);
        // A form's licence costs at least the provisional floor of 1 each
        // (PROVISIONAL_METRE_COSTS); the path's own licences add to it.
        const licence = m.variant === "base" ? 0 : m.variant === "both" ? 2 : 1;
        // Parity costs are all 0 (R-RNK-001).
        expect(m.cost).toBeGreaterThanOrEqual(isImproved ? licence : 0);
        if (!isImproved) expect(m.cost).toBe(0);
        checked++;
      }
    expect(checked).toBeGreaterThan(100);
  });

  test("matches come cheapest first; a line with a match fits", () => {
    for (const r of improved) {
      const costs = r.matches.map((m) => m.cost);
      expect(costs).toEqual([...costs].sort((a, b) => a - b));
      if (r.level !== "notChecked") expect(r.level).toBe(r.matches.length > 0 ? "fits" : "noFit");
    }
  });

  test("a weight given by several rows is one reading naming them all", () => {
    // آئی: an exception row and two shadowed base rows, all =x (R-LEX-001).
    const rowsOf = built.readings("آئی");
    expect(rowsOf.map((x) => x.weight)).toEqual(["=x", "=x", "=x"]);
    const r = engine.scanLine("آئی").words[0]?.readings;
    expect(r).toEqual([
      expect.objectContaining({
        weights: "=x",
        source: "exception",
        entryIds: rowsOf.map((x) => x.id),
      }),
    ]);
  });

  test("a word not scanned keeps its place: path -1 there, the rest as without it", () => {
    // A line whose match takes a reading other than the first somewhere.
    const line = improved
      .map((r, i) => [r, sample[i]] as const)
      .find(([r]) =>
        r.matches.some(
          (m) =>
            (m.path?.[0] ?? 0) > 0 && r.words.some((w) => w.readings.length <= (m.path?.[0] ?? 0)),
        ),
      );
    const text = line?.[1]?.in ?? "";
    const cut = text.indexOf(" ");
    const withDigits = engine.scanLine(`${text.slice(0, cut)} 12${text.slice(cut)}`);
    const before = line?.[0].matches.map((m) => m.path) ?? [];
    const after = withDigits.matches.map((m) => m.path);
    expect(after.length).toBeGreaterThan(0);
    expect(after).toEqual(before.map((p) => (p ? [p[0] ?? -2, -1, ...p.slice(1)] : p)));
  });

  test("a word with no reading leaves the line not checked, with the word's span", () => {
    const r = engine.scanLine("دل ززززززز ہے");
    expect(r.level).toBe("notChecked");
    expect(r.matches).toEqual([]);
    expect(r.diagnostics.filter((d) => d.code === "lex.unknown_word")).toEqual([
      expect.objectContaining({ span: { start: 3, end: 10 }, rule: "R-LEX-001" }),
    ]);
    expect(r.words[1]?.confidence).toBeNull();
  });

  test("R-MTR-020: the improved profile checks Hindi and zamzama metres too", () => {
    // Nothing says they are missing any more.
    expect(Object.keys(DIAGNOSTICS)).not.toContain("api.hindi_not_built");
    // With only those groups a line is checked: "does not fit", not "not checked".
    for (const g of ["hindi", "zamzama"] as const) {
      const r = engine.scanLine("دل ہے", { metreGroups: [g] });
      expect([r.level, r.matches, r.diagnostics]).toEqual(["noFit", [], []]);
    }
    // An artefact with no metre in the groups asked for checks nothing (R-RNK-040).
    const regularOnly = createEngine({
      lexicon,
      catalogue: {
        ...(catalogue as { metres: { group: string }[] }),
        metres: (catalogue as { metres: { group: string }[] }).metres.filter(
          (m) => m.group === "regular",
        ),
      },
    });
    expect(regularOnly.scanLine("دل ہے", { metreGroups: ["hindi"] }).level).toBe("notChecked");
    // Mir's line (r4 T04) fits Hindi metre with one long read as two shorts.
    const mir = engine.scanLine("پتا پتا بوٹا بوٹا حال ہمارا جانے ہے", { metreGroups: ["hindi"] });
    expect(mir.matches.map((m) => [m.metreId, m.variant, m.cost, m.weights])).toEqual([
      ["hindi-mutaqarib-musamman-muzaaf", "base", 1, "=x=x=x=x=--=x=xx"],
    ]);
  });

  test("digits are shown, not scanned, and get path -1", () => {
    const r = engine.scanLine("دل 12 ہے");
    expect(r.words.map((w) => w.readings.length > 0)).toEqual([true, false, true]);
    expect(r.diagnostics.map((d) => d.code)).toContain("tok.not_scanned");
    for (const m of r.matches) expect(m.path?.[1]).toBe(-1);
  });

  test("maxReadingsPerWord caps each word's readings", () => {
    const many = engine.scanLine("کیا").words[0]?.readings.length ?? 0;
    expect(many).toBe(3);
    expect(engine.scanLine("کیا", { maxReadingsPerWord: 2 }).words[0]?.readings.length).toBe(2);
    expect(engine.scanLine("کیا", { maxReadingsPerWord: 3 }).words[0]?.readings.length).toBe(3);
  });
});

describe("WP-ENG-12: user input never makes the engine throw (INT-01)", () => {
  test("text from Urdu letters, marks, digits, Latin and punctuation, both profiles", async () => {
    await fc.assert(
      fc.property(
        fc.string({ unit: fc.constantFrom(..."دل ہے کا ںھقِ،۔ 12abا‌ًٰ ".split("")) }),
        (s) => {
          for (const profile of ["parity", "improved"] as const) {
            const r = engine.scanLine(s, { profile });
            expect(r.input).toBe(s);
          }
        },
      ),
      { numRuns: 300, seed: 20261211 },
    );
  });

  test("an empty or punctuation-only line is not checked", () => {
    for (const s of ["", "  ", "، ، ؟"])
      for (const profile of ["parity", "improved"] as const)
        expect(engine.scanLine(s, { profile }).level).toBe("notChecked");
  });
});

describe("WP-ENG-12: diagnostics", () => {
  test("each tokeniser diagnostic keeps the rule the tokeniser gave", () => {
    const inputs = ["دل 12 ہے", "ًدل", "ق دل", "ٹه"];
    const seen = new Set<string>();
    for (const s of inputs)
      for (const d of tokenise(s).diagnostics) {
        seen.add(d.code);
        const rule: string | null = DIAGNOSTICS[d.code].rule;
        expect([d.code, rule]).toEqual([d.code, d.rule]);
        const r = engine.scanLine(s);
        expect(r.diagnostics).toContainEqual(
          expect.objectContaining({
            code: d.code,
            rule: d.rule,
            span: { start: d.from, end: d.to },
          }),
        );
      }
    expect(seen.size).toBeGreaterThanOrEqual(3);
  });
});

describe("WP-ENG-12: configuration", () => {
  test("the defaults are the interface reference's", () => {
    expect(engine.config).toEqual({
      profile: "improved",
      islahBudget: 3,
      maxReadingsPerWord: 8,
      metreGroups: ["regular", "rubai", "hindi", "zamzama"],
      metre: null,
      ownWords: [],
      ownFeet: null,
      language: "ur",
      lookupDerived: true,
      lookupCompound: true,
      lookupNoonVariant: true,
      lookupModel: true,
      flexLists: true,
      loanFinalShort: false,
      finalCluster: true,
      spellingVariants: true,
      hehAspirate: true,
      typedMarks: true,
      impliedIzafat: true,
      costs: CROSS_POET_COSTS,
    });
  });

  test("bad values are rejected", () => {
    const bad = [
      { profile: "best" },
      { islahBudget: -1 },
      { islahBudget: 1.5 },
      { maxReadingsPerWord: 0 },
      { metreGroups: [] },
      { metreGroups: ["ghazal"] },
      { language: "fr" },
    ];
    for (const b of bad)
      expect(() => resolveConfig(DEFAULT_CONFIG, b as never)).toThrow(RangeError);
    expect(resolveConfig(DEFAULT_CONFIG, { islahBudget: 0 }).islahBudget).toBe(0);
    // An override left undefined keeps the default.
    const loose = { islahBudget: undefined, profile: undefined } as unknown as Partial<
      typeof DEFAULT_CONFIG
    >;
    expect(resolveConfig(DEFAULT_CONFIG, loose)).toEqual(DEFAULT_CONFIG);
  });

  test("the config hash follows the configuration; groups are put in catalogue order", () => {
    const a = engine.scanLine("دل").versions;
    expect(engine.scanLine("دل", { profile: "parity" }).versions.config).not.toBe(a.config);
    expect(engine.scanLine("دل", { metreGroups: ["zamzama", "regular"] }).versions.config).toBe(
      engine.scanLine("دل", { metreGroups: ["regular", "zamzama"] }).versions.config,
    );
    expect(a.engine).toBe(ENGINE_VERSION);
    expect(a.g2p).toBeNull();
  });

  test("metre groups limit the matches", () => {
    const t04 = cases.find((c) => c.id === "spot:T04")?.in ?? "";
    const ids = (groups: ("regular" | "hindi")[]) =>
      engine
        .scanLine(t04, { profile: "parity", metreGroups: groups })
        .matches.map((m) => m.metreId);
    expect(ids(["hindi"])).toEqual([idOf.get(141) ?? "?"]);
    expect(ids(["regular"])).toEqual([]);
  });

  test("the engine version is the package's", () => {
    const pkg = JSON.parse(readFileSync(join(ROOT, "packages", "engine", "package.json"), "utf8"));
    expect(ENGINE_VERSION).toBe(pkg.version);
  });

  test("hash53 is cyrb53 (seed 0): published values", () => {
    // github.com/bryc/code, jshash/experimental/cyrb53.js.
    expect(Number.parseInt(hash53("a"), 16)).toBe(7929297801672961);
    expect(Number.parseInt(hash53("b"), 16)).toBe(8684336938537663);
    expect(hash53(new Uint8Array([97]))).toBe(hash53("a"));
  });

  test("a corrupt artefact fails at creation", () => {
    expect(() => createEngine({ lexicon: new Uint8Array(64), catalogue })).toThrow("lexicon");
    expect(() => createEngine({ lexicon, catalogue: { format: 1, metres: [{}] } })).toThrow(
      "catalogue",
    );
  });
});

describe("WP-ENG-12: metres, islah and version operations", () => {
  test("metres by group and query, in catalogue order", () => {
    expect(engine.metres().length).toBe(154);
    const counts = Object.fromEntries(
      (["regular", "rubai", "hindi", "zamzama"] as const).map((g) => [g, engine.metres(g).length]),
    );
    expect(counts).toEqual({ regular: 131, rubai: 12, hindi: 8, zamzama: 3 });
    expect(engine.metres().map((m) => m.id)).toEqual(
      metres.filter((m) => m.supersededBy === null).map((m) => m.id),
    );
    const first = engine.metres()[0];
    expect(first && engine.metre(first.id)).toEqual(first);
    expect(engine.metre("no-such-metre")).toBeNull();
    expect(engine.metres(undefined, first?.nameEn.toUpperCase()).map((m) => m.id)).toContain(
      first?.id ?? "?",
    );
    expect(engine.metres(undefined, "zzzz-no-match")).toEqual([]);
  });

  test("R-ISL-001: parity islah is not built: the focus line, flagged, no candidates", () => {
    const fits = cases.find((c) => c.id === "spot:C03")?.in ?? "";
    const prose = cases.find((c) => c.id === "spot:P01")?.in ?? "";
    const lines = [fits, prose];
    const r = engine.islah(lines, undefined, { profile: "parity" });
    // By default the first line that does not fit.
    expect(r.line.input).toBe(prose);
    expect(engine.islah(lines, 0, { profile: "parity" }).line.input).toBe(fits);
    // A focus that is not a line index falls back to the default.
    for (const f of [9, -1, 0.5, Number.NaN])
      expect(engine.islah(lines, f, { profile: "parity" }).line.input).toBe(prose);
    expect(engine.islah([fits], undefined, { profile: "parity" }).line.input).toBe(fits);
    expect(r.candidates).toEqual([]);
    expect(r.hedged).toBe(true);
    expect(r.line.diagnostics.map((d) => d.code)).toContain("api.islah_not_built");
  });

  test("operations run through the table", () => {
    const poem = OPERATIONS.scanPoem.run(engine, { lines: ["دل", "ہے"], profile: "parity" });
    expect(poem.lines.map((l) => l.input)).toEqual(["دل", "ہے"]);
    expect(poem.dominant).toBeNull();
    expect(poem.outliers).toEqual([]);
    expect(poem.lines[0]?.versions.config).toBe(
      engine.scanLine("دل", { profile: "parity" }).versions.config,
    );
    expect(OPERATIONS.version.run(engine, {})).toEqual(engine.versions);
    expect(OPERATIONS.getMetre.run(engine, { id: "no-such-metre" })).toBeNull();
    expect(OPERATIONS.listMetres.run(engine, { group: "zamzama" }).length).toBe(3);
    const isl = OPERATIONS.islah.run(engine, { lines: ["دل"], islahBudget: 0 });
    expect(isl.line.versions.config).toBe(
      engine.scanLine("دل", { islahBudget: 0 }).versions.config,
    );
  });
});

describe("WP-ENG-12: channel ceilings (interface reference)", () => {
  const n = (k: number, len = 1) => Array.from({ length: k }, () => "ا".repeat(len));
  test("HTTP and MCP: 24 lines, 4,000 characters, budget 2", () => {
    for (const ch of ["http", "mcp"] as const) {
      expect(checkLimits("scanPoem", ch, { lines: n(24) })).toEqual([]);
      expect(checkLimits("scanPoem", ch, { lines: n(25) })).toEqual([
        { limit: "lines", max: 24, actual: 25 },
      ]);
      expect(checkLimits("scanPoem", ch, { lines: n(4, 1000) })).toEqual([]);
      expect(checkLimits("scanPoem", ch, { lines: [...n(3, 1000), "ا".repeat(1001)] })).toEqual([
        { limit: "chars", max: 4000, actual: 4001 },
      ]);
      expect(checkLimits("islah", ch, { lines: n(1), islahBudget: 2 })).toEqual([]);
      expect(checkLimits("islah", ch, { lines: n(1), islahBudget: 3 })).toEqual([
        { limit: "islahBudget", max: 2, actual: 3 },
      ]);
    }
  });

  test("worker and CLI: 1,000 lines, budget 3, no character ceiling", () => {
    for (const ch of ["worker", "cli"] as const) {
      expect(checkLimits("scanPoem", ch, { lines: n(1000, 100) })).toEqual([]);
      expect(checkLimits("scanPoem", ch, { lines: n(1001) })).toEqual([
        { limit: "lines", max: 1000, actual: 1001 },
      ]);
      expect(checkLimits("islah", ch, { lines: n(1), islahBudget: 3 })).toEqual([]);
      expect(checkLimits("islah", ch, { lines: n(1), islahBudget: 4 })[0]?.max).toBe(3);
    }
  });

  test("the metre and version operations have no ceilings", () => {
    expect(checkLimits("listMetres", "http", { lines: n(1000) })).toEqual([]);
    expect(checkLimits("version", "mcp", {})).toEqual([]);
  });
});
