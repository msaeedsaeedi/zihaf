# Evaluation protocol v1

Pre-registered evaluation protocol for the research track (WP-RES-01, ADR-027). Chapter 17 of the architecture document summarises it; this file is the full text. Tag `eval-protocol-v1` freezes this file, Chapter 17 and the scoring script. After the tag, every change is added to the change log at the end with its date and reason, and the paper lists each one.

The protocol fixes what is measured, on which data, against which systems, with which statistics, and what the paper says if a claim fails. It is fixed before cost learning (WP-ENG-09) starts, so no result can shape it.

**State.** Accepted by the maintainer, 10 December 2026 (ADR-027); label source of T-labelled and T-golden changed by the maintainer, 11 December 2026 (ADR-029), of T-labelled again, 16 December 2026 (ADR-033), and of T-golden again, 17 December 2026 (ADR-036). Scoring script built and tested, 11 December 2026 (§10). Tagged `eval-protocol-v1` the same day, on the commit that merged it (#45); later changes are in the change log.

## 1. Claims and hypotheses

The research questions are those of Chapter 17. Each confirmatory hypothesis below has a direction, a metric, a data set and a comparison. Everything else the paper reports is exploratory and is labelled so.

| ID | RQ | Hypothesis | Metric | Data | Compared with |
|---|---|---|---|---|---|
| H1 | RQ1 | The improved profile identifies the metre of more held-out lines than the 2015 engine. | BM-ACC-01, family level | T-labelled | Legacy oracle |
| H2 | RQ1 | The improved profile gets every syllable right on more held-out lines than the 2015 engine. | BM-ACC-09 | T-golden | Legacy oracle |
| H3 | RQ2 | At the same acceptance of real verse, Zihaf accepts fewer broken lines than urdubahr.com's engine at cost ≤ 2. | BM-ACC-07, broken | T-verse, T-broken | urdubahr.com at cost ≤ 2 |
| H4 | RQ2 | At the same cutoff as H3, Zihaf accepts less prose than urdubahr.com's engine at cost ≤ 2. | BM-ACC-07, prose | T-prose | urdubahr.com at cost ≤ 2 |
| H5 | RQ3 | Learned costs get every syllable right on more held-out lines than flat costs. | BM-ACC-09 | T-golden | Improved profile with all costs flat |
| H6 | RQ4 | Islah with prosodic costs puts the broken word first more often than unit-cost edit distance. | BM-ACC-05, word rank 1, poem context | T-broken | Parity profile (legacy Levenshtein) |

RQ5 (annotator agreement) is a measurement, not a hypothesis; §6 says how it is computed and how it is used.

H3 is a joint claim: Zihaf's broken-line acceptance is lower, *and* its verse acceptance is not lower than the baseline's by more than 1 percentage point. Both parts must hold.

The QR-16 bar (Chapter 4) was set from the scale benchmark, which ran the baselines over the whole diwan, held-out poems included (§8). QR-16 is a product requirement and is checked on its own inputs. H3 and H4 are the research claims and are tested only on the held-out sets below.

## 2. Data

### 2.1 Development and held-out test

The split is the one built in WP-DAT-05 (`data/corpus/README.md`, "Split"): by poem, by a salted hash of the poem ID, about 70% development and 30% held-out, with the poems that hold a spot-check line kept in development. Only the fetch script and the data lint open the held-out part. A test fails if other code names it, and the data lint fails if a held-out line appears in another corpus (L-34).

Development data may be used for anything: building, debugging, cost learning, choosing cutoffs and looking at errors. Held-out data is used once, by the evaluation run (§7).

### 2.2 Test sets

| Name | Content | Truth | Built |
|---|---|---|---|
| T-verse | Every line of the held-out Ghalib poems. | – (acceptance only) | Exists (WP-DAT-05). |
| T-labelled | The lines of T-verse in poems matched to one of Pritchett's ghazals, with the poem's metre as each line's label. | Metre per poem, published by Pritchett [R2] (ADR-033). | At the evaluation run, after the freeze: WP-RES-03 matches the held-out poems by first verse, with `matchEntry` as for the development poems. |
| T-golden | The held-out part of the golden corpus. | Metre and per-word weights, copied from published worked scansions, each with its page (ADR-036). | WP-QA-06. |
| T-broken | One corruption of each T-verse line, made by the broken-set generator's operations (drop, add or replace one word; a replacement differs by at least two letters) with the seed string `zihaf-eval-1`. **No engine filters it.** | Broken word and poem metre known by construction. | At the evaluation run. |
| T-prose | Prose sentences of 6–14 words from Urdu Wikipedia articles with pinned revisions, none of them among the 40 articles of the scale benchmark, split 70/30 by article with the same hash rule. | Not verse. | Before the freeze (§7). |

**Why T-broken is not engine-filtered.** The trusted broken set in `data/corpus/broken.tsv` keeps only corruptions the legacy oracle rejects. On that set the oracle's over-acceptance is zero by construction, and any tool that agrees with the oracle looks good. It remains a development set. For the test, every corruption counts, and a person checks a random sample of 100 T-broken lines (seed `zihaf-eval-1-check`) without seeing any engine's output: does the line still scan in the poem's metre? The paper reports that share next to every T-broken rate, as the rate's noise floor.

**Labels are made blind.** T-labelled's labels were published without any engine's output; they are joined to the held-out poems after the systems are frozen (§7). T-golden's labels are entered and reviewed after the freeze and without any engine's output on those lines. A held-out line found to be mistyped stays as it is (Wikisource's typing errors are realistic input, Chapter 17); a line the maintainer finds not to be verse is excluded before the run, with the reason recorded.

### 2.3 Training data and cross-poet testing

Costs are learned (WP-ENG-09, Chapter 6, "Ranking") from development Ghalib lines with their labels, and by self-training on other poets' diwans: only poems with a clear dominant metre, only lines whose words are all in the lexicon (Chapter 6, "Learning protocol"). Self-trained metres come from an engine, so they may train costs but are never test truth (C-08 applies to labels in the same way).

Every test set is Ghalib. Two cost profiles are therefore evaluated:

- **Improved profile** (the system of H1–H6): costs learned on all development data, Ghalib included. Held-out poems are unseen, but the poet is not.
- **Cross-poet profile** (secondary, exploratory): the same learning without any Ghalib line, tested on the same held-out sets. The difference between the two shows how much the improved profile owes to having seen Ghalib.

A second labelled divan, if one exists before the freeze, is added as a further held-out set, also secondary.

## 3. Systems

| System | What runs | Recorded |
|---|---|---|
| Zihaf, improved profile | Engine with learned costs (WP-ENG-09). | Engine commit; lexicon, catalogue, costs and configuration hashes. |
| Zihaf, ablations | The improved profile with one cost kind flat: licence costs, reading priors, metre prior; and with all three flat. | As above, plus the switch. |
| Zihaf, cross-poet profile | Costs learned without any Ghalib line (§2.3). | As above. |
| Zihaf, parity profile | All costs zero, legacy tie order; legacy Levenshtein islah. | As above. |
| Legacy oracle | The 2015 engine run unchanged (`tools/oracle/`), mode `exact`. | Oracle build string (for example `aruuz@058fcd6+driver@3`). |
| Aruuz-Nigar [@R23] | Run locally as a black box through its Python API. | Repository commit and run date. |
| urdubahr.com's engine [@R43] | The in-page engine run locally (`docs/evidence/tools/ub_run.mjs`), at cost ≤ 2 and at the site's cutoff (cost ≤ 5). | SHA-256 of the engine file and the date it was saved. |
| Majority metre | The most frequent metre family among development labels, for every line. | The family. |

Rekhta Taqti and arooz.org are not part of the evaluation: they can be compared only by hand on small samples (C-07). Baseline outputs are kept locally for re-scoring and are not redistributed (Evidence appendix, method).

The parity profile agrees with the oracle at MS-2 or every difference is classified. The paper therefore reports the oracle, and the parity profile only where its result differs.

## 4. Metrics

All metrics are computed by the scoring script from one output file per system and test set. A system that gives no answer, crashes or times out on a line scores that line as wrong (or, for over-acceptance, as not accepted). The count of such lines is reported per system.

**BM-ACC-01, line top-1 metre.** A line is correct if the system's first-ranked metre is in the label's metre family (catalogue families, Chapter 6). Systems that return several metres without a rank, or a tie at the top, get partial credit: the share of the tied metres that are in the label's family. Exact-metre accuracy is reported as a secondary number, at the granularity the labels give.

**BM-ACC-02, ghazal metre.** A poem is correct if the system's poem-level metre is in the label's family. Exploratory: T-labelled holds too few poems for a confirmatory test.

**BM-ACC-09, full-line taqti.** A line is correct if the system's first-ranked reading gives every syllable the golden weight, in the golden metre. A reading that splits a word into a different number of syllables is wrong.

**BM-ACC-10, reading recall.** A line counts if the golden reading is among the readings the system shows. Exploratory.

**BM-ACC-07, over-acceptance.** A line is *accepted* if the system says it fits a metre. For Zihaf, *accepted* means result level *fits*; *not sure* counts as not accepted, and the share accepted at *fits or not sure* is reported as well. Reported on T-verse (acceptance of real verse), T-broken and T-prose.

**BM-ACC-05, islah localisation.** On T-broken, with the poem's label as the true metre, in three modes: single line, poem context (the other lines of the poem as written) and pinned metre. *Word rank 1*: the word the system names first is the corrupted word; for a dropped word, either neighbour of the gap counts. *Top-3 metre* (single-line mode only): the true metre's family is among the three nearest. H6 uses word rank 1 in poem context; the rest is exploratory.

**Exploratory, always reported.** The cross-poet profile on every metric of H1–H6; results per metre family, per corruption type and per rule involved; BM-ACC-08 (noise robustness) on noised T-golden lines; error categories from a reading of every wrong line in T-golden by the maintainer, after the run.

## 5. Cutoffs

Every choice of threshold is made on development data, before the run, and recorded in the configuration hash.

- **Zihaf's *fits* cutoff.** The smallest cost cutoff at which Zihaf's acceptance of development Ghalib lines is at least urdubahr.com's at cost ≤ 2 on the same lines. This is the operating point of H3 and H4. If no cutoff reaches it, the largest cutoff is used and H3's verse condition will fail visibly.
- **Baselines** run at their own cutoff (Aruuz-Nigar and the oracle have none) and, for urdubahr.com, also at cost ≤ 2.
- **Curves.** For the two systems with a cost cutoff, the paper also shows acceptance of T-broken and T-prose against acceptance of T-verse over the whole range of cutoffs. The curves are descriptive; no cutoff is chosen from them.

## 6. Statistics

**Unit.** Lines in one poem are not independent: they share a metre, words and a scribe. Resampling is therefore by poem (T-labelled, T-golden, T-verse, T-broken) or by article (T-prose).

**Confidence intervals.** Every rate and every difference between two systems gets a 95% interval from the percentile bootstrap [@R50] over poems, paired where two systems are compared (both systems scored on the same resampled poems), with 10,000 resamples and the seed string `zihaf-eval-1-boot`.

**Tests.** For H1–H6, the one-sided p-value is that of the paired bootstrap test of Berg-Kirkpatrick, Burkett and Klein [@R49], resampling poems: with δ the observed difference and δ*ᵦ the difference in resample *b*, p = (1 + #{b : δ*ᵦ > 2δ}) / (B + 1). H3's verse condition is a non-inferiority check: the upper end of the one-sided 95% interval for (baseline − Zihaf) verse acceptance must be below 1 percentage point.

**Multiple comparisons.** H1–H6 are one family. Holm's procedure [@R47] holds the family-wise error rate at 0.05. A hypothesis is supported only if Holm rejects it; H3 also needs its verse condition.

**McNemar.** For binary per-line outcomes, McNemar's exact test [@R46] is reported beside the bootstrap, as Chapter 17 first planned. It treats lines as independent, so it is secondary and never decides a claim.

**Agreement (RQ5).** Cohen's κ [@R48] on metre family over the agreement sample, and on syllable weight over the syllables of words that both annotators split the same way; the share of words split differently is reported separately. Intervals by bootstrap over lines. κ is computed on the labels as first given, before any discussion. If κ on metre family is below 0.8, the paper also reports RQ1 on the lines where both annotators agree.

**Precision.** Rates are reported to one decimal place, with the counts behind them (lines correct and lines scored). No result is rounded to cross a threshold.

## 7. Procedure

1. **Tag.** The maintainer accepts ADR-027; this file, Chapter 17 and the scoring script are tagged `eval-protocol-v1`.
2. **Learn and tune on development data only.** Costs (WP-ENG-09), cutoffs (§5) and any engine or lexicon change use development data. A pull request whose evidence is a held-out line is rejected.
3. **Build the remaining test sets.** T-prose before the freeze; T-labelled and T-golden labels after it (§2.2).
4. **Freeze.** Record the engine commit, every data and configuration hash, each baseline's commit, file hash or date, and the cutoffs, in a freeze file committed before the run.
5. **Label and review.** T-labelled's metres joined from Pritchett's table by script. T-golden's labels copied from published scansions and checked against the page, blind to engine output, by the maintainer or a named contributor (ADR-036), or copied by an agent and checked line by line by the maintainer (ADR-040). The agreement sample is labelled by the second annotator (WP-RES-02, OQ-17).
6. **Run once.** WP-RES-03 runs one command that checks the held-out hash list, builds T-broken, runs every system, scores and writes the results with the freeze file's hashes. The output is committed as evidence.
7. **Bugs after the run.** A bug in the scoring script or the harness, not in a system, is fixed and the run repeated; both runs are reported. A bug in Zihaf found after the run is fixed for the product, but the paper's numbers are those of the frozen system; a rerun with the fix may be reported as exploratory, labelled so.

**Preconditions for step 6.** MS-2 reached; a learned profile frozen; T-labelled joined; T-golden labelled and reviewed. If T-golden is not labelled, H2 and H5 are not tested and the paper says so; labels are never taken from any engine's output (C-08 applies to labels in the same way).

## 8. Known exposure of the held-out part

These are disclosed in the paper. Those with no later date happened before the split or the protocol:

- The scale benchmark (5 December 2026, Evidence appendix) ran Aruuz-Nigar and urdubahr.com's engine over the whole diwan, held-out poems included. Its whole-diwan statistics (for example, the common guessed spellings such as ں forms and ۓ) informed the coverage pack and the noon-ghunna variant (R-WGT-050). No Zihaf cost or cutoff was learned from it.
- The improved profile's costs, and its metre prior above all, are learned partly from Ghalib's development poems, so held-out Ghalib is unseen text by a seen poet. The cross-poet profile (§2.3) measures what that is worth.
- urdubahr.com's izafat model states that it was trained on Ghalib and Mir, so Ghalib is partly in-sample for that baseline (Evidence appendix).
- The held-out text was compared with Pritchett's by a script that prints only counts and line IDs (#119, ADR-030): of 734 lines in the 62 poems matched to her ghazals, 30 differ from her text and 11 of those do not fit her metre in the legacy engine. They stay as typed (§2.2), so at most 11 lines of T-verse may fail for a typing error, the same for every system. No agent read the lines. That check matched the held-out poems to her ghazals and used her metre for the 30 lines; her metres became the labels of T-labelled five days later (ADR-033). The same cleaning as the development part removed tatweel from held-out lines and dropped one editor's note.
- On 16 December 2026 an agent opened a book that scans all of Ghalib's ghazals (Sagheer-un-Nisa Begum, 1984) to see its format: scan pages 2, 4 and 6, and parts of 47 and 48. The two ghazals it read there are development poems, by its record of that day; no label or line was taken from the book. Its pages on held-out poems stay unread until the systems are frozen (§7).
- On 17 December 2026 an agent reading prosody books for the rules (#183) saw pages that quote Ghalib with a scansion: Thiesen's *Manual*, ch. XXIV, and one page (101) of Faruqi's chapter in *Dars-e-Balaghat*. Their lines were typed and compared with the held-out hash list, without opening the held-out text. One, in Thiesen §298, is held out; some others match neither part as typed, so they may be. No rule or cost rests on them, and the pages of *Dars-e-Balaghat* that treat single metres stay unread. Later that day it read Hasrat Mohani's chapter on faults (*Nukat-e-Sukhan*), which quotes many lines of Ghalib and for some says which letter is dropped. The lines on the pages read at full size were compared in the same way: none is held out as typed, and most match neither part.
- On 20 December 2026 an agent drafting a test for R-LEX-040 typed two lines of Ghalib from memory that are not in the development corpus. Neither is held out as typed, but either may be in another spelling. One was scanned once, as a draft test, before both were replaced by lines of Mir. No rule, cost or kept test rests on them.
- On 21 December 2026 an agent copying golden lines (#116, ADR-040) read pp. 171–266 of *Bahr-ul-Fasahat*, which quote many couplets of Ghalib with their scansion. No line of Ghalib was taken. Fourteen of his lines on pp. 184 and 199 were typed and compared with the held-out hash list, without opening the held-out text: none is held out as typed, but seven are in neither part as typed (among them the couplet ذکر اس پری وش کا), so they may be held out in another spelling. The other pages' Ghalib lines were seen, not typed. No rule, cost or test rests on them.
- On 25 December 2026 agents indexing and copying golden v0 (#116, ADR-040) read pp. 125–290 of *Bahr-ul-Fasahat*, which quote couplets of Ghalib with their scansion. They were told to write only that a couplet is his, not its words, and did; no line of Ghalib was typed or taken.
- On 2 January 2027 an agent checking golden tags (#116) read pp. 170, 171, 217, 231 and 250 of *Bahr-ul-Fasahat* again. They show three couplets of Ghalib, one with its scansion (p. 171). Their lines were typed and compared with the development corpus and the held-out hash list, without opening the held-out text: all six are in development poems. Page 171's remark on دوست is cited in R-WGT-030 as a further source; no rule, cost or test changed.
- The maintainer knows Ghalib's diwan as a reader. The rule in §7 step 2 is what keeps held-out lines out of the engine's evidence.

## 9. What is reported if a claim fails

Every pre-registered result is reported, whatever its outcome. No metric, baseline or test set is dropped after the run.

| If | The paper says |
|---|---|
| H1 or H2 fails | The improved profile does not beat the 2015 engine on held-out verse. Contribution 1 then rests on exactness (agreement with the reference matcher) and cost (work counters), which do not use the held-out part. |
| H3 or H4 fails | Over-acceptance is reported as a measurement of the tools, not as an improvement by Zihaf. If H3's verse condition fails, the paper says Zihaf refuses broken lines only by refusing verse too. |
| H5 fails | Learned costs did not help full-line taqti on this data. The ablations are reported as measured. ADR-008's acceptance (BM-ACC-03, on development data) is a separate decision. |
| H6 fails | Weighted islah does not locate broken words better than edit distance. |
| κ is low | The test set's labels are less reliable than assumed; RQ1 is also reported on agreed lines (§6). |
| A precondition is missing | The affected hypothesis is reported as not tested, with the reason. |

No new hypotheses are tested on the held-out part after the run. Patterns found in the results may be stated as observations for future work.

## 10. Scoring script

The scoring script is part of the tag: `packages/data/scripts/score.ts`, with its code in `packages/data/src/eval/`. `score.ts plan PLAN.json` scores every hypothesis a plan names (truth file, system and baseline outputs, metric, direction, and for H3 the verse condition), applies Holm and prints the table; `score.ts metric` scores one output file. WP-RES-03 writes the plan and the outputs. Its tests (`packages/data/test/eval-*.test.ts`) use hand-made outputs with scores worked by hand, including the partial-credit, no-answer and dropped-word cases, and check the statistics against exact values: textbook Holm, McNemar and κ examples, seeds from Python's `hashlib`, and an exhaustive bootstrap on three poems.

**Inputs.** A truth file is JSON lines with the line ID, its unit (poem or article) and, as the test set needs, the metre (catalogue ID, or null for an irregular line), the golden weights per word, or the corruption. Outputs are JSON lines in the scoring format, a TSV of ranked metres per line (`;` between ranks, `,` within a tie, with an optional acceptance column), or Zihaf's result schema (App. A). An output for a line not in the truth file, two outputs for one line, a field of the wrong shape, a truth line without the field its metric needs, or a metre outside the catalogue (in the truth or in any output) stops the run, so a slip never shrinks a test set silently. Baseline metre names are mapped to catalogue IDs by the harness, never guessed by the scorer. Every rate is printed with its 95% interval over units and its counts.

**What the script settles that §4 and §6 leave open.**

- *Ties in Zihaf's output* are the matches of equal least cost; they share BM-ACC-01's partial credit. The parity profile gives every match cost 0, so its list counts as unranked, like the oracle's. Zihaf's first-ranked reading is that of its first match of least cost. Its weights are the match's, with each `x` (a syllable the word allows either way) given the weight of its place in the metre's catalogue pattern, the extra final or caesura short included when the match's variant has one; they are cut into words by the match's word spans (R-MTR-070), so a syllable that a cross-word rule adds (izafat) counts with its word. A Hindi or zamzama match keeps its `x` (its pattern allows a long to be two shorts), so it never has the golden weights; that is so until feet are aligned for those metres (#133).
- *Zihaf's islah word* is the word of the first candidate's first deviation. *Nearest metres* are the candidates' metres in order.
- *A dropped word's position* in the truth file is the index of the word after the gap; the words at that index and the one before it are the gap's neighbours.
- *Percentile interval*: with B resamples, the order statistics ⌊B·α/2⌋ + 1 and ⌈B(1 − α/2)⌉, so equally many resamples fall outside on each side (250 for B = 10,000). The one-sided upper end at 95% is the order statistic ⌈0.95·B⌉.
- *Resampling*: the seed is the first four bytes of the seed string's SHA-256, read big-endian, driving Mulberry32. Each resample draws as many units as there are, with replacement. Rates are pooled: lines correct over lines scored in the resampled units.
- *One-sided p* is 1 when the observed difference is zero or against the hypothesis' direction, since a resample cannot then be evidence for it.
- *McNemar* is computed only when every line scores 0 or 1. With partial credit it is not reported.
- *Zihaf's* `notChecked` *level* (an unknown word, or nothing to scan) is no answer and is counted as such; `noFit` is an answer that does not accept.
- *A value next to a threshold* is printed with as many decimals as it takes not to print the threshold itself; verdicts use the unrounded value.

**Not in the script.** Choosing Zihaf's *fits* cutoff and drawing the acceptance curves (§5), the baseline adapters, building T-broken and T-prose, the plan file, and the exploratory results of §4 (the cross-poet profile, BM-ACC-02, BM-ACC-08 and the breakdowns) belong to the evaluation run, WP-RES-03 (#47). κ with its intervals, the share of words split differently and the κ < 0.8 branch (§6) belong to the agreement study, WP-RES-02 (#46), using the script's `cohenKappa`.

## Change log

| Date | Change | Reason |
|---|---|---|
| 10 Dec 2026 | First version, accepted. | WP-RES-01. |
| 11 Dec 2026 | T-labelled and T-golden take their labels from the expert through the review dashboard (WP-QA-06), not from Pritchett; her published labels are a cross-check, and agreement with them is reported. H1 is untested if the expert does not label the held-out poems. Before the tag. | No reply to OQ-08 (ADR-029). |
| 11 Dec 2026 | Scoring script built (§10), with the choices §4 and §6 left open written down. Before the tag. | #45. |
| 11 Dec 2026 | §8: the held-out text checked against Pritchett's by counts only; mistyped lines stay as §2.2 says. After the tag; no procedure changed. | #119, ADR-030. |
| 14 Dec 2026 | T-labelled: the labels come through PDF review sheets, not a web dashboard. After the tag; no procedure changed. | #116, ADR-029. |
| 16 Dec 2026 | T-labelled takes its labels from Pritchett's published metres, not from the expert, and covers only the held-out poems matched to her ghazals (62, with 734 lines, by the count in §8). Her table marks no line as irregular, so the exclusion of such lines is dropped: every line of a matched poem is scored. No agreement between her and an expert is reported. After the tag and before any freeze or evaluation run. Already known when this was decided, from the text check of 11 December (§8): counts only, that 30 of those lines differ from her text and that the 2015 engine does not fit 11 of the 30 to her metre. That check printed no line and no label; §8 lists every known exposure. Hypotheses, metrics and statistics unchanged. | No expert is named, and her labels are citable (ADR-033). |
| 17 Dec 2026 | T-golden's labels come from published worked scansions, not from an expert's review. Pages that scan held-out poems stay unread until the systems are frozen (§7). The maintainer, who also runs the engine, or a named contributor copies them, so the labeller is no longer independent of the project; the paper says so. The maintainer, not an expert, decides whether a held-out line is verse (§2.2). After the tag and before any freeze or evaluation run; hypotheses, metrics and statistics unchanged. | Published work can be cited and checked (ADR-036). |
| 17 Dec 2026 | Wording only: the Evidence appendix is named instead of called App. F, which is another appendix in the PDF, and Chapter 17's schedule says WP-RES-01 is done. No procedure changed. | Documentation consistency review. |
| 17 Dec 2026 | §8: an agent saw scanned lines of Ghalib, at least one held out, while reading prosody books for the rules. After the tag; no procedure changed. | #183. |
| 17 Dec 2026 | §8: the same for Hasrat Mohani's chapter on faults; no line held out as typed. After the tag; no procedure changed. | #183. |
| 21 Dec 2026 | §10: two bugs in the scoring script fixed (#116 found them): `x` was compared as it stood, so BM-ACC-09 and BM-ACC-10 scored every line with such a syllable as wrong; and words were cut by their readings' lengths, so an izafat's syllable went to the next word. Now settled by the metre's pattern and cut by word spans. After the tag; a bug in the scoring script, fixed before the run (§7 step 7). | Found by the golden pilot. |
| 21 Dec 2026 | §8: an agent saw lines of Ghalib with their scansion in *Bahr-ul-Fasahat* while copying golden lines; none taken. §7 step 5: T-golden may also be copied by an agent and checked by the maintainer. After the tag. | Disclosure; ADR-040. |
| 23 Dec 2026 | §10: Zihaf's islah word is no longer taken from a typo first. Islah's close words (R-ISL-040) do not say that a word is wrong, so they name no broken word. The typo field was always empty, so no score changes. After the tag. The parity profile's islah, H6's baseline, is not built: how H6 gets it is decided in #228 before the freeze. | #32. |
| 25 Dec 2026 | §8: agents read pp. 125–290 of *Bahr-ul-Fasahat* for golden v0 and saw lines of Ghalib with their scansion; none typed or taken. After the tag; no procedure changed. | Disclosure; ADR-040. |
| 1 Jan 2027 | §8: for the third golden batch, agents read pp. 166–179 and 246 of *Bahr-ul-Fasahat* again on 31 December 2026, pages inside the range of the 25 December entry; no line of Ghalib typed or taken. After the tag; no procedure changed. | Disclosure; ADR-040. |
