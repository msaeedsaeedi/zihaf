# Evidence {#sec-evidence}

The design choices that cite this appendix rest on a short research phase (4–5 December 2026). This appendix says what was read or run, how, and how far each result can be trusted. The test set, the scripts and the open prosody questions are in `docs/evidence/`, so anyone can rerun the checks.

::: {.keybox title="How much to trust these numbers"}
The tool tests in [§@sec-ev-tools] are **small spot checks**: one run per tool, by hand, on 50 lines or fewer, on the dates given. The benchmark in [§@sec-ev-scale] is larger (thousands of lines) but still has no cited labels. The expected metres in the test set were set by the maintainer and are not yet checked against a cited source (ADR-036). A difference of one or two lines between tools is noise. Use these results to see **what kinds of failure exist**, not to rank the tools. Web tools change without notice. Nothing here measures Zihaf.
:::

## Prior work read in full {#sec-ev-papers}

| Source | What it is | What it showed | Used in |
|----|------|--------------|----|
| Tiryaki [@R37] | Ottoman Turkish scansion: a lattice of word readings, metre templates as HMMs, costs learned by EM from metre-only labels | Metre per poem is easy (~99% for all systems); **full-line accuracy is the hard part** (77.6%). Ablations: flat reading priors drop it to 28.4%; vowelled input raises it to 90.6%. Learning edit costs together with licence costs collapsed training | Ranking costs (ADR-008), reading priors, diacritic hints |
| Pritchett and Khaliq [@R1] | The practical handbook of Urdu metre | The rules, closed word lists, 37 metres covering "something like 95%" of usage, Hindi metre model, rubai forms, a checklist for lines that don't fit, column voting for flexible syllables | Rules, catalogue checks, provisional answers to the open questions |
| Kurt and Kara [@R38] | Rule-based Ottoman scansion with a flaw taxonomy | Separates accepted variants from flaws. All 9 metre errors on 340 poems were one pair that differs by a free foot swap | Metre families, three-level output |
| Abbas and Asif [@R39] | Punjabi (Gurmukhi) Arud, rules from Pritchett | 37 metres as regular expressions with a flexible-weight class; no extra final short in metre #26 | Per-metre extra-short flag |
| UPMVM [@R40] | Urdu, rule-based, one DFA per metre | 94.6 F1 on 9 common metres, 500 verses, level with the legacy engine (94.4). Expands every flexible syllable (2^n) | Confirms bit-parallel matching; shows the gains are not in common metres |
| Chandojñānam [@R41] | Sanskrit metre with fuzzy matching | Nearest metre by unit-cost edit distance, hints as syllable edits | Weighted islah instead of unit costs |

## Tool spot checks {#sec-ev-tools}

**Test set.** `docs/evidence/r4-testset.json`, 50 lines in five groups: 15 clean lines (Ghalib, Iqbal), 10 tricky lines (izafat, ataf, Hindi metre, shortening), 5 with web noise (a missing space, a misplaced mark, Arabic letters, ZWNJ), 15 deliberately broken lines, and 5 inputs that are not verse. Metres are scored at family level.

**Runs.** Aruuz-Nigar [@R23] locally as a black box (its code is GPL-3.0 and was not read into Zihaf). Rekhta Taqti [@R22] and arooz.org [@R42] in the browser, one line per check, once, on 4 December 2026, after the maintainer read their terms (C-07 still forbids automated querying by the product and CI). urdubahr.com [@R43] on 16 of the lines, on 4 December 2026.

