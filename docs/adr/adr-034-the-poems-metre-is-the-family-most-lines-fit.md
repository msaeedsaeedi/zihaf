---
id: ADR-034
title: "The poem's metre is the family that most of its lines fit"
status: proposed
---

**Context.** A scan of a poem must choose one metre and list the lines off it (FR-TAQ-02, WP-ENG-07, #31). The design (§6, "Stage 8") was to score every line against every metre, 0 for a match and otherwise the capped islah cost, and to take the metre with the lowest total. Islah takes about 8 ms a line, so that would cost a long poem far more than its scan. It also left open what the candidates are: a ghazal may mix, line by line, metres that the catalogue lists apart (`--=`{.wt} and `==`{.wt} at the end of khafif), and the lines of a rubai may be in different rubai metres.

Before building, the choice was measured on the 168 development ghazals that have Pritchett's metre (ADR-033), whole and cut into excerpts, and on made-up poems whose lines each come from a ghazal in a different family. These are development data. The scores below come from a one-off script; the first two columns are now in `docs/evidence/benchmark.md`.

| Lines | Metre right, by family | More than half of the checked lines fit one family: real | The same: mixed lines |
|---|--:|--:|--:|
| 2 | 94.2% of 1,079 | 91.3% | 7.0% |
| 4 | 99.0% of 497 | 98.4% | 1.6% |
| 6 | 99.3% of 298 | 99.7% | 0.7% |
| 8 | 100% of 198 | 100% | 0.1% |
| whole ghazal | 98.8% of 168 | – | – |

A line that fits no metre was charged 8, 12, 16, 24 or 1,000. The score of whole ghazals did not change, and that of excerpts changed by at most one poem. So the cost of a misfit decides nothing here, and finding it by islah would not either.

**Decision.** (R-POEM-010, R-POEM-020)

- The candidates are the catalogue's metre families (`family` in `data/catalogue/metres.tsv`). The 12 rubai metres are one family, so a rubai needs no rule of its own. The catalogue artefact carries the family (format 3).
- The poem's metre is the family that the most checked lines fit. On equal lines, it is the one with the lowest total cost, then the earlier in search order. A line that was not checked has no say.
- It must fit at least two lines, and more than half of the checked ones. Otherwise the poem has no metre.
- The choice is *close* when a second family fits as many lines at a total cost at most 3 higher, and *clear* otherwise. On two-line excerpts, choices with a lead of 3 or less were right in 64 of 102 cases.
- Islah holds a line to the poem's metre only when it is clear (R-ISL-020).
- The choice reads line results alone, so the web worker makes it again after an edit without scanning the other lines (FR-TAQ-04).

**Consequences.**

- The choice costs almost nothing beside the scan.
- Lines that all miss every metre say nothing about the poem, even if islah would find one metre near all of them. A poem broken in most of its lines has no metre; the user can pin one.
- A family is as wide as the catalogue makes it. `rajaz-musamman-matvi` holds three metres that a reader may call different, and a poem that mixes them has no outlier. Narrowing a family is a change to the catalogue.
- The parity profile chooses no metre, as legacy does not (R-POEM-001).
- Free verse (R-POEM-030) is not part of this decision. It stays in #31.

**Rejected.**

- **The capped islah cost, as first designed.** It gives the same choice for about 8 ms a line.
- **Single metres as candidates.** A ghazal whose lines end in both `--=`{.wt} and `==`{.wt} would split its votes, and half its lines would be listed as faults.
- **Always naming the best family.** Two or three lines of prose or of different poems would then get a metre, and islah would hold the rest to it.
