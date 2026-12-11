# Evidence

Material behind the Evidence appendix of the architecture document (`docs/appendices/f-evidence.md`), kept so anyone can check or rerun it. It is not part of the PDF.

| File | What it is |
|---|---|
| `r4-testset.json` | 50 test lines, each with an `id`, a category `cat` (`clean`, `tricky-*`, `noise-*`, `broken-*`, and non-verse cases such as `prose` and `numbers`), the text, the expected metre family `meter` and its source `src`. Expected metres were set by the maintainer and are **not yet checked by an expert**. |
| `expert-questions.md` | Questions for the prosody expert, with the handbook's answers marked as provisional defaults. |
| `tools/fetch_ghalib.py` | Downloads Ghalib's Urdu ghazals from Urdu Wikisource (public domain). |
| `tools/r4_score.py` | Scores an engine's JSONL output on the test set at metre-family level. |
| `tools/r5_analyse.py` | Ambiguity and self-training numbers from an engine's JSONL over a corpus (`--family` groups metre names roughly). |
| `tools/lexicon_stats.py` | Lexicon coverage, homographs and origin labels over a corpus. |
| `tools/make_broken.py` | Makes broken lines from a corpus: one word dropped, added or replaced, fixed seed. |
| `tools/fetch_prose.py` | Urdu prose sentences from the full text of 40 large Urdu Wikipedia articles. |
| `tools/ub_load.mjs`, `tools/ub_run.mjs` | Run urdubahr.com's engine locally over a corpus (the engine file itself is not included; see the comment in `ub_load.mjs`). |
| `tools/compare.py`, `tools/sweep.py` | Compare two engines on verse, broken lines and prose; sweep urdubahr's acceptance cutoff. |
| `eval-protocol.md` | The pre-registered evaluation protocol (WP-RES-01, ADR-027): hypotheses, test sets, systems, metrics, cutoffs, statistics, procedure and what is reported if a claim fails. Frozen by the tag `eval-protocol-v1`; later changes go in its change log. |
| `second-look-audit.md` | Second-look audit of 11 Dec 2026: rule examples rerun on the oracle, closed issues checked against their acceptance criteria, rule status against code and tests, requirements against work packages; each finding with its fix or issue. Hand-written. |
| `oracle-validation.md` | Oracle validation report (WP-ORC-02): the stored Ghalib ghazals and the spot-check set, with each difference explained. Regenerate with `python3 -I tools/oracle/validate.py`. |
| `weights-parity.md` | Weight parity report (WP-ENG-03): the port of legacy `assignCode` and the unknown-word guesswork against the oracle, and L-12 on the lexicon. Regenerate with `bun packages/data/scripts/weights-parity.ts`. |
| `benchmark.md` | Benchmark suite (WP-QA-02, ADR-028): acceptance on development verse and the broken set, agreement with legacy, work counters, time per line and artefact sizes, per variant, with the commit. Regenerate with `bun run zihaf bench --report`. |
| `lexicon-artefact.md` | Lexicon artefact (WP-ENG-02): its size (the minimal automaton against a plain trie, raw, gzip and brotli, against QR-06) and its lookups against the oracle, each difference with its cause. Regenerate with `bun packages/data/scripts/build-lexicon.ts --report`. |
| `toolchain-spike/` | Throwaway workspace from the toolchain spike (WP-OPS-04): TypeScript 7, Bun, Oxlint, Oxfmt, Astro 7, Preact and Zod together; findings in its README. |

**Rerunning the scale benchmark** (Evidence appendix, "Benchmark at scale"):

1. `python3 -I tools/fetch_ghalib.py WORK` → `WORK/ghalib.json`.
2. `python3 -I tools/make_broken.py WORK/ghalib.json WORK/broken.json 1000` and `python3 -I tools/fetch_prose.py WORK/prose.json 1000`.
3. `node tools/ub_run.mjs ub_engine.js CORPUS.json OUT.jsonl` for each corpus (outputs `ub_ghalib.jsonl`, `ub_broken.jsonl`, `ub_prose.jsonl`).
4. Aruuz-Nigar through its Python API (`Scansion`, `match_line_to_meters`), one JSONL line per input with its exact matches (`nigar_broken.jsonl`, `nigar_prose.jsonl`, and the Ghalib file). The runner is not committed because it imports GPL-3.0 code.
5. `python3 -I tools/compare.py WORK GHALIB_NIGAR.jsonl` and `python3 -I tools/sweep.py WORK`.

Wikipedia text is CC BY-SA and is used here for private evaluation only; it is not committed.

The scripts are plain Python 3 with no dependencies. Run them with `python3 -I`. Engine outputs and lexicon-derived files are not committed: they embed third-party data.

The full research notes (4–5 December 2026) are kept at the git tag `research-notes-2026-12`.
