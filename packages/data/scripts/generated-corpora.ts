// SPDX-License-Identifier: GPL-2.0-only
// Builds the generated corpora (WP-QA-03, src/generated/) in both profiles
// and checks them: every tiled line must get its intended metre, and the
// metamorphic variants of the in-metre lines (tiled and development) must keep
// their verdicts (BM-ACC-08).
//
//   bun run --cwd packages/data generated [--per-form N] [--seed S] [--out DIR] [--report]
//
// --out writes, per profile, tiling-<profile>.jsonl and
// corruption-<profile>.jsonl: one line each, with the text and its truth in
// the scoring script's fields (id, unit, metre, broken). --report writes
// docs/evidence/generated-corpora.md; otherwise a summary is printed. Exits
// 1 if a tiled line misses its metre, or a metamorphic check fails. The sets
// are not committed: the same seed rebuilds them.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { createEngine, PROFILES } from "@zihaf/engine";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { readMetreLabels, readTable } from "../src/corpus/index.ts";
import {
  breakVerse,
  islahReport,
  scoreInPoem,
  scoreInSher,
  scoreIslah,
  wordBound,
} from "../src/generated/islah.ts";
import {
  checkMetamorphic,
  checkWrongMarks,
  failureLines,
  metamorphicReport,
  type MetamorphicSource,
} from "../src/generated/metamorphic.ts";
import { closeWordsReport, DOTS, scoreCloseWords, SOUNDS } from "../src/generated/close-words.ts";
import { generate, generatedReport, vocabulary } from "../src/generated/run.ts";
import { izafatReport, scoreIzafat } from "../src/generated/izafat.ts";
import { scoreSplits, splitsReport } from "../src/generated/split-words.ts";
import { trainG2p, trainingWords } from "../src/g2p/index.ts";
import { encodeLexicon, keyReadings, readLexicon } from "../src/lexicon/index.ts";
import { writeAll } from "../src/write.ts";

const ROOT = join(import.meta.dir, "..", "..", "..");
const { values: v } = parseArgs({
  args: process.argv.slice(2),
  options: {
    "per-form": { type: "string", default: "10" },
    seed: { type: "string", default: "zihaf-generated-1" },
    out: { type: "string" },
    report: { type: "boolean" },
  },
  strict: true,
});
const perForm = Number(v["per-form"]);
if (!Number.isInteger(perForm) || perForm < 1) throw new Error(`--per-form ${v["per-form"]}`);

const metres = readMetres(readFileSync(join(ROOT, "data", "catalogue", "metres.tsv"), "utf8"));
const readings = keyReadings(await readLexicon(join(ROOT, "data", "lexicon")));
const lexicon = encodeLexicon(readings).bytes;
const catalogue: unknown = JSON.parse(
  JSON.stringify(
    catalogueArtefact(
      metres,
      readFeet(readFileSync(join(ROOT, "data", "catalogue", "feet.tsv"), "utf8")),
    ),
  ),
);
const engine = createEngine({ lexicon, catalogue });

// Words from the development Ghalib text only: the held-out part is not read (§7).
const ghalib = readTable(
  "ghalib",
  readFileSync(join(ROOT, "data", "corpus", "ghalib.tsv"), "utf8"),
  "ghalib.tsv",
);
const words = ghalib.flatMap((r) => r.text.split(" "));

const runs = PROFILES.map((p) =>
  generate(engine, vocabulary(engine, words, p), metres, p, perForm, v.seed),
);

// Development lines in their poem's metre (Pritchett's labels, ADR-033).
const labels = readMetreLabels(
  readFileSync(join(ROOT, "data", "corpus", "pritchett-ghalib.tsv"), "utf8"),
);
const development: MetamorphicSource[] = ghalib.flatMap((r) => {
  const metre = labels.get(r.poem);
  const lineWords = r.text.split(" ").filter((w) => w !== "");
  return metre === undefined ? [] : [{ id: `${r.poem}:${r.n}`, metre, words: lineWords }];
});
const metamorphic = runs.map((g) =>
  checkMetamorphic(
    engine,
    [
      ...g.tiled.map((t) => ({ id: t.id, metre: t.metre, words: t.words.map((w) => w.text) })),
      ...development,
    ],
    g.profile,
  ),
);

const wrong = checkWrongMarks(engine, development);

