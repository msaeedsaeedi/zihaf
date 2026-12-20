# Generated corpora

Written by `packages/data/scripts/generated-corpora.ts --report` (WP-QA-03, architecture document §11 "Generated corpora") at 0e874e6; do not edit by hand. Seed `zihaf-generated-1`, 10 tiled lines per form of each metre, one corruption of each base-form line. The parity profile tiles the regular and rubai metres only: it matches Hindi and zamzama metres with legacy's machines, which the oracle tests check (R-MTR-020).

- **Tiling:** words that the engine reads alone with one lexicon reading, taken from the development Ghalib text, tile a metre's pattern, or one of the variant forms its catalogue entry lists (R-MTR-002..004). The intended metre must be among the matches. A miss is a matcher or catalogue error.
- **Metamorphic:** an in-metre line (tiled, or a development line in its poem's metre) with its words given extra or doubled spaces, a ZWNJ at the end of each word, or diacritics from the reading the engine chose, keeps its verdict (level and set of metres), or the intended metre among its matches for diacritics (R-TOK-010, R-NRM-040). Known bugs are listed in `KNOWN_FAILURES` (metamorphic.ts) with their issue.
- **Corruption:** one word of a tiled line dropped, added or replaced by a word of other weights, so that the line fits no form of its metre that the profile accepts (parity: both extra shorts in every metre, R-MTR-002, R-MTR-003), by construction. The truth (metre, operation, word) is known without labels. Over-acceptance is the share for which the engine still lists the true metre (BM-ACC-07). Islah accuracy on this set (BM-ACC-05) is below.

| Profile | Vocabulary | Tiled lines with their metre | Forms not tiled | Corruptions still in their metre | Corruptions given *fits* (any metre) |
|---|--:|--:|--:|--:|--:|
| parity | 1534 | 2990 of 2990 (100.0%) | 0 | 0 of 1410 (0.0%) | 267 (18.9%) |
| improved | 1838 | 3270 of 3270 (100.0%) | 0 | 0 of 1540 (0.0%) | 325 (21.1%) |

## Islah (BM-ACC-05)

The improved profile's islah (R-ISL-010, WP-ENG-08) on lines with one word broken. *Ghalib* is development lines that fit their poem's metre (Pritchett's, ADR-033), each broken the same way. The word columns are against the true metre, as when the user pins it; for a dropped word, either neighbour of the gap is right. *Word first* is the first word of the first fix; *word named* counts the words of every tied fix (R-ISL-030). The metre columns are with no metre given.

| Lines | Count | Word first | Word named | Words named | Metre first | Metre in top 3 | Metre in top 3, lines that fit no metre |
|---|--:|--:|--:|--:|--:|--:|--:|
| Generated | 1540 | 66.1% | 94.8% | 2.0 of 7.0 | 24.4% | 51.1% | 59.0% (1215) |
| Ghalib | 1522 | 62.3% | 92.0% | 2.1 of 8.2 | 24.6% | 54.7% | 70.6% (928) |

**In the poem.** The same 1522 Ghalib lines, each in its place in its ghazal with the other lines as written and no metre given (R-ISL-020). The poem's metre is clear and of the true family for 97.1% of them, clear and of another for 4, and not settled for 40, where the result is hedged. Over all 1522, a hedged line counting as a miss, the broken word is among the words named on 87.0% and first on 59.1%; 2.0 words are named on a line that is held to a metre. A line may be held to any metre of the family, so a break that moves it to another metre of the family is not seen.

**In a sher.** 1520 of the same lines, each with only the misra it is written beside and no metre given (R-ISL-020). The first metre listed is of the true family on 79.9% of them, and the words its fixes name include the broken one on 77.5%. Without the other misra the figures are 25.7% and 36.1%.

**What can be known.** A line out of its metre can often be mended in more than one word, and then nothing in the weights says which was broken. Only one word can explain 45.1% of the generated lines. A judge who knew exactly how the lines were broken, and chose the likeliest word each time, would be right on about 83.9% of them (`wordBound`, `packages/data/src/generated/islah.ts`). So FR-ISL-04 asks that the broken word be among the words named on 90% of lines, and the number of words named is given beside it.

## The missing-zer hint (R-ISL-050)

Ghalib's 168 labelled development ghazals with every typed izafat mark taken off, as most typed and web text is written. A hint on a line is *right* when every word it names had a mark; a poem's is right when it names the labelled metre's family.

| Case | Hint given | Right |
|---|--:|--:|
| A line off its poem's metre once its marks are off | 226 of 279 (81.0%) | 216 of 226 (95.6%) |
| A whole ghazal left with no metre once its marks are off: the metre | 54 of 60 (90.0%) | 53 of 54 (98.1%) |
| The lines hinted in those ghazals: the words | 253 of 336 (75.3%) | 229 of 253 (90.5%) |
| A line with a broken word, marks as typed, in its poem | 79 of 1522 (5.2%) | none |

Read as on the site, with the guesser for words the lexicon lacks. Left out: 2 ghazals that are not in their labelled metre even as typed, 3 that fall into another metre or free verse once the marks are off, and 53 lines already off as typed, 10 of which get a hint; what those lines lack is not known.

In the last row the marks are as typed and a word was changed, so every hint counts as wrong, by definition: it would send the writer to a zer and not to the broken word. The broken lines are those of the islah section. Lines of different ghazals put together, marks off, have no metre to find; a hint is given for 17 of 373 (4.6%) of groups of 2, 29 of 383 (7.6%) of groups of 4, 6 of 398 (1.5%) of groups of 8, 2 of 400 (0.5%) of groups of 14. Some of those groups do share a metre by chance.

## Metamorphic checks (BM-ACC-08)

Lines the engine places in their metre are changed in ways that should not change the verdict. A whitespace or ZWNJ variant keeps the level and the set of metres; a diacritic variant, made from the reading the engine chose, keeps the intended metre among the matches. Development lines are Ghalib's, with Pritchett's metre, and the tiled lines above.

| Profile | Lines in their metre | Whitespace kept | ZWNJ kept | Diacritics kept (metre) | Failures a known bug explains | Failures not explained |
|---|--:|--:|--:|--:|--:|--:|
| parity | 4660 | 4660 of 4660 (100.0%) | 4660 of 4660 (100.0%) | 4451 of 4451 (100.0%) | 0 | 0 |
| improved | 4792 | 4792 of 4792 (100.0%) | 4214 of 4792 (87.9%) | 4639 of 4639 (100.0%) | 578 | 0 |

Known failures in improved: #211. The rule that names them is in `KNOWN_FAILURES` (`packages/data/src/generated/metamorphic.ts`). It is broader than the cause so far: it covers any line with an izafat word, the token و, or a word ending in ہ, ا, ر, ل or ب, so a new fault on such a line would also be reported as known.

## Tiled lines without their metre

None.

## Corruptions still in their metre

None.

## Forms not tiled

None.
