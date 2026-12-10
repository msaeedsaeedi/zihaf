// SPDX-License-Identifier: GPL-2.0-only
// The engine library (INT-01, WP-ENG-12): created from artefact buffers and
// a configuration; scans lines and poems, runs islah, lists metres.
// Synchronous and pure. It throws only on corrupt artefacts or a bad
// configuration; user input never makes it throw (§8).

import {
  type CatalogueArtefact,
  type CatalogueMetre,
  decodeCatalogue,
} from "../catalogue/artefact.ts";
import type { MetreGroup } from "../catalogue/artefact.ts";
import { type ImprovedCatalogue, improvedCatalogue, matchImproved } from "../catalogue/improved.ts";
import { matchParityPaths, type ParityCatalogue, parityCatalogue } from "../catalogue/parity.ts";
import type { Counters } from "../kernel/match.ts";
import { type LatticeEdge, parityLattice } from "../lattice/build.ts";
import { improvedLattice, type PricedCode } from "../lattice/improved.ts";
import { crossWordParity } from "../lattice/legacy.ts";
import { type Entry, lookupParity } from "../lexicon/legacy-lookup.ts";
import type { Source } from "../lexicon/format.ts";
import { type Lexicon, openLexicon } from "../lexicon/read.ts";
import type { Diagnostic } from "../text/diagnostic.ts";
import { tokeniseParity } from "../text/parity.ts";
import { tokenise } from "../text/tokenise.ts";
import { LegacyFault } from "../weights/legacy.ts";
import { configHash, DEFAULT_CONFIG, type EngineConfig, hash53, resolveConfig } from "./config.ts";
import { diagnostic, notBuilt } from "./diagnostics.ts";
import type {
  Confidence,
  DiagnosticResult,
  IslahResult,
  Level,
  LineResult,
  MetreEntry,
  MetreMatchResult,
  PoemResult,
  ReadingResult,
  ReadingSource,
  Variant,
  Versions,
  WordAnalysis,
} from "./result.ts";

/** Kept equal to packages/engine/package.json by a test. */
export const ENGINE_VERSION = "0.0.0";

export interface EngineArtefacts {
  /** The lexicon artefact (`lexicon.*.bin`). */
  readonly lexicon: Uint8Array;
  /** The catalogue artefact, parsed JSON (`catalogue.*.json`). */
  readonly catalogue: unknown;
}

export interface Engine {
  readonly config: EngineConfig;
  /** Versions for the engine's own configuration. */
  readonly versions: Versions;
  scanLine(text: string, overrides?: Partial<EngineConfig>): LineResult;
  scanPoem(lines: readonly string[], overrides?: Partial<EngineConfig>): PoemResult;
  /** `focus` is a line index; by default the first line that does not fit. */
  islah(lines: readonly string[], focus?: number, overrides?: Partial<EngineConfig>): IslahResult;
  /** Catalogue entries in catalogue order, optionally by group and a text query. */
  metres(group?: MetreGroup, query?: string): MetreEntry[];
  /** One entry by its stable ID, or null. */
  metre(id: string): MetreEntry | null;
}

/** Lexicon sources (R-LEX-001) as the result schema names them. */
const SOURCE: Record<Source, ReadingSource> = {
  base: "lexicon",
  "alif-final": "lexicon",
  plural: "plural",
  variation: "variation",
  "noon-ghunna": "variation",
  exception: "exception",
};
/** The rule behind a lexicon source that is itself a rule. */
const SOURCE_RULE: Partial<Record<Source, string>> = {
  "alif-final": "R-LEX-060",
  "noon-ghunna": "R-WGT-050",
};

const VARIANT: Record<string, Variant> = {
  "as-written": "base",
  hindi: "base",
  "final-short": "finalShort",
  "final-short-flexible": "finalShort",
  "caesura-short": "caesuraShort",
  both: "both",
};

const entry = (m: CatalogueMetre): MetreEntry => ({
  id: m.id,
  group: m.group,
  nameUr: m.nameUr,
  nameEn: m.nameEn,
  frequency: m.frequency,
  pattern: m.pattern,
  variants: [...m.variants],
  examples: [],
});

/** The edge a path took for each word, as a reading index (-1 for none). */
function readingPath(
  lattice: readonly (readonly LatticeEdge[])[],
  path: readonly number[],
): number[] {
  return path.map((e, w) => lattice[w]?.[e]?.reading ?? -1);
}

const pathWeights = (
  lattice: readonly (readonly LatticeEdge[])[],
  path: readonly number[],
): string => path.map((e, w) => lattice[w]?.[e]?.code ?? "").join("");

