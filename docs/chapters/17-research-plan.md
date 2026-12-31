# Research plan {#sec-research}

Zihaf is also a research project. This chapter states what it aims to show and how it will measure that. It also says what would count against its claims. The protocol is fixed before the engine is tuned, so the results cannot shape the evaluation. The software chapters say how Zihaf is built; this chapter says what is measured and when.

## Candidate contributions

1. **Exact all-metre matching.** One pass over a lattice of word readings tests every metre at once. A state is keyed by word boundary, syllable offset and carry state, so merging paths stays exact ([§@sec-matcher]). Agreement with a brute-force reference matcher shows it is correct, and work counters measure its cost.
2. **Refusal as a measured property.** Most Urdu scansion tools are judged only on verse they should accept. Zihaf also measures how often broken lines and prose are wrongly accepted (QR-16, BM-ACC-07). The evidence so far shows that existing tools accept much of both ([§@sec-ev-scale]).
3. **An annotated, released test set.** Lines with per-word weights from published scansions, each cited (ADR-036), with an agreement figure between two annotators. Released as data under the terms in C-05 and OQ-01.

A paper may combine these or report one; the choice is made at WP-RES-04.

## Research questions

| ID | Question | Measure | Compared with |
|------------|----------------------------------------------------------------------|--------------------------------|----------------------------------------------|
| RQ1 | How accurately does Zihaf identify the metre and scan each syllable on held-out verse? | BM-ACC-01, BM-ACC-09, BM-ACC-10 | Legacy oracle (parity profile); Aruuz-Nigar [@R23]; urdubahr.com's engine [@R43] |
| RQ2 | How often does it wrongly accept broken lines and prose, at the same acceptance of real verse? | BM-ACC-07 | Same baselines, at each tool's own cutoff |
| RQ3 | How much do learned licence costs, reading priors and the metre prior each contribute? | BM-ACC-01, BM-ACC-09, by ablation | Flat costs; each component removed in turn |
| RQ4 | Does islah with prosodic costs locate the broken word better than unit-cost edit distance? | BM-ACC-05 | Parity profile (legacy Levenshtein) |
| RQ5 | How far do two trained annotators agree on metre and on per-syllable weight? | Cohen's κ on metre; agreement on syllable weights | – |

## Protocol {#sec-research-protocol}

The full protocol is `docs/evidence/eval-protocol.md` (ADR-027). The tag `eval-protocol-v1` freezes it with this chapter and the scoring script before cost learning (WP-ENG-09) starts. Later changes are allowed, but each is logged in that file and listed in the paper with its reason.

| ID | Confirmatory hypothesis | Metric and test set | Compared with |
|------|----------------------------------------------------------------------|--------------------------------|----------------------------------------------|
| H1 | More held-out lines get the right metre family | BM-ACC-01, labelled Ghalib | Legacy oracle |
| H2 | More held-out lines get every syllable right | BM-ACC-09, golden | Legacy oracle |
| H3 | Fewer broken lines accepted, at the same acceptance of real verse | BM-ACC-07 | urdubahr.com's engine at cost ≤ 2 |
| H4 | Less prose accepted, at the same cutoff | BM-ACC-07 | urdubahr.com's engine at cost ≤ 2 |
| H5 | Learned costs beat flat costs on full-line taqti | BM-ACC-09, golden | Improved profile, all costs flat |
| H6 | Islah puts the broken word first more often | BM-ACC-05, poem context | Parity profile (legacy Levenshtein) |

Everything else (other baselines, per-component ablations, ghazal accuracy, reading recall, noise robustness, error analysis) is reported as exploratory.