if (v.out !== undefined) {
  const jsonl = (xs: readonly object[]): string =>
    xs.map((x) => JSON.stringify(x)).join("\n") + "\n";
  const files = new Map<string, string>();
  for (const g of runs) {
    files.set(
      `tiling-${g.profile}.jsonl`,
      jsonl(g.tiled.map((t) => ({ id: t.id, unit: t.id, metre: t.metre, text: t.text }))),
    );
    files.set(
      `corruption-${g.profile}.jsonl`,
      jsonl(
        g.corrupted.map((c) => ({
          id: c.id,
          unit: c.from,
          metre: c.metre,
          broken: { op: c.op, word: c.word },
          text: c.text,
        })),
      ),
    );
  }
  await writeAll(v.out, files);
}

const commit = (await Bun.$`git -C ${ROOT} rev-parse --short HEAD`.text()).trim();
const vocab = vocabulary(engine, words, "improved");
const broken = runs.find((g) => g.profile === "improved")?.corrupted ?? [];
const verse = breakVerse(
  engine,
  ghalib.flatMap((r) => {
    const metre = labels.get(r.poem);
    return metre === undefined ? [] : [{ id: `${r.poem}:${r.n}`, text: r.text, metre }];
  }),
  metres,
  vocab,
  v.seed,
);
// Each broken line's ID is its own, `poem:n`, and the operation.
const inPoem = verse.map((line) => {
  const own = ghalib.find((r) => line.id === `${r.poem}:${r.n}:${line.op}`);
  const poem = ghalib.filter((r) => r.poem === own?.poem);
  if (!own) throw new Error(`no line ${line.id}`);
  return { line, lines: poem.map((r) => r.text), at: poem.indexOf(own) };
});
// With the guesser, as on the site.
const guessing = createEngine({
  lexicon,
  catalogue,
  g2p: trainG2p(trainingWords(readings)).bytes,
});
const islah = islahReport(
  scoreIslah(engine, broken),
  scoreIslah(engine, verse),
  scoreIslah(guessing, verse),
  wordBound(broken, metres, vocab),
  scoreInPoem(engine, inPoem, metres),
  scoreInSher(engine, inPoem, metres),
);
const familyOf = new Map(metres.map((m) => [m.id, m.family]));
const sound = development.map((l) => ({ id: l.id, text: l.words.join(" "), metre: l.metre }));
const close = closeWordsReport(
  scoreCloseWords(guessing, sound, DOTS, v.seed),
  scoreCloseWords(guessing, sound, SOUNDS, v.seed),
);
const keys = new Set(readings.keys());
const splits = splitsReport(
  scoreSplits(
    guessing,
    (key) => keys.has(key),
    sound.map((l) => ({ text: l.text, family: familyOf.get(l.metre) ?? "" })),
    v.seed,
  ),
);
const izafat = izafatReport(
  scoreIzafat(
    guessing,
    [...Map.groupBy(ghalib, (r) => r.poem)].flatMap(([poem, rows]) => {
      const family = familyOf.get(labels.get(poem) ?? "");
      return family === undefined ? [] : [{ lines: rows.map((r) => r.text), family }];
    }),
    inPoem,
    (id) => familyOf.get(id),
    v.seed,
  ),
);
const report = generatedReport(runs, { seed: v.seed, perForm, commit }, [
  ...islah,
  ...close,
  ...splits,
  ...izafat,
  ...metamorphicReport(metamorphic, wrong),
]);
if (v.report) await Bun.write(join(ROOT, "docs", "evidence", "generated-corpora.md"), report);
for (const g of runs)
  console.log(
    `${g.profile}: vocabulary ${g.vocabulary}; tiled ${g.tiled.filter((t) => t.ok).length} of ${g.tiled.length} with their metre, ${g.untiled.length} forms not tiled; corruptions still in their metre ${g.corrupted.filter((c) => c.accepted).length} of ${g.corrupted.length}`,
  );
for (const m of metamorphic)
  console.log(
    `${m.profile}: metamorphic, ${m.inMetre} lines in their metre, ${m.diacritic} with a diacritic variant; ${m.failures.length} failures`,
  );
console.log([...islah, ...close, ...splits, ...izafat].join("\n"));
const changed = metamorphic.flatMap(failureLines);
for (const line of changed) console.error(`metamorphic failure: ${line}`);
if (runs.some((g) => g.tiled.some((t) => !t.ok)) || changed.length > 0) process.exit(1);