/** How a parity reading was obtained, from the rules lookup put on it. */
function paritySource(rules: readonly string[], from: readonly Entry[]): ReadingSource {
  if (rules.includes("R-LEX-030")) return "compound";
  if (rules.includes("R-LEX-020")) return "derived";
  if (rules.includes("R-G2P-900") || rules.includes("R-G2P-910")) return "g2p";
  const first = from[0];
  return first ? SOURCE[first.source] : "lexicon";
}

const confidenceOf = (readings: readonly ReadingResult[]): Confidence | null =>
  readings.length === 0
    ? null
    : readings.every((r) => ["exception", "lexicon", "plural", "variation"].includes(r.source))
      ? "lexicon"
      : "derived";

export function createEngine(
  artefacts: EngineArtefacts,
  config: Partial<EngineConfig> = {},
): Engine {
  const lex: Lexicon = openLexicon(artefacts.lexicon);
  const artefact: CatalogueArtefact = decodeCatalogue(artefacts.catalogue);
  const base = resolveConfig(DEFAULT_CONFIG, config);
  const lexiconVersion = hash53(artefacts.lexicon);
  const catalogueVersion = hash53(JSON.stringify(artefact));
  const versionsFor = (c: EngineConfig): Versions => ({
    engine: ENGINE_VERSION,
    lexicon: lexiconVersion,
    catalogue: catalogueVersion,
    g2p: null,
    config: configHash(c),
  });

  // Catalogues per set of metre groups, built when first needed.
  const parityCats = new Map<string, ParityCatalogue>();
  const improvedCats = new Map<string, ImprovedCatalogue>();
  const only = (groups: readonly MetreGroup[]): CatalogueArtefact => ({
    ...artefact,
    metres: artefact.metres.filter((m) => groups.includes(m.group)),
  });
  const parityCat = (c: EngineConfig): ParityCatalogue => {
    const k = c.metreGroups.join();
    const cat = parityCats.get(k) ?? parityCatalogue(only(c.metreGroups));
    parityCats.set(k, cat);
    return cat;
  };
  const improvedCat = (c: EngineConfig): ImprovedCatalogue => {
    const k = c.metreGroups.join();
    const cat = improvedCats.get(k) ?? improvedCatalogue(only(c.metreGroups));
    improvedCats.set(k, cat);
    return cat;
  };

  function scanParity(text: string, c: EngineConfig, counters: Counters): Partial<LineResult> {
    const tokens = tokeniseParity(text);
    if (tokens.length === 0)
      return { level: "notChecked", diagnostics: [diagnostic("tok.nothing_to_scan", null)] };
    try {
      const looked = tokens.map((t) => lookupParity(lex, t.text));
      const crossed = crossWordParity(
        looked.map((l) => ({
          word: l.word,
          length: l.length,
          ids: l.ids.map(() => 0),
          readings: l.readings,
        })),
      );
      const lattice = parityLattice(crossed);
      const words: WordAnalysis[] = tokens.map((t, w) => {
        const l = looked[w];
        const x = crossed[w];
        const readings = [...(x?.readings ?? []), ...(x?.graft ?? [])].map(
          (r, k): ReadingResult => {
            const o = x?.origin[k] ?? -1;
            const from = l?.from[o] ?? [];
            // The cross-word rules add to a reading's rules, never replace them.
            return {
              weights: r.code,
              syllables: null,
              cost: 0,
              rules: [...r.rules],
              source: paritySource(r.rules, from),
              entryIds: from.map((e) => e.id),
            };
          },
        );
        return {
          span: { start: t.from, end: t.to },
          surface: text.slice(t.from, t.to),
          key: t.key,
          readings,
          confidence: confidenceOf(readings),
        };
      });
      const matches = matchParityPaths(parityCat(c), lattice, counters).map(
        (m): MetreMatchResult => ({
          metreId: m.metre.id,
          family: null,
          frequency: m.metre.frequency,
          variant: VARIANT[m.form] ?? "base",
          path: m.path ? readingPath(lattice, m.path) : null,
          weights: m.path ? pathWeights(lattice, m.path) : null,
          feet: null,
          cost: 0,
        }),
      );
      return { level: matches.length > 0 ? "fits" : "noFit", words, matches, diagnostics: [] };
    } catch (e) {
      if (!(e instanceof LegacyFault)) throw e;
      return {
        level: "notChecked",
        diagnostics: [diagnostic("eng.legacy_fault", null, e.exception)],
      };
    }
  }

  function scanImproved(text: string, c: EngineConfig, counters: Counters): Partial<LineResult> {
    const line = tokenise(text);
    const diagnostics: DiagnosticResult[] = line.diagnostics.map((d: Diagnostic) =>
      diagnostic(d.code, { start: d.from, end: d.to }),
    );
    if (c.metreGroups.some((g) => g === "hindi" || g === "zamzama"))
      diagnostics.push(notBuilt("hindi"));
    const words: WordAnalysis[] = [];
    const scanned: number[] = [];
    const priced: PricedCode[][] = [];
    for (const t of line.tokens) {
      const readings: ReadingResult[] = [];
      const codes: PricedCode[] = [];
      if (t.scan) {
        // Every source of the artefact, shadowed rows included; one reading
        // per weight, its rows merged, in lexicon order (R-LEX-001).
        for (const r of lex.readings(t.key)) {
          const same = readings.findIndex((x) => x.weights === r.weight);
          if (same >= 0) {
            readings[same]?.entryIds.push(r.id);
            continue;
          }
          if (readings.length >= c.maxReadingsPerWord) continue;
          const rule = SOURCE_RULE[r.source];
          readings.push({
            weights: r.weight,
            syllables: null,
            cost: 0,
            rules: rule ? [rule] : [],
            source: SOURCE[r.source],
            entryIds: [r.id],
          });
          codes.push({ code: r.weight, rules: rule ? [rule] : [], cost: 0 });
        }
        scanned.push(words.length);
        priced.push(codes);
        if (codes.length === 0)
          diagnostics.push(diagnostic("lex.unknown_word", { start: t.from, end: t.to }));
      }
      words.push({
        span: { start: t.from, end: t.to },
        surface: text.slice(t.from, t.to),
        key: t.key,
        readings,
        confidence: confidenceOf(readings),
      });
    }
    if (!line.scan || scanned.length === 0) {
      if (line.scan) diagnostics.push(diagnostic("tok.nothing_to_scan", null));
      return { level: "notChecked", words, matches: [], diagnostics };
    }
    // An unknown word, or no metre the improved profile can check (only Hindi
    // and zamzama asked for): nothing was checked (R-RNK-040).
    const cat = improvedCat(c);
    if (priced.some((p) => p.length === 0) || cat.patterns.length === 0)
      return { level: "notChecked", words, matches: [], diagnostics };
    const lattice = improvedLattice(
      scanned.map((w, i) => ({ word: line.tokens[w]?.text ?? "", readings: priced[i] ?? [] })),
    );
    // The lattice has a column per scanned word; results have one per word.
    const widen = (p: number[]): number[] => {
      const out = words.map(() => -1);
      scanned.forEach((w, i) => {
        out[w] = p[i] ?? -1;
      });
      return out;
    };
    const matches = matchImproved(cat, lattice, counters).map((m): MetreMatchResult => ({
      metreId: m.metre.id,
      family: null,
      frequency: m.metre.frequency,
      variant: VARIANT[m.form] ?? "base",
      path: widen(readingPath(lattice, m.path)),
      weights: pathWeights(lattice, m.path),
      feet: null,
      cost: m.cost,
    }));
    return { level: matches.length > 0 ? "fits" : "noFit", words, matches, diagnostics };
  }

  function scanLine(text: string, overrides?: Partial<EngineConfig>): LineResult {
    const c = resolveConfig(base, overrides);
    const counters: Counters = { states: 0, edges: 0, ops: 0 };
    const r =
      c.profile === "parity" ? scanParity(text, c, counters) : scanImproved(text, c, counters);
    const level: Level = r.level ?? "notChecked";
    return {
      input: text,
      level,
      margin: null,
      words: r.words ?? [],
      matches: r.matches ?? [],
      diagnostics: r.diagnostics ?? [],
      versions: versionsFor(c),
      work: { ...counters },
    };
  }

  function scanPoem(lines: readonly string[], overrides?: Partial<EngineConfig>): PoemResult {
    return { lines: lines.map((l) => scanLine(l, overrides)), dominant: null, outliers: [] };
  }

  function islah(
    lines: readonly string[],
    focus?: number,
    overrides?: Partial<EngineConfig>,
  ): IslahResult {
    const results = lines.map((l) => scanLine(l, overrides));
    const at =
      focus !== undefined && Number.isInteger(focus) && focus >= 0 && focus < results.length
        ? focus
        : Math.max(
            0,
            results.findIndex((r) => r.level !== "fits"),
          );
    const line = results[at] ?? scanLine("", overrides);
    return {
      line: { ...line, diagnostics: [...line.diagnostics, notBuilt("islah")] },
      poemMetre: null,
      hedged: true,
      candidates: [],
    };
  }

  const all = artefact.metres;
  return {
    config: base,
    versions: versionsFor(base),
    scanLine,
    scanPoem,
    islah,
    metres: (group, query) => {
      const q = query?.trim().toLowerCase() ?? "";
      return all
        .filter((m) => group === undefined || m.group === group)
        .filter(
          (m) => q === "" || [m.id, m.nameUr, m.nameEn].some((s) => s.toLowerCase().includes(q)),
        )
        .map(entry);
    },
    metre: (id) => {
      const m = all.find((x) => x.id === id);
      return m ? entry(m) : null;
    },
  };
}
