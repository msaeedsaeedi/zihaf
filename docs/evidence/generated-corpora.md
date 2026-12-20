# Generated corpora

Written by `packages/data/scripts/generated-corpora.ts --report` (WP-QA-03, architecture document §11 "Generated corpora") at 3419b93; do not edit by hand. Seed `zihaf-generated-1`, 10 tiled lines per form of each metre, one corruption of each base-form line. The parity profile tiles the regular and rubai metres only: it matches Hindi and zamzama metres with legacy's machines, which the oracle tests check (R-MTR-020).

- **Tiling:** words that the engine reads alone with one lexicon reading, taken from the development Ghalib text, tile a metre's pattern, or one of the variant forms its catalogue entry lists (R-MTR-002..004). The intended metre must be among the matches. A miss is a matcher or catalogue error.
- **Metamorphic:** an in-metre line (tiled, or a development line in its poem's metre) with its words given extra or doubled spaces, a ZWNJ at the end of each word, or diacritics from the reading the engine chose, keeps its verdict (level and set of metres), or the intended metre among its matches for diacritics (R-TOK-010, R-NRM-040).
- **Corruption:** one word of a tiled line dropped, added or replaced by a word of other weights, so that the line fits no form of its metre that the profile accepts (parity: both extra shorts in every metre, R-MTR-002, R-MTR-003), by construction. The truth (metre, operation, word) is known without labels. Over-acceptance is the share for which the engine still lists the true metre (BM-ACC-07). Islah accuracy on this set (BM-ACC-05) is below.

| Profile | Vocabulary | Tiled lines with their metre | Forms not tiled | Corruptions still in their metre | Corruptions given *fits* (any metre) |
|---|--:|--:|--:|--:|--:|
| parity | 1534 | 2990 of 2990 (100.0%) | 0 | 0 of 1410 (0.0%) | 267 (18.9%) |
| improved | 1792 | 3270 of 3270 (100.0%) | 0 | 0 of 1540 (0.0%) | 329 (21.4%) |

## Islah (BM-ACC-05)

The improved profile's islah (R-ISL-010, WP-ENG-08) on lines with one word broken. *Ghalib* is development lines that fit their poem's metre (Pritchett's, ADR-033), each broken the same way. The word columns are against the true metre, as when the user pins it; for a dropped word, either neighbour of the gap is right. *Word first* is the first word of the first fix; *word named* counts the words of every tied fix (R-ISL-030). The metre columns are with no metre given.

| Lines | Count | Word first | Word named | Words named | Metre first | Metre in top 3 | Metre in top 3, lines that fit no metre |
|---|--:|--:|--:|--:|--:|--:|--:|
| Generated | 1540 | 72.9% | 95.9% | 1.9 of 6.8 | 25.8% | 54.2% | 63.4% (1211) |
| Ghalib | 1523 | 65.1% | 90.5% | 2.0 of 8.2 | 25.5% | 56.9% | 72.7% (935) |

**In the poem.** The same 1523 Ghalib lines, each in its place in its ghazal with the other lines as written and no metre given (R-ISL-020). The poem's metre is clear and of the true family for 96.8% of them, clear and of another for 9, and not settled for 40, where the result is hedged. Over all 1523, a hedged line counting as a miss, the broken word is among the words named on 84.7% and first on 61.3%; 1.9 words are named on a line that is held to a metre. A line may be held to any metre of the family, so a break that moves it to another metre of the family is not seen.

**In a sher.** 1521 of the same lines, each with only the misra it is written beside and no metre given (R-ISL-020). The first metre listed is of the true family on 81.3% of them, and the words its fixes name include the broken one on 76.1%. Without the other misra the figures are 27.2% and 36.6%.

**What can be known.** A line out of its metre can often be mended in more than one word, and then nothing in the weights says which was broken. Only one word can explain 47.2% of the generated lines. A judge who knew exactly how the lines were broken, and chose the likeliest word each time, would be right on about 85.8% of them (`wordBound`, `packages/data/src/generated/islah.ts`). So FR-ISL-04 asks that the broken word be among the words named on 90% of lines, and the number of words named is given beside it.

## The missing-zer hint (R-ISL-050)

Ghalib's 168 labelled development ghazals with every typed izafat mark taken off, as most typed and web text is written. A hint on a line is *right* when every word it names had a mark; a poem's is right when it names the labelled metre's family.

| Case | Hint given | Right |
|---|--:|--:|
| A line off its poem's metre once its marks are off | 227 of 280 (81.1%) | 216 of 227 (95.2%) |
| A whole ghazal left with no metre once its marks are off: the metre | 54 of 60 (90.0%) | 53 of 54 (98.1%) |
| The lines hinted in those ghazals: the words | 254 of 336 (75.6%) | 230 of 254 (90.6%) |
| A line with a broken word, marks as typed, in its poem | 78 of 1523 (5.1%) | none |

Read as on the site, with the guesser for words the lexicon lacks. Left out: 2 ghazals that are not in their labelled metre even as typed, 3 that fall into another metre or free verse once the marks are off, and 52 lines already off as typed, 10 of which get a hint; what those lines lack is not known.

In the last row the marks are as typed and a word was changed, so every hint counts as wrong, by definition: it would send the writer to a zer and not to the broken word. The broken lines are those of the islah section. Lines of different ghazals put together, marks off, have no metre to find; a hint is given for 18 of 376 (4.8%) of groups of 2, 29 of 382 (7.6%) of groups of 4, 6 of 399 (1.5%) of groups of 8, 2 of 400 (0.5%) of groups of 14. Some of those groups do share a metre by chance.

## Metamorphic checks (BM-ACC-08)

Lines the engine places in their metre are changed in ways that should not change the verdict: extra and doubled spaces, a ZWNJ at the end of each word, or the diacritics of the reading the engine chose. With spaces and ZWNJ the line keeps its level and its set of metres; with diacritics it keeps the intended metre among the matches. The lines are the tiled lines above and the development lines of Ghalib, with Pritchett's metre.

| Profile | Lines in their metre | Whitespace kept | ZWNJ kept | Metre kept with diacritics | Words given diacritics |
|---|--:|--:|--:|--:|--:|
| parity | 4660 of 5150 | 4660 of 4660 (100.0%) | 4660 of 4660 (100.0%) | 4451 of 4451 (100.0%) | 14863 of 35274 |
| improved | 4793 of 5430 | 4793 of 4793 (100.0%) | 4793 of 4793 (100.0%) | 4636 of 4636 (100.0%) | 16866 of 35838 |

A line that is not in its metre to begin with is left out, since it has no verdict to keep. A word gets no diacritics when its reading has none that spell the word's own letters, or when it is in izafat; a line where no word gets any has no diacritic variant.

The diacritics column shows that correct marks do no harm. It does not show that marks choose a reading: the engine does not use them for that yet (R-LEX-010, #110), so marks that contradict the reading would pass too.

## Tiled lines without their metre

None.

## Corruptions still in their metre

None.

## Forms not tiled

None.
