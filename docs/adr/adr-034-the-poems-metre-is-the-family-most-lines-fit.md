---
id: ADR-034
title: "The poem's metre is the family that most of its lines fit"
status: accepted
---

**Context.** A scan of a poem must choose one metre and list the lines off it (FR-TAQ-02, WP-ENG-07, #31). The design (§6, "Stage 8") was to score every line against every metre, 0 for a match and otherwise the capped islah cost, and to take the metre with the lowest total. Islah takes about 8 ms a line, so that would cost a long poem far more than its scan. It also left open what the candidates are: a ghazal may mix, line by line, metres that the catalogue lists apart (`--=`{.wt} and `==`{.wt} at the end of khafif), and the lines of a rubai may be in different rubai metres.

Before building, the choice was measured on the 168 development ghazals that have Pritchett's metre (ADR-033), whole and cut into excerpts, and on made-up poems whose lines each come from a ghazal in a different family. These are development data. The last column comes from a one-off script that ran the rule as decided on 2,000 mixed poems of each length; the others, for the rule as decided, are in `docs/evidence/benchmark.md` (BM-ACC-02).

| Lines | Metre right, by family | Right, when the choice is clear | Mixed lines given a metre |
|---|--:|--:|--:|
| 2 | 88.0% of 1,079 | 99.7% | 1.8% |
| 4 | 97.8% of 497 | 100% | 1.6% |
| 6 | 99.3% of 298 | 100% | 0.7% |
| 8 | 100% of 198 | 100% | 0.1% |
| whole ghazal | 98.2% of 168 | 100% | – |

A line that fits no metre was charged 8, 12, 16, 24 or 1,000. Before the bar of half the lines was added, the score of whole ghazals did not change with the charge, and that of excerpts changed by at most one. So the size of a fixed charge decides nothing here. The islah cost itself, which differs by line and metre, was not run; #176 compares it with this decision.

**Decision.** (R-POEM-010, R-POEM-020)

- The candidates are the catalogue's metre families (`family` in `data/catalogue/metres.tsv`). The 12 rubai metres are one family, so a rubai needs no rule of its own. The catalogue artefact carries the family (format 3).
- The poem's metre is the family that the most checked lines fit. On equal lines, it is the one with the lowest total cost, then the earlier in search order. A line that was not checked has no say.
- It must fit at least two lines, and more than half of the checked ones. Otherwise the poem has no metre.
- A family that fits only two lines is passed over if they cost more than 2 more in it, in total, than in their own cheapest matches (added the same day, see below).
- The choice is *close* when a second family fits as many lines at a total cost at most 3 higher, and *clear* otherwise. On two-line excerpts, 22 of the 40 close choices were right, against 927 of the 930 clear ones.
- Islah holds a line to the poem's metre only when it is clear (R-ISL-020).
- The choice reads line results alone, so the web worker makes it again after an edit without scanning the other lines (FR-TAQ-04).

**Consequences.**

- The choice costs almost nothing beside the scan.
- Lines that all miss every metre say nothing about the poem, even if islah would find one metre near all of them. A poem broken in most of its lines has no metre; the user can pin one.
- A family is as wide as the catalogue makes it. `rajaz-musamman-matvi` holds three metres that a reader may call different, and a poem that mixes them has no outlier. Narrowing a family is a change to the catalogue.
- The parity profile chooses no metre, as legacy does not (R-POEM-001).
- Free verse (R-POEM-030) is not part of this decision. It stays in #31.

**Amended 16 December 2026.** The maintainer found that a sher whose lines are in different metres was shown as correct. Two lines in different metres often share some third one by dearer readings, most often a short Hindi or zamzama metre. Of the 12,332 pairs made of the first lines of two development ghazals in different families, 820 (6.6%) were given a metre. The cost of the shared metre over each line's own cheapest match tells the two apart. It was at most 2 for 949 of the 956 pairs from one ghazal that were given the right family, and at least 3 for 623 of the 820. With that limit for two lines, 197 of the mixed pairs (1.6%) are still given a metre, and 88.0% of the true pairs are, down from 88.6%. A family that fits three lines or more is not limited: of 141 poems made of two lines each from two ghazals, only one was read as a single metre. The counts before the limit and the 141 poems came from a one-off script; those for the rule as it stands are in `docs/evidence/benchmark.md`. The table's last column draws its lines at random from whole ghazals, so its figure for two lines (1.8%) is not the one for pairs of first lines.

**Rejected.**

- **The capped islah cost, as first designed.** It costs about 8 ms a line, and fixed charges gave no sign that it would choose better. It is set aside, not disproved: #176 tracks the comparison, and a better result there replaces this decision.
- **Single metres as candidates.** A ghazal whose lines end in both `--=`{.wt} and `==`{.wt} would split its votes, and half its lines would be listed as faults.
- **Always naming the best family.** Two or three lines of prose or of different poems would then get a metre, and islah would hold the rest to it.
