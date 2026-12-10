# 3 Related work

<!-- Draft. Only sources in App. E are cited; what each one shows is taken from App. F ("Prior work read in full"), where it was read in full on 4–5 Dec 2026. Candidates nobody has checked yet are at the end and are not cited in the text. -->

## 3.1 Urdu and Punjabi scansion

**The handbook.** Pritchett and Khan's *Urdu Meter: A Practical Handbook* [@R1] is the practical reference for the rules used here: syllable weights, licences, closed lists of flexible words, the Hindi metre model, and a checklist for lines that do not fit. It names 37 metres that cover, in its words, "something like 95%" of usage. Pritchett's *A Desertful of Roses* [@R2] gives the metre of each of Ghalib's ghazals.

**Rule-based engines.** The 2015 Aruuz engine [@R24] (§2.2) is the system Zihaf rebuilds. Aruuz-Nigar [@R23] is a Python port of it under the GPL version 3 that adds rhyme checks; we run it only as a black box. UPMVM [@R40] verifies Urdu verse against nine common metres with one finite automaton per metre and reports 94.6 F1 on 500 verses, level with the 2015 engine (94.4). It expands every flexible syllable, so its cost grows as 2ⁿ in the number of flexible syllables. Abbas and Asif [@R39] scan Punjabi ghazals in Gurmukhi script with rules from the handbook, writing 37 metres as regular expressions with a class for flexible weights. In what we have read, none of these reports how often broken lines or prose are accepted.

**Online tools.** Rekhta's Taqti [@R22] is a proprietary scanner; its pages as of 2 December 2026 list about 300 metre variants and Urdu and Devanagari input. arooz.org [@R42] offers a metre checker that says "not sure" when only a rare metre fits. urdubahr.com [@R43] is a teaching site built on the handbook, with a Hindi metre model and per-syllable explanations; its author is not named. We tested these by hand on at most 50 lines each on 4 December 2026, and urdubahr.com's in-page engine also on thousands of lines on 5 December 2026 (App. F). Those runs describe kinds of failure; they do not rank the tools, and web tools change without notice.

## 3.2 Scansion in related traditions

**Ottoman Turkish.** Tiryaki [@R37] scans Ottoman Turkish *aruz* with a lattice of word readings, metre templates as hidden Markov models, and costs learned by expectation–maximisation from poems labelled only with their metre. Metre per poem is easy there, near 99% for every system; full-line accuracy is the hard part, at 77.6%. Ablations show why priors matter: with flat reading priors full-line accuracy falls to 28.4%, and with vowelled input it rises to 90.6%. Learning edit costs together with licence costs made training collapse. Zihaf's learned costs follow this work; our ablation (RQ3) asks the same question for Urdu. Kurt and Kara [@R38] detect Ottoman *aruz* metres by rule and separate accepted variants from flaws. On 340 poems, all nine of their metre errors were one pair of metres that differ by a free swap of feet, which is why we score metres by family.

**Sanskrit.** Chandojñānam [@R41] identifies Sanskrit metres and, for a line that fits none, finds the nearest metre by unit-cost edit distance and suggests syllable edits. Zihaf's diagnosis asks whether prosodic costs locate the broken word better than unit costs (RQ4).

## 3.3 Matching and learning methods

The matcher builds on bit-parallel string matching [@R3; @R4; @R5] and on Glushkov automata for patterns of varying length [@R6; @R7]; choosing among matching paths is a shortest-path problem over a weighted lattice, as in weighted finite-state methods for speech recognition [@R10]. Costs are learned by expectation–maximisation [@R8]. Unknown words are a grapheme-to-phoneme problem, for which Zihaf uses a joint-sequence model [@R9].

## 3.4 Evaluation methods

Intervals and tests use the bootstrap [@R50], in the paired form common in NLP [@R49], with Holm's procedure across the pre-registered hypotheses [@R47]. McNemar's test [@R46] is reported for paired binary outcomes. Agreement between annotators is Cohen's κ [@R48].

<!-- §3.4 cites R46–R50, which are added to App. E by the protocol PR (WP-RES-01). -->

## Not yet verified

Possible further related work that nobody on the project has read or checked. None is cited above. Each needs its bibliographic details and its claims checked against the source before it can be used.

- Neural metre classification for Arabic poetry (for example work on deep recurrent networks for Arabic metre). [Unverified]
- Machine-learning scansion of English verse. [Unverified]
- Rule-based or statistical scansion tools for Persian. [Unverified]
- Any peer-reviewed evaluation of Rekhta's Taqti, arooz.org or aruuz.com. [Unverified: none found so far]
- Prior work that measures over-acceptance (verse tools tested on non-verse input) in any language. [Unverified: none found so far; if none exists, the paper may say only that we found none]
