# Research plan {#sec-research}

Zihaf is also a research project. This chapter states what it aims to show and how it will measure that. It also says what would count against its claims. The protocol is fixed before the engine is tuned, so the results cannot shape the evaluation. The software chapters say how Zihaf is built; this chapter says what is measured and when.

## Candidate contributions

1. **Exact all-metre matching.** One pass over a lattice of word readings tests every metre at once. A state is keyed by word boundary, syllable offset and carry state, so merging paths stays exact ([§@sec-matcher]). Agreement with a brute-force reference matcher shows it is correct, and work counters measure its cost.
2. **Refusal as a measured property.** Most Urdu scansion tools are judged only on verse they should accept. Zihaf also measures how often broken lines and prose are wrongly accepted (QR-16, BM-ACC-07). The evidence so far shows that existing tools accept much of both ([§@sec-ev-scale]).
3. **An annotated, released test set.** Expert-reviewed lines with per-word weights, with an agreement figure between two annotators. Released as data under the terms in C-05 and OQ-01.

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

::: {.steps title="Evaluation protocol"}
1. **Fix the protocol.** Before cost learning (WP-ENG-09) starts, WP-RES-01 tags this chapter and the scoring script in git (`eval-protocol-v1`). Later changes are allowed, but each one is listed in the paper with its reason.
2. **Split the data once.** The golden corpus and labelled divans are split by poem into development (about 70%) and held-out test (about 30%) ([§@sec-corpora]). Costs are learned on one poet and tested on another, as in [§@sec-ranking].
3. **Freeze the systems.** Each system is recorded by version or date: the engine, data and configuration by their hashes, the baselines by commit or access date. Baselines are run locally and their outputs are not redistributed (App. F, method).
4. **Run once.** WP-RES-03 runs the scoring script on the held-out test part in one scripted run. A bug found afterwards is fixed and the run repeated, and both runs are reported.
5. **Report uncertainty.** For accuracy, 95% confidence intervals by paired bootstrap over poems; for paired comparisons between systems, McNemar's test on the same lines.
:::

**Agreement study.** A second annotator labels a random sample of at least 100 golden lines without seeing the first annotator's labels or any engine's output (WP-RES-02, OQ-17). Disagreements are discussed and the resolution recorded, but κ is computed on the labels before discussion.

**Reproducibility.** One command reproduces every table from the released data and a pinned engine version. Wherever the licences allow, the paper's artefact is the repository at a tag.

## Threats to validity

| Threat | Mitigation |
|----------------------------------------------|----------------------------------------------------------------------------------|
| Test lines chosen or fixed with an engine's help, so truth inherits its errors | Golden lines are labelled by people from sources; lines that only one engine agrees on are flagged ([§@sec-ev-ghalib]) |
| Tuning on the test set | Hash-listed held-out part; CI blocks reads outside the scheduled run |
| One poet dominates (Ghalib) | Cross-poet split; more divans before cost learning (@sec-ranking) |
| One expert | Agreement study (RQ5); disputed rules reported, not hidden |
| Typing errors in Wikisource text | Kept as realistic input; a cleaned subset is reported separately |
| Baselines change without notice | Versions and dates recorded; outputs kept locally for re-scoring |
| The broken-line set favours one tool's notion of "broken" | Trusted broken set uses lines every tested engine rejects plus a sample checked by a person ([§@sec-corpora]) |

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
| WP-RES-01 protocol | Now (MS-0) | WP-ENG-09 cost learning |
| WP-RES-02 agreement | When the expert and a second annotator are named | WP-RES-03 |
| WP-RES-03 evaluation run | After MS-2 and the first learned profile | The chosen venue's deadline |
| WP-RES-04 paper | Alongside RES-03 | – |
