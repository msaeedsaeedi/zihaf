---
id: ADR-034
title: "The poem's metre is the family that most of its lines fit"
status: accepted
---

**Context.** A scan of a poem must choose one metre and list the lines off it (FR-TAQ-02, WP-ENG-07, #31). The design (§6, "Stage 8") was to score every line against every metre, 0 for a match and otherwise the capped islah cost, and to take the metre with the lowest total. Islah takes about 8 ms a line, so that would cost a long poem far more than its scan. It also left open what the candidates are: a ghazal may mix, line by line, metres that the catalogue lists apart (`--=`{.wt} and `==`{.wt} at the end of khafif), and the lines of a rubai may be in different rubai metres.

Before building, the choice was measured on the 168 development ghazals that have Pritchett's metre (ADR-033), whole and cut into excerpts, and on made-up poems whose lines each come from a ghazal in a different family. These are development data. The last column comes from a one-off script that ran the rule as decided on 2,000 mixed poems of each length; the others, for the rule as decided, are in `docs/evidence/benchmark.md` (BM-ACC-02).

| Lines | Metre right, by family | Right, when the choice is clear | Mixed lines given a metre |
|---|--:|--:|--:|
| 2 | 88.6% of 1,079 | 99.4% | 6.8% |
| 4 | 97.8% of 497 | 100% | 1.7% |
| 6 | 99.3% of 298 | 100% | 0.7% |
| 8 | 100% of 198 | 100% | 0.1% |
| whole ghazal | 98.2% of 168 | 100% | – |

A line that fits no metre was charged 8, 12, 16, 24 or 1,000. Before the bar of half the lines was added, the score of whole ghazals did not change with the charge, and that of excerpts changed by at most one. So the size of a fixed charge decides nothing here. The islah cost itself, which differs by line and metre, was not run; #176 compares it with this decision.

**Decision.** (R-POEM-010, R-POEM-020)

- The candidates are the catalogue's metre families (`family` in `data/catalogue/metres.tsv`). The 12 rubai metres are one family, so a rubai needs no rule of its own. The catalogue artefact carries the family (format 3).
- The poem's metre is the family that the most checked lines fit. On equal lines, it is the one with the lowest total cost, then the earlier in search order. A line that was not checked has no say.
- It must fit at least two lines, and more than half of the checked ones. Otherwise the poem has no metre.
- The choice is *close* when a second family fits as many lines at a total cost at most 3 higher, and *clear* otherwise. On two-line excerpts, 23 of the 43 close choices were right, against 933 of the 939 clear ones.
- Islah holds a line to the poem's metre only when it is clear (R-ISL-020).
- The choice reads line results alone, so the web worker makes it again after an edit without scanning the other lines (FR-TAQ-04).

**Consequences.**

- The choice costs almost nothing beside the scan.
- Lines that all miss every metre say nothing about the poem, even if islah would find one metre near all of them. A poem broken in most of its lines has no metre; the user can pin one.
- A family is as wide as the catalogue makes it. `rajaz-musamman-matvi` holds three metres that a reader may call different, and a poem that mixes them has no outlier. Narrowing a family is a change to the catalogue.
- The parity profile chooses no metre, as legacy does not (R-POEM-001).
- Free verse (R-POEM-030) is not part of this decision. It stays in #31.

**Rejected.**

- **The capped islah cost, as first designed.** It costs about 8 ms a line, and fixed charges gave no sign that it would choose better. It is set aside, not disproved: #176 tracks the comparison, and a better result there replaces this decision.
- **Single metres as candidates.** A ghazal whose lines end in both `--=`{.wt} and `==`{.wt} would split its votes, and half its lines would be listed as faults.
- **Always naming the best family.** Two or three lines of prose or of different poems would then get a metre, and islah would hold the rest to it.
