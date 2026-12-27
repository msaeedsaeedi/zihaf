# Generated corpora

Written by `packages/data/scripts/generated-corpora.ts --report` (WP-QA-03, architecture document §11 "Generated corpora") at 6c8fc41; do not edit by hand. Seed `zihaf-generated-1`, 10 tiled lines per form of each metre, one corruption of each base-form line. The parity profile tiles the regular and rubai metres only: it matches Hindi and zamzama metres with legacy's machines, which the oracle tests check (R-MTR-020).

- **Tiling:** words that the engine reads alone with one lexicon reading, taken from the development Ghalib text, tile a metre's pattern, or one of the variant forms its catalogue entry lists (R-MTR-002..004). The intended metre must be among the matches. A miss is a matcher or catalogue error.
- **Metamorphic:** an in-metre line (tiled, or a development line in its poem's metre) with its words given extra or doubled spaces, a ZWNJ at the end of each word, or diacritics from the reading the engine chose, keeps its verdict (level and set of metres), or the intended metre among its matches for diacritics (R-TOK-010, R-NRM-040).
- **Corruption:** one word of a tiled line dropped, added or replaced by a word of other weights, so that the line fits no form of its metre that the profile accepts (parity: both extra shorts in every metre, R-MTR-002, R-MTR-003), by construction. The truth (metre, operation, word) is known without labels. Over-acceptance is the share for which the engine still lists the true metre (BM-ACC-07). Islah accuracy on this set (BM-ACC-05) is below.

| Profile | Vocabulary | Tiled lines with their metre | Forms not tiled | Corruptions still in their metre | Corruptions given *fits* (any metre) |
|---|--:|--:|--:|--:|--:|
| parity | 1534 | 2990 of 2990 (100.0%) | 0 | 0 of 1410 (0.0%) | 267 (18.9%) |
| improved | 1784 | 3270 of 3270 (100.0%) | 0 | 59 of 1540 (3.8%) | 473 (30.7%) |

## Islah (BM-ACC-05)

The improved profile's islah (R-ISL-010, WP-ENG-08) on lines with one word broken. *Ghalib* is development lines that fit their poem's metre (Pritchett's, ADR-033), each broken the same way. The word columns are against the true metre's family, as when the user pins it (R-RNK-060), so a break that moves a line to another form of it is not seen; for a dropped word, either neighbour of the gap is right. *Word first* is the first word of the first fix; *word named* counts the words of every tied fix (R-ISL-030). The metre columns are with no metre given. The guesser weighs words the lexicon lacks (R-G2P-001), as on the site; the rest of this section is without it.

| Lines | Count | Word first | Word named | Words named | Metre first | Metre in top 3 | Metre in top 3, lines that fit no metre |
|---|--:|--:|--:|--:|--:|--:|--:|
| Generated | 1540 | 67.3% | 89.1% | 1.7 of 6.7 | 27.9% | 54.4% | 65.6% (1067) |
| Ghalib | 1712 | 67.1% | 91.6% | 1.9 of 8.2 | 22.6% | 54.0% | 70.9% (984) |
| Ghalib, with the guesser | 1712 | 66.9% | 91.4% | 1.9 of 8.2 | 22.5% | 53.9% | 70.9% (946) |

**In the poem.** The same 1712 Ghalib lines, each in its place in its ghazal with the other lines as written and no metre given (R-ISL-020). The poem's metre is clear and of the true family for 97.6% of them, clear and of another for 8, and not settled for 33, where the result is hedged. The true metre is in the first three listed on 98.4% of all 1712 (FR-ISL-01 asks for 95%). Over all 1712, a hedged line counting as a miss, the broken word is among the words named on 89.4% and first on 65.4%; 1.9 words are named on a line that is held to a metre. A line may be held to any metre of the family, so a break that moves it to another metre of the family is not seen.

**In a sher.** 1710 of the same lines, each with only the misra it is written beside and no metre given (R-ISL-020). The true metre is in the first three listed on 92.9% of them. The first metre listed is of the true family on 85.6%, and the words its fixes name include the broken one on 82.2%. Without the other misra the figures are 23.8% and 32.2%.

**What can be known.** A line out of its metre can often be mended in more than one word, and then nothing in the weights says which was broken. Only one word can explain 48.8% of the generated lines. A judge who knew exactly how the lines were broken, and chose the likeliest word each time, would be right on about 85.4% of them (`wordBound`, `packages/data/src/generated/islah.ts`). So FR-ISL-04 asks that the broken word be among the words named on 90% of lines, and the number of words named is given beside it.

## Words the lexicon lacks (R-ISL-040, BM-ACC-11)

Islah gives, for a word the lexicon lacks, the close words with which the line fits. One letter of one word is changed in each development Ghalib line that fits its poem's metre and is held to it, read with the guesser as on the site: for one with other dots, or for one of the same sound. The letters are drawn from sets the rule has too, so this shows what the lexicon and the metre let through, not how often people make such slips.

| Slip | Wrong dots | Same sound |
|---|--:|--:|
| It makes a word of the lexicon or one derived from it, not questioned | 513 of 2090 (24.5%) | 191 of 2091 (9.1%) |
| It makes an unknown word: the line still fits | 1541 of 1577 (97.7%) | 1737 of 1900 (91.4%) |
| It makes an unknown word: the right word is given | 1444 of 1577 (91.6%) | 1739 of 1900 (91.5%) |
| It makes an unknown word: it is the only word given | 1100 of 1577 (69.8%) | 1442 of 1900 (75.9%) |

Of the 2099 lines as written, 201 of 2099 (9.6%) have a word the lexicon lacks, and a close word is given on 60 of 2099 (2.9%), though nothing is wrong. So the note says only that the word is not in the lexicon, and never that it is a typo.

## Words that can be cut in two (R-LEX-030)

Ghalib's labelled development lines, each changed in one place so that a word outside the lexicon can be cut into two words of it, and read with the guesser as on the site. *Right* is by the labelled metre's family.

| Change | Lines | Right metre among the matches | Right metre first |
|---|--:|--:|--:|
| Two words typed as one | 2094 | 94.5% | 90.0% |
| A letter with the wrong dots | 1366 | 95.2% | 89.4% |
| A letter of the same sound | 908 | 87.1% | 79.3% |

## Izafat with no mark typed (R-CRW-012)

Ghalib's 168 labelled development ghazals, as typed and with every typed izafat mark taken off, as most typed and web text is written. Read as on the site, with the guesser for words the lexicon lacks. *Right* is by the labelled metre's family. The rule was tried and its word lists were checked on these lines, so this is not a held-out result.

| Case | Without the rule | With it |
|---|--:|--:|
| Marks off: a line's first metre is right | 1353 of 2160 (62.6%) | 1894 of 2160 (87.7%) |
| Marks off: a ghazal's metre is right | 105 of 168 (62.5%) | 165 of 168 (98.2%) |
| Marks off: a ghazal is given a wrong metre | 3 of 168 (1.8%) | 0 of 168 (0.0%) |
| As typed: a line's first metre is right | 2005 of 2160 (92.8%) | 2028 of 2160 (93.9%) |
| As typed: a ghazal's metre is right | 166 of 168 (98.8%) | 167 of 168 (99.4%) |
| A line with a broken word, marks as typed, still in its metre | 4 of 1712 (0.2%) | 4 of 1712 (0.2%) |

Of the 827 izafats supplied in the right metre with the marks off, 780 of 827 (94.3%) stand where a mark had been. Some of the others are izafats the text does not mark.

The rule could give one metre to lines that share none. Of 400 groups of 2 lines from different places, 38 are given a metre with the marks off and the rule on, and 42 with the marks typed and no rule. Of 400 groups of 4 lines from different places, 44 are given a metre with the marks off and the rule on, and 51 with the marks typed and no rule. Of 400 groups of 8 lines from different places, 7 are given a metre with the marks off and the rule on, and 8 with the marks typed and no rule.

## Metamorphic checks (BM-ACC-08)

Lines the engine places in their metre are changed in ways that should not change the verdict: extra and doubled spaces, a ZWNJ at the end of each word, or the diacritics of the reading the engine chose. With spaces and ZWNJ the line keeps its level and its set of metres; with diacritics it keeps the intended metre among the matches. The lines are the tiled lines above and the development lines of Ghalib, with Pritchett's metre.

| Profile | Lines in their metre | Whitespace kept | ZWNJ kept | Metre kept with diacritics | Words given diacritics |
|---|--:|--:|--:|--:|--:|
| parity | 4660 of 5150 | 4660 of 4660 (100.0%) | 4660 of 4660 (100.0%) | 4451 of 4451 (100.0%) | 14863 of 35274 |
| improved | 4982 of 5430 | 4982 of 4982 (100.0%) | 4982 of 4982 (100.0%) | 4802 of 4802 (100.0%) | 16728 of 37433 |

A line that is not in its metre to begin with is left out, since it has no verdict to keep. A word gets no diacritics when its reading has none that spell the word's own letters, or when it is in izafat; a line where no word gets any has no diacritic variant.

The diacritics column shows that correct marks do no harm. That marks choose a reading (R-LEX-010, improved profile) is checked with wrong ones: in 99 of these lines a word was typed with the marks of another of its readings. The reading the engine had chosen was removed in 75, stayed at a higher cost in 24, where a lexicon row of its weight has no marks, and stayed as it was in 0.

## Tiled lines without their metre

None.

## Corruptions still in their metre

| Profile | Line | Text |
|---|---|---|
| improved | hazaj-musamman-salim:base:7:drop | دیا دروازہ مانع کہتی عریانی مِل بد سَر |
| improved | hazaj-musamman-ashtar:base:1:replace | صبر گز ولیکن نل پنبہ گھبرا سَم سال |
| improved | hazaj-musamman-akhrab-salim:base:8:drop | حلقہ خوشی سی قد تَن زانو تجلّی مُند |
| improved | hazaj-musamman-akhrab-makfuf-mahzuf:base:1:replace | ہش گرمی فرق فسوں صحرا لیے نالاں |
| improved | hazaj-musamman-akhrab-makfuf-mahzuf-4:base:3:drop | دَر حجرہ ہنسی عشوہ پَر نَے جل چل |
| improved | hazaj-murabba-mahzuf:base:4:replace | دہن سَم شفق ہم |
| improved | hazaj-murabba-mahzuf-muzaaf:base:6:drop | وفاداری زر چپ رہی منظور پنبہ |
| improved | rajaz-musamman-matvi:base:4:replace | ناز عقوبت گئی جو ریختہ عقل ملیں لت |
| improved | rajaz-musamman-matvi-makhbun:base:4:drop | بین مُحبِّ گہر سُخن زندگی جُز طلب |
| improved | ramal-musamman-mahzuf:base:9:replace | ناتوانی شکل ہوگا داغ سے بز نَے سا |
| improved | ramal-musamman-mashkul:base:5:replace | لیجو گر ہے چہرہ یاب پئے سَرو چارہ رُک خُور |
| improved | ramal-musamman-makhbun:base:3:replace | ہو بہ ور غلطی دیکھوں طمانچہ گلا دفتر |
| improved | ramal-musaddas-makhbun-mahzuf:base:7:drop | ناک پانی مزہ باقی گرہ |
| improved | ramal-musaddas-makhbun-mahzuf-musakkan:base:10:drop | سیم فردا گنہ موسم خُور |
| improved | ramal-musaddas-makhbun-mahzuf-musakkan-2:base:1:drop | عدو واماندگی طُرّہ گز |
| improved | mutaqarib-musaddas-salim:base:8:replace | لیا کھویا نیک گہر در |
| improved | mutaqarib-murabba-aslam-salim-muzaaf:base:5:replace | مُند کی رب گر بیمار شب ہم |
| improved | mutadarik-musamman-makhbun:base:2:drop | جسے رزق دوا عَدم تری ور |
| improved | mutadarik-musamman-salim-maqtu:base:1:drop | پر تم تسلی بسر گرہ جُز |
| improved | kamil-musamman-salim:base:9:replace | کِسے دل گزارا نفی دِل پئے ناب مایہ گِلا گلا |
| improved | muzare-musamman-makfuf-mahzuf:base:8:replace | زدہ بند سَعی سر نئے سبز جب چُھری |
| improved | muzare-musamman-akhrab:base:2:replace | ساغر رقیب گز گِہ زار شکیب توسن |
| improved | muzare-musamman-akhrab-makfuf-mahzuf:base:10:replace | خواہش فسوں شرف وہاں خرچ قفس سنا |
| improved | mujtass-musamman-makhbun-2:base:7:drop | گری سزا رحمت وقت لیجو رک تپِش خطِّ |
| improved | mujtass-musamman-makhbun-mahzuf-2:base:2:drop | رفو لگی عیسی صدا مِرا یہی پھر |
| improved | mujtass-musamman-makhbun-mahzuf-musakkan-2:base:4:drop | روش غریبی باقی تمامی لت |
| improved | mujtass-musaddas-makhbun:base:7:replace | وگرنہ محو دو حال گُذر خلل |
| improved | munsareh-musamman-salim:base:7:drop | سیّارہ نوشی سا کیسا ہو کھوئے جانا مَیں |
| improved | munsareh-musamman-salim:base:8:replace | حالانکہ پر کعبہ تجاہل مقابل پوچھی تُو |
| improved | muqtazab-musamman-matvi:base:5:drop | سجدہ رشک فرق وطن کام مان کاری خطِّ |
| improved | sari-musaddas-makhbun-maksuf:base:2:replace | ہیچ مصوّر ہیں خدائی واجب |
| improved | sari-musaddas-makhbun-maksuf:base:7:drop | کُچھ راس رب خانہ بیضہ چہرہ |
| improved | khafif-musamman-salim:base:9:replace | موجزن مریم سر شہادت فشاں لال عجز لہنا |
| improved | khafif-musaddas-salim:base:1:drop | نار پستی عطر ہش دینا نے نے |
| improved | khafif-musaddas-salim:base:5:drop | درد جانوں خم لیجو والا جن نے |
| improved | khafif-musaddas-salim-makhbun-mahjuf:base:4:replace | کو صبا باد چپ حمزہ تھا |
| improved | madid-musamman-makhbun-2:base:1:replace | گیا حال ماتم رہا دوزخ مَرے بد |
| improved | madid-musamman-makhbun-5:base:2:replace | نئے نوش پئے خُود لیے سمجھا چاہے |
| improved | madid-musamman-salim-makhbun:base:8:replace | چھوٹا عاشق خودی لب باطن نُمو مِل |
| improved | qarib-musaddas-salim:base:1:drop | بشر حالانکہ ناخن کہتے شیوہ |
| improved | hazaj-murabba-ashtar:base:3:drop | جانوں جستہ ناخوش |
| improved | hazaj-murabba-ashtar-maqbuz:base:4:replace | قد دستی کھولنا |
| improved | ramal-musaddas-makhbun-2:base:6:replace | کار کوزہ گری عقل ز بلائیں |
| improved | tavil-murabba-salim:base:4:replace | علی ستد فارغ |
| improved | madid-murabba-salim:base:8:replace | بازو رہنا خنجر ہُوں |
| improved | jamil-murabba-salim:base:4:drop | فروغ عالی یگانہ گُل |
| improved | rubai-hazaj-musamman-akhrab-makfuf-abtar:base:2:drop | گزرے د بہاری سِوا رک ہمّت |
| improved | rubai-hazaj-musamman-akhram-ashtar-makfuf-majbub:base:7:drop | جادہ نالہ کل دوا کیش زبوں |
| improved | rubai-hazaj-musamman-akhram-ashtar-makfuf-majbub:base:9:drop | خط جنبش رخ بقا دار شفق |
| improved | rubai-hazaj-musamman-akhram-ashtar-abtar:base:10:replace | شش نالاں بس طول عادت سمجھا |
| improved | rubai-hazaj-musamman-akhrab-majbub:base:5:drop | گل کھٹکا کرو چادر جانی سُخن |
| improved | rubai-hazaj-musamman-akhram-akhrab-majbub:base:5:replace | مردن ناکامی سینہ خودی کچھ |
| improved | rubai-hazaj-musamman-akhram-akhrab-majbub:base:6:drop | فاقہ کُل رسوا پہلے کا مجھی |
| improved | rubai-hazaj-musamman-akhram-abtar:base:1:replace | لحظہ مینائی غم مینائی |
| improved | rubai-hazaj-musamman-akhram-abtar:base:2:drop | زانو ہے مَیں ہیں دربانی گم |
| improved | rubai-hazaj-musamman-akhram-abtar:base:4:replace | تھے پَر لکھ سَم دائم وسعت تن |
| improved | rubai-hazaj-musamman-akhram-abtar:base:8:drop | جم سوزن زانو گیسو کہنے |
| improved | rubai-hazaj-musamman-akhram-abtar:base:10:replace | سال جستہ مینائی مشرب |
| improved | rubai-hazaj-musamman-akhram-akhrab-abtar:base:7:drop | شایاں خطِّ مرنا گنہ بینا خم |

## Forms not tiled

None.
