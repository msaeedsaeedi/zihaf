// SPDX-License-Identifier: GPL-2.0-only
// Trains the unknown-word model on the lexicon and writes its artefact
// (WP-ENG-10, ADR-009; §7 "Artefacts").
//
//   bun run --cwd packages/data build        build into packages/data/dist/
//   bun run --cwd packages/data report:g2p   also write docs/evidence/unknown-words.md
//
// The shipped model learns from every word. The report measures another one,
// trained without the validation and test words (BM-ACC-04), and what the
// shipped one does to the development lines. The held-out poems are not read
// (ADR-027).

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEngine, type LineResult } from "@zihaf/engine";
import {
  G2P_FORMAT,
  guess,
  type G2pModel,
  guessCode,
  LegacyFault,
  lookupImproved,
  lookupParity,
  openG2p,
  openLexicon,
  SURE_GUESS,
} from "@zihaf/engine/internal";
import { developmentLines } from "../src/behaviour.ts";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { readMetreLabels } from "../src/corpus/index.ts";
import {
  G2P_BUDGET,
  lemmaGroups,
  type Part,
  partOf,
  trainG2p,
  type TrainingWord,
  trainingWords,
} from "../src/g2p/index.ts";
import { brotliSize, encodeLexicon, keyReadings, readLexicon } from "../src/lexicon/index.ts";
import { mergeVersion } from "../src/version.ts";
import { count, writeAll } from "../src/write.ts";

const ROOT = join(import.meta.dir, "..", "..", "..");
const DIST = join(import.meta.dir, "..", "dist");

const rows = await readLexicon(join(ROOT, "data", "lexicon"));
const readings = keyReadings(rows);
const words = trainingWords(readings);
const built = trainG2p(words);
const sha = createHash("sha256").update(built.bytes).digest("hex");
const file = `g2p.${sha.slice(0, 16)}.bin`;
const version = await mergeVersion(DIST, "g2p", {
  file,
  format: G2P_FORMAT,
  sha256: sha,
  bytes: built.bytes.length,
  words: built.words,
});
await writeAll(
  DIST,
  new Map<string, string | Uint8Array>([
    [file, built.bytes],
    ["version.json", version],
  ]),
  /^g2p\.[0-9a-f]{16}\.bin$/,
);
const br = brotliSize(built.bytes);
console.log(
  `packages/data/dist/${file}: ${count(built.words)} words, ${count(built.graphones)} graphones, ${count(built.bytes.length)} bytes, ${count(br)} brotli (budget ${count(G2P_BUDGET)})`,
);
if (br > G2P_BUDGET) process.exitCode = 1;

const pct = (n: number, of: number): string => (of === 0 ? "–" : `${((100 * n) / of).toFixed(1)}%`);

/** BM-ACC-04 on one part of the split, for a reader that returns weights in order. */
function accuracy(
  part: readonly TrainingWord[],
  read: (key: string) => readonly string[],
): { first: number; three: number; five: number } {
  const at = (n: number): number =>
    part.filter((w) =>
      read(w.key)
        .slice(0, n)
        .some((x) => w.weights.includes(x)),
    ).length;
  return { first: at(1), three: at(3), five: at(5) };
}

