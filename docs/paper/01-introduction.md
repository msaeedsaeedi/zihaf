# 1 Introduction

<!-- Draft. Result-free: [RESULT: …] marks where a measured result goes. Rules and sources: README.md. -->

Classical Urdu verse is quantitative. A line fits a metre when the weights of its syllables, short or long, follow the metre's pattern [@R1]. Scansion (*taqti'*) finds that pattern for a given line. Diagnosis (*islah*) finds, for a line that fits no metre, which word breaks it. Poets and learners use both every day, and several tools offer them online [@R22; @R42; @R43].

Scansion of Urdu is harder than its rules suggest. Short vowels are usually not written, so one spelling can have several readings, and poets may lengthen or shorten some syllables under licences [@R1]. A line of ten words can therefore have thousands of readings. Words missing from the lexicon must be guessed: in a run of Aruuz-Nigar [@R23] over Ghalib's diwan, 9.2% of tokens were guessed and 53.8% of lines held at least one guessed word. Text pasted from the web mixes Arabic and Urdu letters and invisible characters, and such small problems made clean lines fail in the tools we checked (App. F).

Most tools are judged on verse they should accept. A tool that accepts too much looks good on that test. In spot checks of four tools on 4 December 2026, every tool accepted some deliberately broken lines, and three of the four accepted some prose; one accepted 10 of 15 broken lines (App. F). These samples are small and show kinds of failure, not a ranking. A larger run of urdubahr.com's engine over Ghalib's diwan, 1,000 broken lines and 1,000 prose sentences showed the same pattern: at the site's own cutoff it accepted 63.9% of the broken lines and 34.1% of the prose (App. F). For a learner, a tool that calls a broken line correct is worse than one that says it is unsure.

This paper describes Zihaf, an open rebuild of the 2015 Aruuz engine [@R24], and evaluates it under a protocol fixed before the engine was tuned. <!-- Contributions: chosen at WP-RES-04 from the three candidates in Ch. 17. Keep the list that the results support. -->

1. **Exact matching against every metre in one pass.** A line becomes a lattice of word readings, and one traversal tests all metres at once. States are keyed by word boundary, syllable offset and carry state, so merging paths loses no match. We show agreement with a brute-force reference matcher and report the matcher's work. [RESULT: cost against the legacy enumeration]
2. **Refusal as a measured property.** We measure how often each system accepts broken lines and prose at the same acceptance of real verse, on held-out data. [RESULT: H3, H4]
3. **A released test set.** Lines labelled with metre and per-word weights from published sources and reviewed by a prosody expert, with agreement between two annotators. [RESULT: RQ5]

Beyond these, we test whether learned costs for licences, readings and metres improve full-line scansion over flat costs [RESULT: H5], and whether diagnosis with prosodic costs locates the broken word better than unit-cost edit distance [RESULT: H6].

The engine, data, oracle harness and scoring script are open; one command reproduces every table from the released data and a tagged version of the engine (§ Reproducibility).

<!-- Sentences that need a result before they can be written:
     - Headline accuracy on held-out verse (H1, H2).
     - The over-acceptance result in one sentence (H3, H4).
     - Whether each pre-registered claim held; failed claims are reported as such (protocol §9). -->