::: {.steps title="Evaluation protocol"}
1. **Fix the protocol.** WP-RES-01 tags the protocol, this chapter and the scoring script (`eval-protocol-v1`) once ADR-027 is accepted and the script is tested.
2. **Split the data once.** By poem, about 70% development and 30% held-out ([§@sec-corpora]). Costs, cutoffs and every engine or lexicon change use development data only. Every test set is Ghalib. Costs for the claims are learned on all development data; a cross-poet profile, learned without any Ghalib line, is reported as secondary.
3. **Build the test sets without an engine.** Held-out verse and labels; corruptions of every held-out line, not filtered by any engine, with a person's blind check of a sample; prose from Wikipedia articles not used before. Held-out labels are made after the freeze, without seeing any engine's output.
4. **Freeze the systems.** The engine, data and configuration by their hashes, the cutoffs, the baselines by commit, file hash or date. Baselines are run locally and their outputs are not redistributed ([App. @sec-evidence], method).
5. **Run once.** WP-RES-03 runs the scoring script on the held-out part in one scripted run. A bug in the harness found afterwards is fixed and the run repeated; both runs are reported. A bug in Zihaf is fixed for the product, but the paper reports the frozen system.
6. **Report uncertainty.** 95% intervals by paired bootstrap over poems [@R50]; one-sided paired bootstrap tests [@R49] for H1–H6, with Holm's procedure [@R47] at a family-wise 0.05. McNemar's test [@R46] is reported for binary outcomes but decides nothing, because it treats lines in one poem as independent.
7. **Report every outcome.** Each hypothesis has a stated fallback if it fails; no metric, baseline or test set is dropped after the run.
:::

**Agreement study.** A second annotator labels a random sample of at least 100 golden lines without seeing the first annotator's labels or any engine's output (WP-RES-02, OQ-17). Cohen's κ [@R48] is computed on metre family and on syllable weight, on the labels before discussion. Disagreements are then discussed and the resolution recorded. If κ on metre family is below 0.8, RQ1 is also reported on the lines both annotators agree on.

**Reproducibility.** One command reproduces every table from the released data and a pinned engine version. Wherever the licences allow, the paper's artefact is the repository at a tag.

## Threats to validity

| Threat | Mitigation |
|----------------------------------------------|----------------------------------------------------------------------------------|
| Test lines chosen or fixed with an engine's help, so truth inherits its errors | Golden lines are labelled by people from sources; lines that only one engine agrees on are flagged ([§@sec-ev-ghalib]) |
| Tuning on the test set | Hash-listed held-out part; CI blocks reads outside the scheduled run; cutoffs chosen on development data; a change whose evidence is a held-out line is rejected |
| Held-out poems seen before the split | The scale benchmark ran baselines over the whole diwan and informed the coverage pack; disclosed in the paper; no Zihaf cost or cutoff learned from it |
| One poet dominates (Ghalib) | Cross-poet split; more divans before cost learning (@sec-ranking) |
| No expert; labels from published sources | Each label cited; disputed rules and unanswered questions reported, not hidden; agreement study (RQ5) |
| Typing errors in Wikisource text | Kept as realistic input; a cleaned subset is reported separately |
| Baselines change without notice | Versions and dates recorded; outputs kept locally for re-scoring |
| The broken-line set favours one tool's notion of "broken" | The test uses corruptions no engine filtered, with a person's blind check of a sample as the noise floor; the oracle-filtered trusted broken set is for development only (ADR-027) |
| Costs learned partly on the test poet's other poems | Cross-poet profile, learned without Ghalib, reported beside every claim |

## Venues {#sec-research-venues}

The venue is chosen once the date of the held-out run is known (OQ-16). The run needs MS-2 (exact parity) and a learned cost profile, so no 2026 deadline is realistic for results on Zihaf itself.

| Venue | Fit | State as of 6 December 2026 |
|----------------------------------------------|----------------------------------------|----------------------------------------------------------------|
| LaTeCH-CLfL (ACL workshop on literature and cultural heritage) | Strong: computational poetics | 2027 edition at EACL 2027 (Athens, 13 March 2027); submission deadline 15 December 2026. Too early for RQ1–RQ4; the next edition is the likely target. |
| Computational Humanities Research (CHR) | Strong | CHR 2027 (Manchester, 5–8 January 2027) closed on 14 August 2026; next edition expected about a year later. |
| LREC | Good for the released data (contribution 3) | Biennial; no 2027 edition; next in 2028. |
| WILDRE (South Asian languages) | Good | No 2027 call found yet. |

Venue dates were reported by the maintainer on 6 December 2026 and are [Unverified]{.badge} until checked on the venues' own calls.

## Schedule against milestones

| Work package | Starts | Must finish before |
|--------------------------|------------------------------|--------------------------------------------|
| WP-RES-01 protocol | Done 11 December 2026 (#45) | WP-ENG-09 cost learning |
| WP-RES-02 agreement | When OQ-17 is answered | WP-RES-03 |
| WP-RES-03 evaluation run | After MS-2 and the first learned profile | The chosen venue's deadline |
| WP-RES-04 paper | Alongside RES-03 | – |
