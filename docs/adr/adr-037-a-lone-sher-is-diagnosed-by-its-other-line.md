---
id: ADR-037
title: "Without a poem's metre, a line is diagnosed by the metres its other lines fit"
status: accepted
---

**Context.** A poem has a metre only when at least two lines fit it (R-POEM-010, ADR-034). So in a sher with one broken line no metre is settled, and the broken line was diagnosed alone. That is the case a writer meets most: the second line, just written. Alone, the first metre listed is of the true family on 17.6% of the generated broken Ghalib lines, and the words named include the broken one on 33.0%. The writing view had to say that the line fails and could not usefully say where (FR-ISL-04).

**Decision.** (R-ISL-020)

- When the poem has no metre and is not free verse, take the families that the most of the other checked lines fit, if that is more than half of them. List the line's nearest metres in those families first, by what the line and the others would cost together, then the line's own nearest.
- The result says what it rests on, in `basis`: `pin`, `poem`, `others` or `line`.
- The diagnosis stays hedged (`hedged` is true, `poemMetre` is null). One line that fits does not settle a poem's metre, and the summary does not name one.
- The writing view names a word in the line's head only for a basis other than `line`.

**Consequences.**

- On 1,520 broken lines, each with only its other misra, the first metre is of the true family on 73.4%, and the words named include the broken one on 74.6% (`docs/evidence/generated-corpora.md`, "In a sher"). These are development data. One diagnosis in four still names the wrong words, so the view says "perhaps" (#188).
- When the other line is the broken one, or fits a metre by chance, the wrong line is held to the wrong metre. The line's own nearest metres stay in the list, and the user can pin one.
- It costs one more alignment pass for each such family.

**Rejected.**

- **Let one line settle the poem's metre.** Most lines fit several metres, and a poem would then be held to one of them without a hedge.
- **Show no place until the metre is clear.** The writer of a single sher would never be told where it breaks.
