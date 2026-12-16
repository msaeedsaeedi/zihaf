---
id: ADR-035
title: "Free verse repeats one inner foot, in the forms the catalogue's metres give it"
status: accepted
---

**Context.** Free verse (*nazm-e azad*) has lines of different lengths, so most of them fit no metre of the catalogue, or fit different ones (FR-TAQ-10, R-POEM-030, #31). The engine called such a poem faulty, or named the fixed metre of its commonest line length and listed the rest as out of it. Pritchett and Khaliq's handbook [@R1] says that free verse takes liberties with a traditional metre that can almost always be recognised: a line has some of the metre's feet, in order and from any of them, inner feet may be repeated, and a foot may begin at the end of one line and end at the beginning of the next. Legacy had a scorer for it (`codeTree.cs:1026–1184`, `Scansion.cs:4008–4135`) that its site never switched on, and no examples of it were found.

How loose the rule may be was measured first, on 46 nazms of Miraji and Tasadduq Husain Khalid, two of the form's first poets, against prose and lines picked from different ghazals. The share of 24-line blocks in which one choice fits more than half the lines, from a one-off script:

| A line may be | Nazms | Prose | Mixed verse |
|---|--:|--:|--:|
| one exact foot, any number of times | 55% | 0% | 0% |
| one inner foot any number of times, opened and closed as the catalogue's metres are | 90% | 0% | 0% |
| any run of the feet of any metre family (the handbook's account) | 100% | 9% | 45% |

**Decision.** (R-POEM-030)

- The feet come from the catalogue: each foot that is the only inner foot of some metre, with the first and last feet of those metres as its other forms. No foot is named in code. The rubai, a fixed form, gives none.
- A line is an opening form or none, the foot any number of times, and a closing form or none, with the extra final short where the metres allow it. A foot may run over the line break.
- The poem's lines are laid out together. The foot is the one that the fewest lines miss, then the cheapest.
- The poem is free verse when four more lines count for the foot than miss it, and four more than fit its fixed metre. A line counts when it was checked, has not come before in the poem, and has at least six syllables.
- Free verse is tried only when no metre is pinned and four lines or more are outside the poem's metre. It then replaces that metre.

**Consequences.**

- Of the 46 nazms, 31 are read as free verse, 12 in a fixed metre and 3 as neither. None of 1,073 classical poems is read as free verse, nor any of ten ghazals by Miraji (`docs/evidence/free-verse.md`). No source labels the nazms' feet, so this shows agreement among a poem's lines, not accuracy, and the rule was set on these poems.
- Prose with every line cut to four or five words is read as free verse in 2% to 11% of cases. Whole sentences are in under 1%, and lines from different ghazals in 1% to 4%.
- A short free-verse poem, or one mostly of very short lines, is not recognised. In runs of six lines of the nazms 40% are.
- Free verse that mixes inner feet, as in the mujtass or muzare metres, is recognised only as far as a fixed metre fits it.
- A poem in free verse has its lines matched again, as line results do not carry their lattices. That took at most 44 ms for a whole nazm on the development machine, the longest having 105 lines. A poem in a metre costs nothing more.
- Islah does not hold a line to the foot yet (#179).

**Rejected.**

- **The handbook's account in full.** With every family's feet to choose from, it fits nearly half the blocks of mixed verse.
- **One exact foot.** It misses the poems whose lines close on a shortened foot, as most do in ramal makhbun.
- **Counting every line that fits.** A word or two can be read in almost any foot: of poems made of two words of prose a line, 54% to 94% were then read as free verse.
- **Legacy's scorer.** It tiles a line with a metre's distinct feet in any order, and always names the best metre, however few lines fit.