if (process.argv.includes("--report")) {
  const groups = lemmaGroups(words, readings, rows);
  const partition = (p: Part): TrainingWord[] =>
    words.filter((w) => partOf(groups.get(w.key) ?? w.key) === p);
  const train = partition("train");
  const measured = trainG2p(train);
  const model: G2pModel = openG2p(measured.bytes);
  // The lexicon without the validation and test words, for legacy's whole
  // chain (it splits a word into two known ones) and to find the words only
  // the model would read.
  const kept = new Set(train.map((w) => w.key));
  const lex = openLexicon(
    encodeLexicon(new Map([...readings].filter(([k]) => /\s/u.test(k) || kept.has(k)))).bytes,
  );
  const switches = {
    derived: true,
    compound: true,
    noonVariant: true,
    model: false,
    lists: false,
    loanShort: false,
    finalCluster: false,
    spelling: false,
    hehAspirate: false,
    typedMarks: false,
  };
  const reaches = (w: TrainingWord): boolean =>
    lookupImproved(lex, { key: w.key, joins: [] }, switches).readings.length === 0;
  const readers: [string, (key: string) => string[]][] = [
    ["Legacy letter counts (R-G2P-900)", (k) => [guessCode(k)]],
    [
      "Legacy chain (derivation, letter counts, split, `---`)",
      (k) => {
        try {
          return lookupParity(lex, k).readings.map((r) => r.code);
        } catch (e) {
          // Legacy fails on such a word: no answer.
          if (e instanceof LegacyFault) return [];
          throw e;
        }
      },
    ],
    ["**Model (R-G2P-001)**", (k) => guess(model, k, [], 1).map((g) => g.weight)],
  ];
  const tableFor = (part: readonly TrainingWord[]): string[] =>
    readers.map(([name, read]) => {
      const a = accuracy(part, read);
      const n = part.length;
      return `| ${name} | ${pct(a.first, n)} | ${pct(a.three, n)} | ${pct(a.five, n)} |`;
    });
  const head = ["| | First | Among three | Among five |", "|---|--:|--:|--:|"];
  const test = partition("test");
  const validation = partition("validation");
  const testReached = test.filter(reaches);

  // Lines of the development corpora that no other source can check.
  const engine = createEngine({
    lexicon: encodeLexicon(readings).bytes,
    catalogue: JSON.parse(
      JSON.stringify(
        catalogueArtefact(
          readMetres(readFileSync(join(ROOT, "data", "catalogue", "metres.tsv"), "utf8")),
          readFeet(readFileSync(join(ROOT, "data", "catalogue", "feet.tsv"), "utf8")),
        ),
      ),
    ) as unknown,
    g2p: built.bytes,
  });
  const labels = readMetreLabels(
    readFileSync(join(ROOT, "data", "corpus", "pritchett-ghalib.tsv"), "utf8"),
  );
  const modelCost = engine.config.costs.lookup.model;
  /** Bits of the least likely guess a match uses. */
  const worst = (r: LineResult, path: readonly number[] | null): number =>
    Math.max(
      0,
      ...r.words.map((w, i) => {
        const x = w.readings[path?.[i] ?? -1];
        return x?.source === "g2p" ? x.cost - modelCost : 0;
      }),
    );
  const limits = [0, 1, 2, 3, 7] as const;
  type Tally = { lines: number; fits: number[]; labelled: number; hers: number[] };
  const tallies = new Map<string, Tally>();
  for (const l of developmentLines(ROOT)) {
    const r = engine.scanLine(l.text);
    if (!r.words.some((w) => w.confidence === "model")) continue;
    const t = tallies.get(l.corpus) ?? {
      lines: 0,
      fits: limits.map(() => 0),
      labelled: 0,
      hers: limits.map(() => 0),
    };
    tallies.set(l.corpus, t);
    t.lines++;
    const want =
      l.corpus === "ghalib" ? labels.get(l.id.split(":").slice(0, -1).join(":")) : undefined;
    if (want !== undefined) t.labelled++;
    limits.forEach((limit, i) => {
      const ms = r.matches.filter((m) => worst(r, m.path) <= limit);
      if (ms.length > 0) t.fits[i] = (t.fits[i] ?? 0) + 1;
      if (want !== undefined && ms.some((m) => m.metreId === want))
        t.hers[i] = (t.hers[i] ?? 0) + 1;
    });
  }
  const limitName = (n: number): string => (n === 7 ? "any" : `≤ ${n}`);
  const lineRows = [...tallies].map(
    ([corpus, t]) =>
      `| ${corpus} | ${count(t.lines)} | ${t.fits.map((n) => pct(n, t.lines)).join(" | ")} |`,
  );
  const ghalib = tallies.get("ghalib");
  const report = [
    "# Unknown words",
    "",
    "Generated by `bun run --cwd packages/data report:g2p` (WP-ENG-10, #34). Do not edit by hand.",
    "",
    "The model (R-G2P-001, ADR-009) reads a word's weights from its letters. It learns only from the lexicon: each word of one part, with its weights.",
    "",
    "## Accuracy on words it has not seen (BM-ACC-04)",
    "",
    `The lexicon's ${count(words.length)} words are split 80/10/10 by lemma: forms of one word are in one part (parent rows, derived forms and their stems). This model is trained on ${count(train.length)} words; the shipped one on all. A reading is right when its weights are exactly one of the word's in the lexicon.`,
    "",
    `Test words (${count(test.length)}; looked at once the model was settled):`,
    "",
    ...head,
    ...tableFor(test),
    "",
    `Of these, the ${count(testReached.length)} that the rest of the lookup does not read (derivation, compound split), so only the model would:`,
    "",
    ...head,
    ...tableFor(testReached),
    "",
    `Validation words (${count(validation.length)}; the order and alignment were chosen on them):`,
    "",
    ...head,
    ...tableFor(validation),
    "",
    "Lexicon words are not the words poems bring: many are rare Arabic and Persian dictionary entries, and names are few. The line counts below are the check on real text.",
    "",
    "## Size",
    "",
    "| | Bytes | brotli | Budget |",
    "|---|--:|--:|--:|",
    `| Shipped model, ${count(built.graphones)} graphones, ${count(built.trigrams)} trigrams | ${count(built.bytes.length)} | ${count(br)} | ${count(G2P_BUDGET)} |`,
    "",
    "## Lines with a guessed word",
    "",
    "Development lines in the improved profile with at least one word only the model reads; without the model none of them is checked. Share that fits some metre when each guess may cost at most this many bits (0: at least 71% likely; 1: 35%; 2: 18%; 3: 9%). The broken set is corrupted verse, where a fit is over-acceptance (BM-ACC-07).",
    "",
    `| Corpus | Lines | ${limits.map(limitName).join(" | ")} |`,
    `|---|--:|${limits.map(() => "--:").join("|")}|`,
    ...lineRows,
    "",
    ...(ghalib
      ? [
          `Ghalib lines in poems with a metre label (Pritchett's, ADR-033): ${count(ghalib.labelled)}. Her metre is among the fits for ${ghalib.hers.map((n, i) => `${pct(n, ghalib.labelled)} (${limitName(limits[i] ?? 0)})`).join(", ")}.`,
          "",
        ]
      : []),
    `A line is *fits* when some metre needs no guess above ${SURE_GUESS} bits, *not sure* when every fit does, and *not checked* when nothing fits: the guesses may all be wrong (R-RNK-040). The limit was chosen on this table, so the shares are not a held-out result.`,
    "",
  ];
  await writeAll(ROOT, new Map([["docs/evidence/unknown-words.md", report.join("\n")]]));
  console.log("wrote docs/evidence/unknown-words.md");
}