taqti.org [@R51], found on 16 December 2026, was read but not run. A hand check on the same 50 lines is prepared in `docs/evidence/taqti-org-spot-check.md` and needs the maintainer to read its terms and agree first (C-07, issue #168); the table below has no column for it.

| | arooz.org | Rekhta | Aruuz-Nigar | urdubahr.com |
|----|---:|---:|---:|---:|
| Clean and tricky lines with the expected metre (of 25) | 23 | 22 | 21 | not run on all |
| Mir's Hindi metre (of 2) | 0 | 0 | 1 | 2 |
| Broken lines accepted (lower is better) | 3 of 15 | 10 of 15 | 7 of 15 | 3 of 7 |
| Non-verse accepted (lower is better) | 1 of 5 | 4 of 5 | 2 of 5 | 0 of 2 |
| Says when it is unsure | yes | no | no | yes |

urdubahr.com was checked by hand on 7 of the broken lines. Its engine, run later on all 15 ([§@sec-ev-scale]), accepts 10 of them at the site's own cutoff.

What the checks suggest, with the sample sizes in mind:

- **Clean, common lines are handled well by every tool.** This agrees with UPMVM's result. It is not where Zihaf can add much.
- **Accepting broken input is the common failure.** Broken lines and prose were accepted through rare metres, unnamed foot sequences or the Hindi family. With about 300 metres, a random line often fits one. This motivates the metre prior and the "not sure" result.
- **A metre guessed from one broken line is unreliable.** arooz.org's nearest metre was wrong for 9 of 10 broken lines; Aruuz-Nigar's nearest metre tied with 2–8 others. This motivates diagnosing against the poem's metre.
- **Mir's Hindi metre:** of the first three tools, none passed both lines, and one accepted prose as Hindi metre. urdubahr.com, built on the handbook's model, passed both lines and hedged ("one line proves little"). This is why Hindi metre is a Must with negative tests (FR-TAQ-09).
- **Small input problems break clean lines:** a joined word (ہےکس), a misplaced zer, Arabic ي/ه, an unmarked izafat (دل ناداں).
- **Tools disagree on spelling variants** such as ایک read as اک. The published sources disagree too: the handbook calls it a misspelling, Thiesen says it is occasionally found (A6, `docs/evidence/prosody-answers.md`).

## Real text: Ghalib's diwan {#sec-ev-ghalib}

**Run.** Aruuz-Nigar over Ghalib's Urdu ghazals from Urdu Wikisource [@R44] (public domain; typing errors kept as realistic input): 3,261 lines in 273 ghazals, 4 December 2026. Scripts: `fetch_ghalib.py`, `r5_analyse.py`, `lexicon_stats.py`, removed from the tree on 11 December 2026 and kept in git at commit `7f0c65a` (`docs/evidence/tools/`). The engine's raw output is not committed (it embeds lexicon data).

| Measure | Result |
|------------|---:|
| Lines with at least one exact metre | 82.1% |
| Matched lines that fit more than one metre | 38.7% |
| Lines that fit their poem's dominant metre family | 75.6% |
| Poems with a clear dominant metre family | 108 of 273 |
| Lines fitting no metre | 584 (17.9%) |
| …of which contain a guessed (not in lexicon) word | 76% |
| Tokens guessed by letter-count heuristics | 9.2% (1,133 distinct spellings) |
| Lines with at least one guessed word | 53.8% |

What it shows:

- **The lexicon gap causes most failures.** The guessed words are common: ں spellings of ن words (خوں، جاں), verb forms (چاہیے، سمجھتے), and 166 tokens spelt with the composed letter ۓ that the lexicon writes as ئے.
- **Self-training is possible but small.** Clear poems give 880 lines that fit their poem's metre in exactly one way (526 with every word in the lexicon). These lines are correct **relative to Aruuz-Nigar's lexicon and rules**. They suit learning costs and regression tests, not comparing tools: Aruuz-Nigar scores 100% on them by construction.
- The family grouping in the analysis is a rough stand-in (it drops ending names), not the catalogue's families.

## Benchmark at scale {#sec-ev-scale}

**Question.** How often do existing engines accept genuine verse, and how often do they accept input that isn't verse? Spot checks of 15 broken lines can't say; this run uses thousands.

**Inputs** (5 December 2026):

- **Verse:** Ghalib's diwan from Wikisource, 3,260 lines.
- **Broken lines:** 1,000 Ghalib lines with one word dropped, added or replaced (`make_broken.py`, fixed seed; in git at `7f0c65a`).
- **Prose:** 1,000 sentences of 6–14 words from 40 large Urdu Wikipedia articles (`fetch_prose.py`, in git at `7f0c65a`).

**Engines:**

- **urdubahr.com:** its scansion engine, which runs entirely in the page, run locally in an isolated context (`ub_run.mjs`). Its code states no licence, so it was only run, never copied into Zihaf or committed.
- **Aruuz-Nigar:** run through its Python API. It takes about 3 s per line on input that doesn't fit, so it ran on the first 300 broken lines and 300 prose sentences; its verse figures come from the full diwan run in [§@sec-ev-ghalib].

| | urdubahr, site cutoff (cost ≤ 5) | urdubahr, cost ≤ 2 | Aruuz-Nigar |
|----|---:|---:|---:|
| Ghalib lines accepted | 93.9% | 88.0% | 82.1% |
| Broken lines accepted (lower is better) | 63.9% | 27.5% | 36.0% |
| Prose accepted (lower is better) | 34.1% | 10.7% | 11.0% |
| Broken lines accepted in the poem's own metre | 15.4% | – | 6.3% |
| Median time per line | 3.8 ms (Node) | 3.8 ms | 267 ms (CPython) |

**What it shows:**

- **urdubahr's engine is sound.** At a stricter cutoff (cost ≤ 2) it accepts more verse than Aruuz-Nigar while accepting fewer broken lines and as little prose. At the site's own cutoff it is lenient: it calls a third of the prose verse. Of the 341 prose sentences it accepts, 195 fit only its Hindi-metre matcher; without Hindi metre the figure is 15.5%.
- **No single-line verdict is reliable.** Even at the stricter cutoff, more than a quarter of the broken lines fit some metre. Measured against the poem's own metre, only 6–15% get through. This is the main evidence for diagnosing against the poem's or a pinned metre and for the *not sure* level ([§@sec-ranking], [§@sec-islah]).
- **The bar for Zihaf:** on these inputs, beat urdubahr at cost ≤ 2 on all three rates at once (QR-16).

**Limits:**

- *Accepted* means some metre fit. Nothing here is checked against cited labels, so it is not accuracy.
- Ghalib is partly in-sample for urdubahr: its izafat model states it was trained on Ghalib and Mir.
- A few "broken" lines may still scan, for example when a replacement word happens to have the same weight. Both engines faced the same lines.
- The prose is encyclopaedic and rich in names, so it is harder than everyday sentences.
- Aruuz-Nigar's broken and prose rates rest on 300 inputs each, so they are accurate to a few percentage points.
- urdubahr's engine crashed on 12 Ghalib lines with stray punctuation; they count as not accepted.

## Legacy lexicon {#sec-ev-lexicon}

The legacy lexicon as shipped with Aruuz-Nigar: 79,943 base rows, 12,361 plurals, 3,206 variants, 838 exceptions. About 70% of base rows carry a language-of-origin label. 22.7% of Ghalib's tokens have more than one candidate weight.

## What changed in this document {#sec-ev-changes}

| Change | Where | Evidence |
|---------------|------|------|
| No generative models in the engine or data path (C-08); Urdu script only (C-09) | [Ch. @sec-requirements] | maintainer decision; spot checks |
| Joined-word split, ۓ folding, stray-mark removal | [§@sec-normalise] | spot checks; Ghalib run |
| Reading priors and a metre prior as learned costs; learning protocol | [§@sec-ranking], ADR-008 | Tiryaki; spot checks |
| Metre families; per-metre extra short; catalogue sanity checks | [§@sec-compile] | Kurt and Kara; UPMVM; handbook; Abbas and Asif |
| Hindi metre as a Must, with prose as a negative test | FR-TAQ-09 | spot checks; urdubahr.com; handbook |
| Islah against the poem's or a pinned metre; honest ties | [§@sec-islah] | spot checks; Chandojñānam |
| Lexicon origin, reading prior, reserved rime key; coverage pack | [Ch. @sec-data], ADR-006 | Ghalib run; lexicon |
| Result levels including "not sure"; taqti grid | [Ch. @sec-interfaces] | arooz.org and urdubahr.com interfaces |
| Over-acceptance, noise and family-level benchmarks; the QR-16 bar | [Ch. @sec-verification], QR-16 | spot checks; benchmark at scale |
| Diagnosis against the poem's or a pinned metre | [§@sec-islah] | benchmark at scale |
| Roman input, a known-line index and social features out of scope | ADR-023 | maintainer decision |

## Open items

The open prosody questions (licence costs, word weights, metre frequency classes, the Hindi metre boundary, the broken test lines) are in `docs/evidence/expert-questions.md` and are answered from published, cited work (ADR-036, #183). Where the handbook answers them, its answer is used as a provisional default and marked so. Of the 25 clean and tricky lines, 18 have a published metre; the other seven expected metres are unverified (C4).
