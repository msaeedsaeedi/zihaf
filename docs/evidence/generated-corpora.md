# Generated corpora

Written by `packages/data/scripts/generated-corpora.ts --report` (WP-QA-03, architecture document §11 "Generated corpora") at f8bdf49; do not edit by hand. Seed `zihaf-generated-1`, 10 tiled lines per form of each metre, one corruption of each base-form line. The parity profile tiles the regular and rubai metres only: it matches Hindi and zamzama metres with legacy's machines, which the oracle tests check (R-MTR-020).

- **Tiling:** words that the engine reads alone with one lexicon reading, taken from the development Ghalib text, tile a metre's pattern, or one of the variant forms its catalogue entry lists (R-MTR-002..004). The intended metre must be among the matches. A miss is a matcher or catalogue error.
- **Metamorphic:** an in-metre line (tiled, or a development line in its poem's metre) with its words given extra or doubled spaces, a ZWNJ at the end of each word, or diacritics from the reading the engine chose, keeps its verdict (level and set of metres), or the intended metre among its matches for diacritics (R-TOK-010, R-NRM-040).
- **Corruption:** one word of a tiled line dropped, added or replaced by a word of other weights, so that the line fits no form of its metre that the profile accepts (parity: both extra shorts in every metre, R-MTR-002, R-MTR-003), by construction. The truth (metre, operation, word) is known without labels. Over-acceptance is the share for which the engine still lists the true metre (BM-ACC-07). Islah accuracy on this set (BM-ACC-05) is below.

| Profile | Vocabulary | Tiled lines with their metre | Forms not tiled | Corruptions still in their metre | Corruptions given *fits* (any metre) |
|---|--:|--:|--:|--:|--:|
| parity | 1534 | 2990 of 2990 (100.0%) | 0 | 0 of 1410 (0.0%) | 267 (18.9%) |
| improved | 1790 | 3270 of 3270 (100.0%) | 0 | 59 of 1540 (3.8%) | 488 (31.7%) |

## Islah (BM-ACC-05)

The improved profile's islah (R-ISL-010, WP-ENG-08) on lines with one word broken. *Ghalib* is development lines that fit their poem's metre (Pritchett's, ADR-033), each broken the same way. The word columns are against the true metre's family, as when the user pins it (R-RNK-060), so a break that moves a line to another form of it is not seen; for a dropped word, either neighbour of the gap is right. *Word first* is the first word of the first fix; *word named* counts the words of every tied fix (R-ISL-030). The metre columns are with no metre given. The guesser weighs words the lexicon lacks (R-G2P-001), as on the site; the rest of this section is without it.

| Lines | Count | Word first | Word named | Words named | Metre first | Metre in top 3 | Metre in top 3, lines that fit no metre |
|---|--:|--:|--:|--:|--:|--:|--:|
| Generated | 1540 | 67.1% | 89.6% | 1.7 of 6.7 | 25.4% | 55.5% | 67.6% (1052) |
| Ghalib | 1707 | 64.4% | 88.6% | 1.9 of 8.2 | 24.7% | 51.7% | 69.2% (1022) |
| Ghalib, with the guesser | 1707 | 64.3% | 88.6% | 1.9 of 8.2 | 24.4% | 51.6% | 69.3% (978) |

**In the poem.** The same 1707 Ghalib lines, each in its place in its ghazal with the other lines as written and no metre given (R-ISL-020). The poem's metre is clear and of the true family for 97.6% of them, clear and of another for 4, and not settled for 37, where the result is hedged. The true metre is in the first three listed on 97.7% of all 1707 (FR-ISL-01 asks for 95%). Over all 1707, a hedged line counting as a miss, the broken word is among the words named on 86.7% and first on 62.9%; 1.9 words are named on a line that is held to a metre. A line may be held to any metre of the family, so a break that moves it to another metre of the family is not seen.

**In a sher.** 1705 of the same lines, each with only the misra it is written beside and no metre given (R-ISL-020). The true metre is in the first three listed on 91.7% of them. The first metre listed is of the true family on 86.3%, and the words its fixes name include the broken one on 80.6%. Without the other misra the figures are 25.9% and 35.1%.

**What can be known.** A line out of its metre can often be mended in more than one word, and then nothing in the weights says which was broken. Only one word can explain 47.9% of the generated lines. A judge who knew exactly how the lines were broken, and chose the likeliest word each time, would be right on about 86.0% of them (`wordBound`, `packages/data/src/generated/islah.ts`). So FR-ISL-04 asks that the broken word be among the words named on 90% of lines, and the number of words named is given beside it.

## Words the lexicon lacks (R-ISL-040, BM-ACC-11)

Islah gives, for a word the lexicon lacks, the close words with which the line fits. One letter of one word is changed in each development Ghalib line that fits its poem's metre and is held to it, read with the guesser as on the site: for one with other dots, or for one of the same sound. The letters are drawn from sets the rule has too, so this shows what the lexicon and the metre let through, not how often people make such slips.

| Slip | Wrong dots | Same sound |
|---|--:|--:|
| It makes a word of the lexicon or one derived from it, not questioned | 521 of 2084 (25.0%) | 205 of 2085 (9.8%) |
| It makes an unknown word: the line still fits | 1523 of 1563 (97.4%) | 1730 of 1880 (92.0%) |
| It makes an unknown word: the right word is given | 1421 of 1563 (90.9%) | 1735 of 1880 (92.3%) |
| It makes an unknown word: it is the only word given | 1069 of 1563 (68.4%) | 1473 of 1880 (78.4%) |

Of the 2093 lines as written, 201 of 2093 (9.6%) have a word the lexicon lacks, and a close word is given on 59 of 2093 (2.8%), though nothing is wrong. So the note says only that the word is not in the lexicon, and never that it is a typo.

## Words that can be cut in two (R-LEX-030)

Ghalib's labelled development lines, each changed in one place so that a word outside the lexicon can be cut into two words of it, and read with the guesser as on the site. *Right* is by the labelled metre's family.

| Change | Lines | Right metre among the matches | Right metre first |
|---|--:|--:|--:|
| Two words typed as one | 2094 | 94.3% | 89.8% |
| A letter with the wrong dots | 1366 | 94.9% | 89.1% |
| A letter of the same sound | 908 | 86.9% | 78.7% |

## Izafat with no mark typed (R-CRW-012)

Ghalib's 168 labelled development ghazals, as typed and with every typed izafat mark taken off, as most typed and web text is written. Read as on the site, with the guesser for words the lexicon lacks. *Right* is by the labelled metre's family. The rule was tried and its word lists were checked on these lines, so this is not a held-out result.

| Case | Without the rule | With it |
|---|--:|--:|
| Marks off: a line's first metre is right | 1351 of 2160 (62.5%) | 1888 of 2160 (87.4%) |
| Marks off: a ghazal's metre is right | 105 of 168 (62.5%) | 163 of 168 (97.0%) |
| Marks off: a ghazal is given a wrong metre | 3 of 168 (1.8%) | 0 of 168 (0.0%) |
| As typed: a line's first metre is right | 2002 of 2160 (92.7%) | 2025 of 2160 (93.8%) |
| As typed: a ghazal's metre is right | 166 of 168 (98.8%) | 167 of 168 (99.4%) |
| A line with a broken word, marks as typed, still in its metre | 0 of 1707 (0.0%) | 0 of 1707 (0.0%) |

Of the 816 izafats supplied in the right metre with the marks off, 769 of 816 (94.2%) stand where a mark had been. Some of the others are izafats the text does not mark.

The rule could give one metre to lines that share none. Of 400 groups of 2 lines from different places, 38 are given a metre with the marks off and the rule on, and 42 with the marks typed and no rule. Of 400 groups of 4 lines from different places, 44 are given a metre with the marks off and the rule on, and 50 with the marks typed and no rule. Of 400 groups of 8 lines from different places, 7 are given a metre with the marks off and the rule on, and 8 with the marks typed and no rule.

## Metamorphic checks (BM-ACC-08)

Lines the engine places in their metre are changed in ways that should not change the verdict: extra and doubled spaces, a ZWNJ at the end of each word, or the diacritics of the reading the engine chose. With spaces and ZWNJ the line keeps its level and its set of metres; with diacritics it keeps the intended metre among the matches. The lines are the tiled lines above and the development lines of Ghalib, with Pritchett's metre.

| Profile | Lines in their metre | Whitespace kept | ZWNJ kept | Metre kept with diacritics | Words given diacritics |
|---|--:|--:|--:|--:|--:|
| parity | 4660 of 5150 | 4660 of 4660 (100.0%) | 4660 of 4660 (100.0%) | 4451 of 4451 (100.0%) | 14863 of 35274 |
| improved | 4977 of 5430 | 4977 of 4977 (100.0%) | 4977 of 4977 (100.0%) | 4798 of 4798 (100.0%) | 17493 of 37396 |

A line that is not in its metre to begin with is left out, since it has no verdict to keep. A word gets no diacritics when its reading has none that spell the word's own letters, or when it is in izafat; a line where no word gets any has no diacritic variant.

The diacritics column shows that correct marks do no harm. It does not show that marks choose a reading: the engine does not use them for that yet (R-LEX-010, #110), so marks that contradict the reading would pass too.

## Tiled lines without their metre

None.

## Corruptions still in their metre

| Profile | Line | Text |
|---|---|---|
| improved | hazaj-musamman-mahzuf:base:5:replace | مَلخ بُردہ سِوا خاموشی چھٹ زر جہاں دم |
| improved | hazaj-musamman-maqbuz:base:5:drop | سلیماں جزو شادمانی چل لیے قدح |
| improved | hazaj-musamman-akhrab-makfuf-salim:base:4:drop | قامت لگی موجود بخود بُت گرہ سوتا |
| improved | hazaj-musamman-akhrab-salim:base:5:drop | گوشت بدی بندہ مشرب دیئے گِہ چاہا |
| improved | hazaj-musamman-akhrab-salim:base:8:drop | حسرت خوشی سی قد توَام لئے بَن مانا |
| improved | hazaj-musamman-akhrab-makfuf-mahzuf-4:base:5:drop | غائب دبی باطن سحری جو ہستی |
| improved | hazaj-musaddas-salim:base:10:replace | وفا فریادی خیز فن تماشائی |
| improved | hazaj-musaddas-akhram-ashtar-mahzuf:base:7:replace | کہتے تب رہی چُھپانا |
| improved | rajaz-musamman-salim:base:10:replace | عشوہ نکلتے صبح جاناں ود تم مانا سبو |
| improved | rajaz-musamman-makhbun-matvi:base:8:replace | فگار واجب کل مِل ہَے باد مانگے ز طلب |
| improved | ramal-musamman-salim:base:4:replace | بات جانیں گھور باندھا لگ فضا لیک زُمرّد |
| improved | ramal-musamman-salim:base:8:replace | کف رم زانو معاصی مَیں کدھر خرمن جسے کا |
| improved | ramal-musamman-salim-makhbun-mahzuf-2:base:4:drop | کشی خطِّ جانا خطر غالیہ غالب جو |
| improved | ramal-musamman-makhbun:base:2:drop | بھلا محمل سا حیا فارسی کعبہ زمرد |
| improved | ramal-musaddas-mahzuf:base:6:drop | صد وابستہ عَدم یک لحظہ جب |
| improved | mutaqarib-musamman-asram-maqbuz-mahzuf-muzaaf:base:4:drop | دن بدی نَے بہشت ربا کشی من خفقانی کشی م تھی میں خطِّ |
| improved | mutaqarib-musaddas-salim:base:9:drop | تری تماشا درازی |
| improved | mutaqarib-musaddas-mahzuf:base:9:replace | ظہور قضا نغمہ خس |
| improved | mutadarik-musamman-salim:base:7:drop | لفظ گم بس مدّعا پیچ گم |
| improved | kamil-musamman-salim:base:1:replace | ہوئے خواہ گریہ پَر بشر مرا ٹیڑھا فصل جدا جگر |
| improved | vafir-musamman-salim:base:6:replace | نشاط بہائی غش نے حال حُور سرا زبان تہی |
| improved | mujtass-musamman-salim:base:6:drop | دُردی مکوکب جہت رُک رک ہجراں فنا یہ |
| improved | mujtass-musamman-makhbun-2:base:3:replace | جلال ہونا فرہاد رشتہ زندہ پُرگل |
| improved | mujtass-musamman-makhbun-2:base:5:replace | د جوش طرحی باری لب حُور سزا دل |
| improved | mujtass-musamman-makhbun-2:base:6:drop | حَذر بدی نسرین خونچکاں یُوں نگاہیں |
| improved | mujtass-musamman-makhbun-mahzuf-musakkan:base:5:replace | بدی حظِّ غلطی ناگہاں غزل پستی |
| improved | mujtass-musaddas-makhbun:base:1:replace | حریم عرصہ ہزار حرم حَسد |
| improved | munsareh-musaddas-matvi-maksuf:base:9:replace | بودا قلم باغ مستی جُدا |
| improved | sari-musaddas-makhbun-maksuf:base:7:drop | مطلق ہی جلتی بن سپہ سا |
| improved | khafif-musaddas-makhbun-mahzuf-maqtu:base:2:replace | بالی مت بن خُود طبیعت دم |
| improved | khafif-musaddas-makhbun-mahzuf-maqtu-2:base:6:drop | ہی دیئے شعلہ طرفہ نوکر |
| improved | tavil-musamman-salim-maqbuz:base:6:drop | گرانی کرتی عبادت کفن روش |
| improved | madid-musamman-makhbun-2:base:9:replace | پَر گم رونق لطف ہماری مرا حقِّ |
| improved | madid-musamman-makhbun-5:base:5:replace | پڑی گُزرے تہی کاش کریں سنگ رگ |
| improved | madid-musamman-salim-makhbun:base:3:drop | فاقہ گلخن در رہنے روزن دو نظر |
| improved | qarib-musaddas-salim:base:4:replace | نکلتے کھل بسر حج خم مُجھی گھر |
| improved | qarib-musaddas-salim:base:7:replace | ترستا چپ صبا بس سخت توَام |
| improved | mushakil-musaddas-salim:base:5:drop | ہستی تحصیل غنچہ خستگی خس |
| improved | hazaj-murabba-ashtar:base:6:drop | سات چل رہی من |
| improved | hazaj-murabba-ashtar-maqbuz:base:10:replace | گھور مدح پر پائے |
| improved | hazaj-murabba-salim:base:6:replace | لگی کاری دشنہ تنکا |
| improved | ramal-musaddas-makhbun-2:base:10:drop | ذرّہ کیسی کِسے شاید کشی یک |
| improved | hazaj-murabba-salim-2:base:10:drop | تُو گستاخی کنعاں گر |
| improved | kamil-murabba-salim:base:4:drop | لیا تشنہ ستد وطن |
| improved | tavil-murabba-salim:base:9:replace | پیو دشنہ تاب بَن |
| improved | hazaj-musamman-salim-muzaaf:base:7:replace | نَے عارف جلوہ ہَے کاسہ بیاباں بام دِلبر خوابی حقِّ جاتا چھپنا سایہ نَے گیرائی پیمائی |
| improved | hazaj-musamman-salim-muzaaf:base:10:replace | تمھاری غش پشیماں فرد خانہ بِن نوکر نشو پیغارہ مبارک ذات یعنی زیست سکتا پچ |
| improved | rubai-hazaj-musamman-akhrab-makfuf-abtar:base:1:drop | چاہا ہے گُریزاں تہی بِن گل |
| improved | rubai-hazaj-musamman-akhrab-makfuf-abtar:base:7:drop | سن کشی خودبیں خوشا تھا جنگل تھا |
| improved | rubai-hazaj-musamman-akhrab-maqbuz-makfuf-majbub:base:7:replace | قیس زبوں شرم گنج شامل رہا بر |
| improved | rubai-hazaj-musamman-akhram-ashtar-makfuf-majbub:base:4:drop | ویرانہ تب تب شرر پڑھ گرہ شق |
| improved | rubai-hazaj-musamman-akhram-ashtar-abtar:base:9:replace | سوتا خانہ وَش رُبا سائل کھل |
| improved | rubai-hazaj-musamman-akhrab-akhram-abtar:base:2:replace | جوئے رہا معلوم شاید وش بجلی |
| improved | rubai-hazaj-musamman-akhrab-akhram-abtar:base:4:drop | کمتر جو نکوہش ہوں جاری خس |
| improved | rubai-hazaj-musamman-akhram-akhrab-majbub:base:1:drop | تن بالیں بادہ تلوار ولی |
| improved | rubai-hazaj-musamman-akhram-akhrab-majbub:base:10:drop | غنچہ لب شب بندہ قدرت دب |
| improved | rubai-hazaj-musamman-akhram-abtar:base:1:replace | مخمور کوشش بانی ظلمت بیٹھا |
| improved | rubai-hazaj-musamman-akhram-abtar:base:5:replace | نامے دِن شرط مضطر مستانہ |
| improved | rubai-hazaj-musamman-akhram-abtar:base:7:replace | کہنے پیغارہ زر تنہائی |

## Forms not tiled

None.
