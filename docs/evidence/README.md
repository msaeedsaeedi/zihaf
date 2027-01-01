# Evidence

Material behind the Evidence appendix of the architecture document (`docs/appendices/f-evidence.md`), kept so anyone can check or rerun it. It is not part of the PDF.

| File | What it is |
|---|---|
| `r4-testset.json` | 50 test lines, each with an `id`, a category `cat` (`clean`, `tricky-*`, `noise-*`, `broken-*`, and non-verse cases such as `prose` and `numbers`), the text, the expected metre family `meter` and its source `src`. Expected metres were set by the maintainer and are **not yet checked against a cited source** (ADR-036). |
| `taqti-org-spot-check.md`, `taqti-org-sheet.tsv` | Protocol and blank sheet for a by-hand check of taqti.org on the 50 lines. **Not run**: the maintainer must first read the tool's terms and agree (C-07, issue #168). |
| `expert-questions.md` | The open prosody questions, written for an expert and now to be answered from published sources (ADR-036, #183), with the handbook's answers marked as provisional defaults. |
| `prosody-answers.md` | The answers to those questions from published work (WP-QA-07, #183), each with its outcome, the page cited and what it means for the rules. Parts A to C are complete. |
| `plural-rows.md` | The 124 plurals in وں of #280, whose 2015 weight differs from the singular's: which are corrected, right or not settled, each with its source. |
| `singular-rows.md` | The singulars of #305 whose 2015 row is wrong, or was doubted: corrected by rule, by a row, or right, each with its source. |
| `open-words.md` | The words of #239 that the 2015 rows and the sources weigh otherwise: corrected by a row, given a second weight, or not settled, each with its sources. |
| `tools/ub_load.mjs`, `tools/ub_run.mjs` | Run urdubahr.com's engine locally over a corpus (the engine file itself is not included; see the comment in `ub_load.mjs`). |
| `eval-protocol.md` | The pre-registered evaluation protocol (WP-RES-01, ADR-027): hypotheses, test sets, systems, metrics, cutoffs, statistics, procedure and what is reported if a claim fails. Frozen by the tag `eval-protocol-v1`; later changes go in its change log. |
| `second-look-audit.md` | Second-look audit of 11 Dec 2026: rule examples rerun on the oracle, closed issues checked against their acceptance criteria, rule status against code and tests, requirements against work packages; each finding with its fix or issue. Hand-written. |
| `oracle-validation.md` | Oracle validation report (WP-ORC-02): the stored Ghalib ghazals and the spot-check set, with each difference explained. Regenerate with `bun run --cwd tools/oracle validate`. |
| `weights-parity.md` | Weight parity report (WP-ENG-03): the port of legacy `assignCode` and the unknown-word guesswork against the oracle, and L-12 on the lexicon. Regenerate with `bun run --cwd tools/oracle parity:weights`. |
| `benchmark.md` | Benchmark suite (WP-QA-02, ADR-028): acceptance on development verse and the broken set, metre accuracy on Ghalib's labelled development lines (ADR-033), agreement with legacy, work counters, time per line and artefact sizes, per variant, with the commit. Regenerate with `bun run zihaf-dev bench --report`. |
| `benchmark-ghalib-misses.tsv` | The labelled development lines that a variant of the benchmark gets wrong or cannot match, for a person to check: the text (`line`, `text`), Pritchett's metre for the ghazal (`label`, its Urdu name and pattern), what each variant found (`right`, `no match`, or `wrong:` and the metres) and her page. Written with `benchmark.md`, so notes go elsewhere. A typing error in the text is corrected through `data/corpus/corrections.tsv` (ADR-030); the label stands (ADR-033). |
| `browser-performance.md` | Browser checks (WP-QA-04): first and repeat visit to the first result and keystroke to result in headless Chrome, and the built site's sizes, against QR-03, QR-05, QR-06 and QR-15. Regenerate with `bun run --cwd apps/web perf --report` after `bun run build`. |
| `ui-audit.md` | Audit of the site before the redesign (#142): the poet's three jobs walked through, findings by severity, and WCAG 2.2 AA |
| `ui-measures.md` | Measures of the writing view (#142): how often a result changes while a misra is typed, where the verse starts, tab stops, target sizes, cut-off misras, axe. Regenerate with `bun run --cwd apps/web ui --report` |
| `island-size.md` | React against Preact for one small island (ADR-043): the code and the sizes |
| `lexicon-artefact.md` | Lexicon artefact (WP-ENG-02): its size (the minimal automaton against a plain trie, raw, gzip and brotli, against QR-06) and its lookups against the oracle, each difference with its cause. Regenerate with `bun run --cwd packages/data report:lexicon`. |
| `cost.md` | What the services cost, as read from the bill (QR-09, #112). Written by the maintainer before launch and at each release |
| `golden-pilot.md` | The golden pilot (WP-QA-06, #116, ADR-040): 20 lines copied from *Bahr-ul-Fasahat*, how accurately, at what cost, and what follows for golden v0 |
| `golden-v0.md` | Golden v0 (WP-QA-06, #116, ADR-040): how its lines are chosen and copied from *Bahr-ul-Fasahat*, which metres and rules they cover, what is not taken and why, and the copying accuracy |
| `golden-pilot-scan.md` | The engine on those 20 lines, both profiles (BM-ACC-01, -09, -10) |
| `typed-heh.md` | Text from an Arabic keyboard (R-NRM-013, #110): the development lines retyped with ه for ہ and ھ, with the rule on and off |
| `unknown-words.md` | Unknown-word model (WP-ENG-10, ADR-009): accuracy on words it has not seen against legacy's guesswork (BM-ACC-04), its size, and what its guesses do to development lines. Regenerate with `bun run --cwd packages/data report:g2p`. |
| `free-verse.md` | Free verse (R-POEM-030, ADR-035): what the engine finds in 46 nazms by Miraji and Khalid, and how often prose, mixed verse and poems in a metre are taken for free verse. Regenerate with `bun run --cwd tools/corpus report:free-verse --report`; the nazms are fetched from Wikisource at pinned revisions and not committed. |
| `toolchain-spike/` | Throwaway workspace from the toolchain spike (WP-OPS-04): TypeScript 7, Bun, Oxlint, Oxfmt, Astro 7, Preact and Zod together; findings in its README. |

**Rerunning the scale benchmark** (Evidence appendix, "Benchmark at scale"). The one-off Python scripts that produced it (fetching Ghalib and prose, making the broken lines, scoring, comparing, the cutoff sweep, lexicon statistics) were removed on 11 December 2026 with the repository's other shell and Python scripts (ADR-032). They are kept in git at commit `7f0c65a` (`git show 7f0c65a:docs/evidence/tools/<name>.py`), which is the code that produced the published numbers. The urdubahr.com runner stays (`tools/ub_load.mjs`, `tools/ub_run.mjs`), as the evaluation protocol uses it: `node tools/ub_run.mjs ub_engine.js CORPUS.json OUT.jsonl`. Aruuz-Nigar was run through its Python API (`Scansion`, `match_line_to_meters`); that runner was never committed, because it imports GPL-3.0 code.

Wikipedia text is CC BY-SA and is used here for private evaluation only; it is not committed. Engine outputs and lexicon-derived files are not committed: they embed third-party data.

The full research notes (4–5 December 2026) are kept at the git tag `research-notes-2026-12`.
