# Generated corpora

Written by `packages/data/scripts/generated-corpora.ts --report` (WP-QA-03, architecture document §11 "Generated corpora") at 7f67519; do not edit by hand. Seed `zihaf-generated-1`, 10 tiled lines per form of each metre, one corruption of each base-form line. The parity profile tiles the regular and rubai metres only: it matches Hindi and zamzama metres with legacy's machines, which the oracle tests check (R-MTR-020).

- **Tiling:** words that the engine reads alone with one lexicon reading, taken from the development Ghalib text, tile a metre's pattern, or one of the variant forms its catalogue entry lists (R-MTR-002..004). The intended metre must be among the matches. A miss is a matcher or catalogue error.
- **Metamorphic:** an in-metre line (tiled, or a development line in its poem's metre) with its words given extra or doubled spaces, a ZWNJ at the end of each word, or diacritics from the reading the engine chose, keeps its verdict (level and set of metres), or the intended metre among its matches for diacritics (R-TOK-010, R-NRM-040).
- **Corruption:** one word of a tiled line dropped, added or replaced by a word of other weights, so that the line fits no form of its metre that the profile accepts (parity: both extra shorts in every metre, R-MTR-002, R-MTR-003), by construction. The truth (metre, operation, word) is known without labels. Over-acceptance is the share for which the engine still lists the true metre (BM-ACC-07). Islah accuracy on this set (BM-ACC-05) is below.

| Profile | Vocabulary | Tiled lines with their metre | Forms not tiled | Corruptions still in their metre | Corruptions given *fits* (any metre) |
|---|--:|--:|--:|--:|--:|
| parity | 1534 | 2990 of 2990 (100.0%) | 0 | 0 of 1410 (0.0%) | 267 (18.9%) |
| improved | 1785 | 3270 of 3270 (100.0%) | 0 | 56 of 1540 (3.6%) | 494 (32.1%) |

## Islah (BM-ACC-05)

The improved profile's islah (R-ISL-010, WP-ENG-08) on lines with one word broken. *Ghalib* is development lines that fit their poem's metre (Pritchett's, ADR-033), each broken the same way. The word columns are against the true metre's family, as when the user pins it (R-RNK-060), so a break that moves a line to another form of it is not seen; for a dropped word, either neighbour of the gap is right. *Word first* is the first word of the first fix; *word named* counts the words of every tied fix (R-ISL-030). The metre columns are with no metre given. The guesser weighs words the lexicon lacks (R-G2P-001), as on the site; the rest of this section is without it.

| Lines | Count | Word first | Word named | Words named | Metre first | Metre in top 3 | Metre in top 3, lines that fit no metre |
|---|--:|--:|--:|--:|--:|--:|--:|
| Generated | 1540 | 66.9% | 88.6% | 1.7 of 6.7 | 25.2% | 56.0% | 67.2% (1046) |
| Ghalib | 1712 | 65.4% | 90.9% | 1.9 of 8.2 | 25.1% | 53.0% | 70.9% (983) |
| Ghalib, with the guesser | 1712 | 65.1% | 90.7% | 1.9 of 8.2 | 25.0% | 52.7% | 70.4% (946) |

**In the poem.** The same 1712 Ghalib lines, each in its place in its ghazal with the other lines as written and no metre given (R-ISL-020). The poem's metre is clear and of the true family for 97.6% of them, clear and of another for 9, and not settled for 32, where the result is hedged. The true metre is in the first three listed on 97.9% of all 1712 (FR-ISL-01 asks for 95%). Over all 1712, a hedged line counting as a miss, the broken word is among the words named on 88.7% and first on 63.6%; 1.9 words are named on a line that is held to a metre. A line may be held to any metre of the family, so a break that moves it to another metre of the family is not seen.

**In a sher.** 1710 of the same lines, each with only the misra it is written beside and no metre given (R-ISL-020). The true metre is in the first three listed on 92.7% of them. The first metre listed is of the true family on 86.3%, and the words its fixes name include the broken one on 82.5%. Without the other misra the figures are 26.2% and 34.2%.

**What can be known.** A line out of its metre can often be mended in more than one word, and then nothing in the weights says which was broken. Only one word can explain 49.4% of the generated lines. A judge who knew exactly how the lines were broken, and chose the likeliest word each time, would be right on about 87.1% of them (`wordBound`, `packages/data/src/generated/islah.ts`). So FR-ISL-04 asks that the broken word be among the words named on 90% of lines, and the number of words named is given beside it.

## Words the lexicon lacks (R-ISL-040, BM-ACC-11)

Islah gives, for a word the lexicon lacks, the close words with which the line fits. One letter of one word is changed in each development Ghalib line that fits its poem's metre and is held to it, read with the guesser as on the site: for one with other dots, or for one of the same sound. The letters are drawn from sets the rule has too, so this shows what the lexicon and the metre let through, not how often people make such slips.

| Slip | Wrong dots | Same sound |
|---|--:|--:|
| It makes a word of the lexicon or one derived from it, not questioned | 513 of 2090 (24.5%) | 191 of 2091 (9.1%) |
| It makes an unknown word: the line still fits | 1541 of 1577 (97.7%) | 1738 of 1900 (91.5%) |
| It makes an unknown word: the right word is given | 1444 of 1577 (91.6%) | 1739 of 1900 (91.5%) |
| It makes an unknown word: it is the only word given | 1100 of 1577 (69.8%) | 1441 of 1900 (75.8%) |

Of the 2099 lines as written, 201 of 2099 (9.6%) have a word the lexicon lacks, and a close word is given on 60 of 2099 (2.9%), though nothing is wrong. So the note says only that the word is not in the lexicon, and never that it is a typo.

## Words that can be cut in two (R-LEX-030)

Ghalib's labelled development lines, each changed in one place so that a word outside the lexicon can be cut into two words of it, and read with the guesser as on the site. *Right* is by the labelled metre's family.

| Change | Lines | Right metre among the matches | Right metre first |
|---|--:|--:|--:|
| Two words typed as one | 2094 | 94.5% | 90.0% |
| A letter with the wrong dots | 1366 | 95.4% | 89.4% |
| A letter of the same sound | 908 | 87.2% | 79.3% |

## Izafat with no mark typed (R-CRW-012)

Ghalib's 168 labelled development ghazals, as typed and with every typed izafat mark taken off, as most typed and web text is written. Read as on the site, with the guesser for words the lexicon lacks. *Right* is by the labelled metre's family. The rule was tried and its word lists were checked on these lines, so this is not a held-out result.

| Case | Without the rule | With it |
|---|--:|--:|
| Marks off: a line's first metre is right | 1353 of 2160 (62.6%) | 1895 of 2160 (87.7%) |
| Marks off: a ghazal's metre is right | 105 of 168 (62.5%) | 165 of 168 (98.2%) |
| Marks off: a ghazal is given a wrong metre | 3 of 168 (1.8%) | 0 of 168 (0.0%) |
| As typed: a line's first metre is right | 2005 of 2160 (92.8%) | 2028 of 2160 (93.9%) |
| As typed: a ghazal's metre is right | 166 of 168 (98.8%) | 167 of 168 (99.4%) |
| A line with a broken word, marks as typed, still in its metre | 3 of 1712 (0.2%) | 3 of 1712 (0.2%) |

Of the 828 izafats supplied in the right metre with the marks off, 781 of 828 (94.3%) stand where a mark had been. Some of the others are izafats the text does not mark.

The rule could give one metre to lines that share none. Of 400 groups of 2 lines from different places, 38 are given a metre with the marks off and the rule on, and 42 with the marks typed and no rule. Of 400 groups of 4 lines from different places, 44 are given a metre with the marks off and the rule on, and 51 with the marks typed and no rule. Of 400 groups of 8 lines from different places, 7 are given a metre with the marks off and the rule on, and 8 with the marks typed and no rule.

## Metamorphic checks (BM-ACC-08)

Lines the engine places in their metre are changed in ways that should not change the verdict: extra and doubled spaces, a ZWNJ at the end of each word, or the diacritics of the reading the engine chose. With spaces and ZWNJ the line keeps its level and its set of metres; with diacritics it keeps the intended metre among the matches. The lines are the tiled lines above and the development lines of Ghalib, with Pritchett's metre.

| Profile | Lines in their metre | Whitespace kept | ZWNJ kept | Metre kept with diacritics | Words given diacritics |
|---|--:|--:|--:|--:|--:|
| parity | 4660 of 5150 | 4660 of 4660 (100.0%) | 4660 of 4660 (100.0%) | 4451 of 4451 (100.0%) | 14863 of 35274 |
| improved | 4982 of 5430 | 4982 of 4982 (100.0%) | 4982 of 4982 (100.0%) | 4795 of 4795 (100.0%) | 16744 of 37342 |

A line that is not in its metre to begin with is left out, since it has no verdict to keep. A word gets no diacritics when its reading has none that spell the word's own letters, or when it is in izafat; a line where no word gets any has no diacritic variant.

The diacritics column shows that correct marks do no harm. That marks choose a reading (R-LEX-010, improved profile) is checked with wrong ones: in 99 of these lines a word was typed with the marks of another of its readings. The reading the engine had chosen was removed in 75, stayed at a higher cost in 24, where a lexicon row of its weight has no marks, and stayed as it was in 0.

## Tiled lines without their metre

None.

## Corruptions still in their metre

| Profile | Line | Text |
|---|---|---|
| improved | hazaj-musamman-salim:base:7:drop | دیا دروازہ مانع کہتی عریانی مِل بد سَر |
| improved | hazaj-musamman-maqbuz-salim:base:2:replace | مَزِید رُک رہا تو ریشہ پیچ مایہ خوب ہُوں |
| improved | hazaj-musamman-maqbuz-salim:base:10:replace | گناہوں نکلا شیر زار زندگانی باری لکھ |
| improved | hazaj-musamman-akhrab-makfuf-mahzuf-4:base:4:drop | حجرہ ہنسی عشوہ غضب پَر نَے جل چل |
| improved | hazaj-musaddas-akhrab-maqbuz-mahzuf:base:8:drop | فردا رسن فِگار دیکھوں |
| improved | hazaj-murabba-mahzuf:base:5:replace | کِسے ور معاصی |
| improved | hazaj-murabba-mahzuf-muzaaf:base:1:replace | زبوں یہ خندہ سہل قلم غازہ کواکب |
| improved | rajaz-musamman-salim:base:7:drop | تہمت نَے لہنا مانند کہتی غم خاموشی گل |
| improved | ramal-musamman-salim-makhbun-mahzuf-2:base:1:replace | نُمو غالب جو نصیحت پڑا حق ز مگر |
| improved | ramal-musamman-salim-makhbun-mahzuf-2:base:3:replace | ہمیں پُر میں گنہ فصل فراغت کہاں ہر |
| improved | ramal-musamman-makhbun-mahzuf-maqtu:base:1:replace | محو نکتہ گنہ جز وہاں روئیں ہوگا |
| improved | ramal-musaddas-makhbun-mahzuf-2:base:6:replace | وہی غفلت نے میں کو لب گسل |
| improved | ramal-musaddas-makhbun-mahzuf-musakkan-2:base:5:drop | عدو واماندگی طُرّہ گز |
| improved | mutaqarib-musamman-salim-muzaaf:base:7:replace | جو کہنے مبادا گزر ملنا حمزہ تحّمل کفن نوشی بیضہ تازہ دو |
| improved | mutaqarib-musamman-asram-maqbuz:base:4:replace | کھل ہوئے بیش بز جو سِتم ہُوں |
| improved | mutaqarib-musamman-asram-maqbuz-mahzuf-muzaaf:base:3:drop | شعر شفا نئے پشت حُسود بجا سفر کدہ عذر تھی پینس |
| improved | mutadarik-musamman-salim-maqtu:base:3:replace | یاس خس گدائی ہو تُو کہیں شب |
| improved | muzare-musamman-makfuf-mahzuf:base:9:replace | شفق یاری دیکھنا گنہ زنگ زیادہ رک |
| improved | muzare-musamman-akhrab:base:8:replace | تازہ شرر تقاضا زلف قماش بارے |
| improved | muzare-musamman-akhrab-mahzuf:base:6:replace | گل زیست طوطی تہمت خرچ شرار پل |
| improved | mujtass-musamman-makhbun:base:3:drop | فریبی خلش عقل بد بقا ہمیں صورت |
| improved | mujtass-musamman-makhbun-mahzuf-musakkan-2:base:7:drop | جدائی طلبی مرتبہ سبب بالی |
| improved | mujtass-musamman-makhbun-mahzuf-musakkan-2:base:8:drop | فشانی رفتہ خاموش کاسہ عاشق |
| improved | mujtass-musaddas-makhbun-2:base:4:replace | ہے دن رہا حال سعی مدّعی |
| improved | munsareh-musamman-salim:base:3:replace | باہم کفن حق لطف حائل درازی ٹھہرا دو |
| improved | munsareh-musamman-matvi-maksuf:base:4:replace | عکس ور پشت پس خوابی نکالا سے کل |
| improved | munsareh-musamman-matvi-manhur:base:10:drop | زخم خریدار بندہ گزر جل |
| improved | muqtazab-musamman-salim:base:1:replace | کم موقوف دامن تھی ناخوش دود ہمیشہ گری |
| improved | muqtazab-musamman-salim:base:6:drop | باطن کو گرفتار چپ گِل دو بسمل کا حد |
| improved | sari-musaddas-makhbun-maksuf:base:8:replace | ہیچ مصوّر ہیں خدائی واجب |
| improved | khafif-musamman-salim:base:7:drop | ور پہلو مل بدی طُرّہ باہر مستانہ کن |
| improved | khafif-musaddas-makhbun-mahzuf-2:base:6:drop | روش یاس رہگزار زہے |
| improved | madid-musamman-salim:base:4:replace | گم تتار خود شبستان بانی ناز تن |
| improved | madid-musamman-makhbun-2:base:7:replace | گیا حال ماتم رہا دوزخ مَرے بد |
| improved | madid-musamman-makhbun-4:base:8:replace | ہوئے خُوشتر تہی جو رکھ سوز ز قلم |
| improved | madid-musamman-makhbun-4:base:9:replace | سے پیو سینہ پہلو زنگار قدح |
| improved | basit-musamman-salim:base:6:drop | کثرت حذر وحشی نغمہ دب خُود طرب |
| improved | qarib-musaddas-salim:base:2:replace | سَمَندر رک عقوبت زرد دماغی |
| improved | jadid-musaddas-salim:base:2:replace | ماہ ڈوبی ماریے صد زیِر صد |
| improved | jadid-musaddas-salim:base:10:drop | لہنا لگن کس کنج کن واعظ نگہ |
| improved | hazaj-murabba-salim:base:2:replace | تَن دامن بجا شانہ |
| improved | hazaj-murabba-salim:base:8:replace | نشیب ریختہ وائے |
| improved | hazaj-murabba-salim-2:base:2:replace | طراوش عالم مطلق |
| improved | ramal-murabba-salim:base:4:replace | مغفرت ظلم برابر |
| improved | ramal-murabba-salim:base:5:drop | کف دستار ضد زن |
| improved | hazaj-murabba-mahzuf-2:base:2:replace | معنی مُردہ جہاں |
| improved | rubai-hazaj-musamman-akhrab-makfuf-majbub:base:8:replace | مذکور دو ہمت کبھی دیوانہ بال |
| improved | rubai-hazaj-musamman-akhrab-maqbuz-abtar:base:10:drop | کافر ر شمار دشمنی رسوا |
| improved | rubai-hazaj-musamman-akhram-ashtar-abtar:base:1:drop | منزِل خاک خوش ملیں ذلت جز |
| improved | rubai-hazaj-musamman-akhrab-akhram-abtar:base:3:drop | نسبت دیئے گردُوں پیری مونس |
| improved | rubai-hazaj-musamman-akhram-akhrab-majbub:base:4:drop | کوثر کھویا نومیدی جم جل |
| improved | rubai-hazaj-musamman-akhram-abtar:base:2:drop | شب بن قیمت ناخوش نخوت |
| improved | rubai-hazaj-musamman-akhram-abtar:base:8:drop | ود ہیں خس پیری باطن ہی |
| improved | rubai-hazaj-musamman-akhram-abtar:base:9:drop | سَر پستی پردہ راضی مضطر |
| improved | rubai-hazaj-musamman-akhram-akhrab-makfuf-majbub:base:7:drop | تو دنیا جاری ولیکن لگی پس |
| improved | mutaqarib-musaddas-muzaaf-maqbuz-aslam:base:8:replace | ولے زمانہ وفا مَرے مدعی جوہر |

## Forms not tiled

None.
