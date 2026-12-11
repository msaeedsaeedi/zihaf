---
id: ADR-030
title: "Correct typing errors in the development corpus from Pritchett's text, in a reviewed table"
status: accepted
---

**Context.** Ghalib's text comes from Urdu Wikisource at pinned revisions (WP-DAT-05). Until now its typing errors were kept on purpose, as realistic input. Matching Pritchett's first lines to our poems (#118) showed that some of them break the metre: ghalib:37:132:1 has رخم for زخم, and ghalib:36:100:1 lacks the word حاصل. A line that fails for a typing error gives a false "broken" result in development. It also skews what cost learning (WP-ENG-09) learns from the poems, and what the expert is shown. #119 compared every line of the 168 development poems matched to her ghazals with her romanized text (*A Desertful of Roses*, R2), by consonants: 78 of 2,161 lines differed. 26 of them did not fit her metre in the legacy engine. Those 26 were missing or extra spaces, wrong letters, a dropped word, word order, and one editor's note that the cleaning had let through. The other 52 fit her metre, or are verses that her edition (which follows Arshi) does not have: edition variants and spellings.

There were two ways to fix them:

- **Upstream:** correct Wikisource, then refetch with `--update`. This needs an editor's account, waits on other editors, and moves every page's pin, not just the corrected ones.
- **In the repository:** a reviewed table that the fetch script applies.

**Decision.** Corrections go in `data/corpus/corrections.tsv`, and `fetch-corpus.ts` applies it.

- **What a row holds:** the line, the kind (`letter`, `word`, `spacing` or `order`), the Wikisource text it replaces, the corrected text, her verse page, and who checked it.
- **What is corrected:**
  - a spacing error, always, where her text confirms the words;
  - a wrong letter, word or word order, only when the Wikisource line does not fit her metre and her reading is the line's. A variant that scans is another edition's text and stays, unless a person reviewing the sheet confirms it is a typing error.
- **Safeguards:**
  - The fetch fails if a row's Wikisource text is no longer the line's, so a change upstream is seen, not overwritten.
  - The lint (L-36) fails if a row names no development line, or if `ghalib.tsv` lacks the corrected text.
- **Her text is the evidence** (C-08): the agent proposes rows, citing her page, and a person accepts them by review. Lines that differ but are not corrected are listed in `data/corpus/review/pritchett-text.tsv`, with a person's verdict on each.
- **Held-out lines stay as typed**, as the evaluation protocol already requires (§2.2). They are checked by a script that prints only counts and line IDs, so no agent reads them. 30 of the 734 lines compared differ, and 11 of those do not fit her metre. The protocol reports these counts (§8) and the paper discloses them.
- **The cleaning removes two more things:** tatweel (U+0640), which the engine removes anyway (R-NRM-030), and editors' notes that name manuscripts in the plural (نسخوں).

**Consequences.** The development text is closer to the poet's, and every change is a reviewed row with a citation, not a hand edit to a generated file. 19 lines were corrected on 11 December 2026: 17 by the rule, and 2 that a reviewer marked as typing errors in the sheet (گبھرا, and a missing space). The reviewer marked the other 61 as 35 variants, 18 spellings and 8 verses her edition lacks. The corpus no longer purely mirrors Wikisource. `sources.tsv` still cites the page each line came from, and the table records every difference from it. The realistic typing errors the corpus kept on purpose now come from the broken set and the generated corpora (WP-QA-03) instead, where they are labelled as errors. The held-out part keeps its typing errors, so at most 11 lines (1.4%) of T-verse may fail for a typing error, the same for every system.

**Rejected.**

- **Correcting upstream only:** slow, depends on others, and it re-pins pages.
- **Correcting every line that differs:** that would replace Wikisource's edition with Arshi's.
- **Correcting held-out lines:** that would break the protocol's rule (§2.2), and a person would have to read the held-out text.
- **Leaving all errors in place:** development results would count typing errors as engine failures.

**Amends.** The note in `data/corpus/README.md` that typing errors are kept: that now holds only for errors her text does not show, and for the held-out part.
