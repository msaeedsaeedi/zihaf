# Generated corpora

Written by `packages/data/scripts/generated-corpora.ts --report` (WP-QA-03, architecture document §11 "Generated corpora") at 6dd61ef; do not edit by hand. Seed `zihaf-generated-1`, 10 tiled lines per form of each metre, one corruption of each base-form line. The parity profile tiles the regular and rubai metres only: it matches Hindi and zamzama metres with legacy's machines, which the oracle tests check (R-MTR-020).

- **Tiling:** words that the engine reads alone with one lexicon reading, taken from the development Ghalib text, tile a metre's pattern, or one of the variant forms its catalogue entry lists (R-MTR-002..004). The intended metre must be among the matches. A miss is a matcher or catalogue error.
- **Metamorphic:** an in-metre line (tiled, or a development line in its poem's metre) with its words given extra or doubled spaces, a ZWNJ at the end of each word, or diacritics from the reading the engine chose, keeps its verdict (level and set of metres), or the intended metre among its matches for diacritics (R-TOK-010, R-NRM-040).
- **Corruption:** one word of a tiled line dropped, added or replaced by a word of other weights, so that the line fits no form of its metre that the profile accepts (parity: both extra shorts in every metre, R-MTR-002, R-MTR-003), by construction. The truth (metre, operation, word) is known without labels. Over-acceptance is the share for which the engine still lists the true metre (BM-ACC-07). Islah accuracy on this set (BM-ACC-05) is below.

| Profile | Vocabulary | Tiled lines with their metre | Forms not tiled | Corruptions still in their metre | Corruptions given *fits* (any metre) |
|---|--:|--:|--:|--:|--:|
| parity | 1530 | 2990 of 2990 (100.0%) | 0 | 0 of 1410 (0.0%) | 261 (18.5%) |
| improved | 1785 | 3270 of 3270 (100.0%) | 0 | 62 of 1540 (4.0%) | 509 (33.1%) |

## Islah (BM-ACC-05)

The improved profile's islah (R-ISL-010, WP-ENG-08) on lines with one word broken. *Ghalib* is development lines that fit their poem's metre (Pritchett's, ADR-033), each broken the same way. The word columns are against the true metre's family, as when the user pins it (R-RNK-060), so a break that moves a line to another form of it is not seen; for a dropped word, either neighbour of the gap is right. *Word first* is the first word of the first fix; *word named* counts the words of every tied fix (R-ISL-030). The metre columns are with no metre given. The guesser weighs words the lexicon lacks (R-G2P-001), as on the site; the rest of this section is without it.

| Lines | Count | Word first | Word named | Words named | Metre first | Metre in top 3 | Metre in top 3, lines that fit no metre |
|---|--:|--:|--:|--:|--:|--:|--:|
| Generated | 1540 | 63.5% | 86.7% | 1.7 of 6.7 | 25.0% | 54.6% | 66.2% (1031) |
| Ghalib | 1715 | 66.0% | 89.7% | 1.9 of 8.2 | 25.3% | 55.5% | 71.1% (1042) |
| Ghalib, with the guesser | 1715 | 65.6% | 89.6% | 1.9 of 8.2 | 25.1% | 55.4% | 71.0% (1000) |

**In the poem.** The same 1715 Ghalib lines, each in its place in its ghazal with the other lines as written and no metre given (R-ISL-020). The poem's metre is clear and of the true family for 98.1% of them, clear and of another for 4, and not settled for 29, where the result is hedged. The true metre is in the first three listed on 97.9% of all 1715 (FR-ISL-01 asks for 95%). Over all 1715, a hedged line counting as a miss, the broken word is among the words named on 88.0% and first on 64.9%; 1.9 words are named on a line that is held to a metre. A line may be held to any metre of the family, so a break that moves it to another metre of the family is not seen.

**In a sher.** 1713 of the same lines, each with only the misra it is written beside and no metre given (R-ISL-020). The true metre is in the first three listed on 92.8% of them. The first metre listed is of the true family on 87.4%, and the words its fixes name include the broken one on 82.6%. Without the other misra the figures are 26.6% and 36.6%.

**What can be known.** A line out of its metre can often be mended in more than one word, and then nothing in the weights says which was broken. Only one word can explain 47.7% of the generated lines. A judge who knew exactly how the lines were broken, and chose the likeliest word each time, would be right on about 85.7% of them (`wordBound`, `packages/data/src/generated/islah.ts`). So FR-ISL-04 asks that the broken word be among the words named on 90% of lines, and the number of words named is given beside it.

## Words the lexicon lacks (R-ISL-040, BM-ACC-11)

Islah gives, for a word the lexicon lacks, the close words with which the line fits. One letter of one word is changed in each development Ghalib line that fits its poem's metre and is held to it, read with the guesser as on the site: for one with other dots, or for one of the same sound. The letters are drawn from sets the rule has too, so this shows what the lexicon and the metre let through, not how often people make such slips.

| Slip | Wrong dots | Same sound |
|---|--:|--:|
| It makes a word of the lexicon or one derived from it, not questioned | 556 of 2093 (26.6%) | 201 of 2094 (9.6%) |
| It makes an unknown word: the line still fits | 1500 of 1537 (97.6%) | 1727 of 1893 (91.2%) |
| It makes an unknown word: the right word is given | 1407 of 1537 (91.5%) | 1750 of 1893 (92.4%) |
| It makes an unknown word: it is the only word given | 1034 of 1537 (67.3%) | 1462 of 1893 (77.2%) |

Of the 2102 lines as written, 201 of 2102 (9.6%) have a word the lexicon lacks, and a close word is given on 60 of 2102 (2.9%), though nothing is wrong. So the note says only that the word is not in the lexicon, and never that it is a typo.

## Words that can be cut in two (R-LEX-030)

Ghalib's labelled development lines, each changed in one place so that a word outside the lexicon can be cut into two words of it, and read with the guesser as on the site. *Right* is by the labelled metre's family.

| Change | Lines | Right metre among the matches | Right metre first |
|---|--:|--:|--:|
| Two words typed as one | 2094 | 94.7% | 90.1% |
| A letter with the wrong dots | 1366 | 95.5% | 89.5% |
| A letter of the same sound | 908 | 87.2% | 79.4% |

## Izafat with no mark typed (R-CRW-012)

Ghalib's 168 labelled development ghazals, as typed and with every typed izafat mark taken off, as most typed and web text is written. Read as on the site, with the guesser for words the lexicon lacks. *Right* is by the labelled metre's family. The rule was tried and its word lists were checked on these lines, so this is not a held-out result.

| Case | Without the rule | With it |
|---|--:|--:|
| Marks off: a line's first metre is right | 1353 of 2160 (62.6%) | 1899 of 2160 (87.9%) |
| Marks off: a ghazal's metre is right | 105 of 168 (62.5%) | 165 of 168 (98.2%) |
| Marks off: a ghazal is given a wrong metre | 3 of 168 (1.8%) | 0 of 168 (0.0%) |
| As typed: a line's first metre is right | 2008 of 2160 (93.0%) | 2031 of 2160 (94.0%) |
| As typed: a ghazal's metre is right | 166 of 168 (98.8%) | 167 of 168 (99.4%) |
| A line with a broken word, marks as typed, still in its metre | 0 of 1715 (0.0%) | 0 of 1715 (0.0%) |

Of the 838 izafats supplied in the right metre with the marks off, 791 of 838 (94.4%) stand where a mark had been. Some of the others are izafats the text does not mark.

The rule could give one metre to lines that share none. Of 400 groups of 2 lines from different places, 38 are given a metre with the marks off and the rule on, and 42 with the marks typed and no rule. Of 400 groups of 4 lines from different places, 43 are given a metre with the marks off and the rule on, and 51 with the marks typed and no rule. Of 400 groups of 8 lines from different places, 6 are given a metre with the marks off and the rule on, and 9 with the marks typed and no rule.

## Metamorphic checks (BM-ACC-08)

Lines the engine places in their metre are changed in ways that should not change the verdict: extra and doubled spaces, a ZWNJ at the end of each word, or the diacritics of the reading the engine chose. With spaces and ZWNJ the line keeps its level and its set of metres; with diacritics it keeps the intended metre among the matches. The lines are the tiled lines above and the development lines of Ghalib, with Pritchett's metre.

| Profile | Lines in their metre | Whitespace kept | ZWNJ kept | Metre kept with diacritics | Words given diacritics |
|---|--:|--:|--:|--:|--:|
| parity | 4660 of 5150 | 4660 of 4660 (100.0%) | 4660 of 4660 (100.0%) | 4451 of 4451 (100.0%) | 14937 of 35182 |
| improved | 4985 of 5430 | 4985 of 4985 (100.0%) | 4985 of 4985 (100.0%) | 4801 of 4801 (100.0%) | 16727 of 37406 |

A line that is not in its metre to begin with is left out, since it has no verdict to keep. A word gets no diacritics when its reading has none that spell the word's own letters, or when it is in izafat; a line where no word gets any has no diacritic variant.

The diacritics column shows that correct marks do no harm. That marks choose a reading (R-LEX-010, improved profile) is checked with wrong ones: in 99 of these lines a word was typed with the marks of another of its readings. The reading the engine had chosen was removed in 75, stayed at a higher cost in 24, where a lexicon row of its weight has no marks, and stayed as it was in 0.

## Tiled lines without their metre

None.

## Corruptions still in their metre

| Profile | Line | Text |
|---|---|---|
| improved | hazaj-musamman-salim:base:4:drop | عَدم قط پستی سائے رزق پس خاموشی دریا |
| improved | hazaj-musamman-mahzuf:base:6:replace | فقط جاتی خوشا فرق نئے بھوپال بالش |
| improved | hazaj-musamman-maqbuz:base:2:replace | نبرد زلف لاف مریم نہال عام کو |
| improved | hazaj-musamman-maqbuz-salim:base:2:drop | پشیماں مایہ گیرائی رخ مدار حجّت خود |
| improved | hazaj-musamman-akhrab-salim:base:8:replace | جانیں دبی بُلبل وَش بس ر پیا ورنہ |
| improved | hazaj-musamman-akhrab-makfuf-mahzuf-3:base:9:drop | لحظہ رہو ہستی نسرین قراری |
| improved | ramal-musamman-mahzuf:base:5:drop | شعلہ حاجت نشینی کھول کوشش خوردگاں |
| improved | ramal-musamman-makhbun-mahzuf-maqtu:base:4:replace | ریشہ دور ہمیں سجدہ لگی گردش خوش تھی |
| improved | ramal-musaddas-salim:base:7:replace | مِل تلے زاری جرأت کر گہر پھر |
| improved | ramal-musaddas-mahzuf:base:5:replace | دَھول غیب خواستہ کائی نگوں |
| improved | ramal-musaddas-mahzuf:base:6:replace | دیکھا کائی تن رشتہ کب یُوں خط |
| improved | ramal-musaddas-makhbun-mahzuf-2:base:7:drop | پڑا دل عدم پیش حنا |
| improved | ramal-musaddas-makhbun-mahzuf-musakkan-2:base:7:replace | لگی فرسا کہوں صد چین دم |
| improved | ramal-musaddas-makhbun:base:4:drop | ملیں گزری گنہ تحفہ عدو رم |
| improved | mutaqarib-musamman-mahzuf:base:8:replace | کشائش نمونہ بز رُک ترے |
| improved | mutaqarib-musamman-asram-maqbuz:base:8:replace | کھول گئی چلیں سرمہ بینا |
| improved | mutaqarib-musaddas-mahzuf:base:3:replace | رسائی کاری قلم |
| improved | mutadarik-musamman-salim:base:7:replace | پر محبت سزا خوردگاں کن شرم |
| improved | mutadarik-musamman-salim-maqtu:base:2:drop | گز پڑی حجرہ تلخ تاب بدی |
| improved | mutadarik-musamman-salim-maqtu:base:9:drop | قطرہ پھِر پَر دروازہ پردہ لہنا تُو |
| improved | mutadarik-musaddas-salim:base:6:drop | کف صد ستد کشمکش |
| improved | mujtass-musamman-makhbun-mahzuf:base:6:drop | سا لال بادہ وُہ تنہائی نوشی تر خودی |
| improved | mujtass-musamman-makhbun-mahzuf:base:8:drop | فریب دِل مناجات نیشتر پیا تک |
| improved | mujtass-musamman-makhbun-mahzuf-musakkan:base:4:drop | صبا عجب نگہ خامشی حَذر تابی |
| improved | mujtass-musamman-makhbun-mahzuf-musakkan:base:10:replace | بہائی طور وہی جانا غم سرکش تِس |
| improved | mujtass-musamman-makhbun-mahzuf-musakkan-2:base:1:drop | گزشتہ تر شکل ور محبّت رب |
| improved | mujtass-musamman-makhbun-mahzuf-musakkan-2:base:2:replace | بعید کش رخسار خودبیں کامل ضد |
| improved | mujtass-musamman-makhbun-mahzuf-musakkan-2:base:3:replace | کی رستہ ہر حاجت بسر رُبا ناخوش |
| improved | mujtass-musaddas-makhbun:base:2:drop | کرشمہ ہیچ خلل پیشہ سبب |
| improved | munsareh-musamman-salim:base:9:replace | تحریر چاہو کے ڈر تو خود وسعت تن قطرہ |
| improved | munsareh-musamman-matvi-maksuf:base:3:replace | سا ور مخمور لگ تیز سَمَندر کِسے |
| improved | munsareh-musamman-matvi-maksuf:base:9:replace | لکھ نگہ شکل فزا گز سکا چھڑکیں ہی ہش |
| improved | muqtazab-musamman-matvi:base:9:replace | نخشب فِدا رہا تجھ جز قدح عتاب فغاں |
| improved | sari-musaddas-matvi-maksuf:base:1:drop | خستگی عطر لیا رفتہ سُن |
| improved | khafif-musaddas-salim:base:1:replace | ہوتا طُرّہ نسبت ہُوں شش رک وحشی |
| improved | tavil-musamman-maqbuz:base:2:replace | زمانے زبان نل تمامی چار دو |
| improved | madid-musamman-makhbun:base:3:drop | گنہ رگ رفو تھوڑی مناجات عبث |
| improved | madid-musamman-makhbun-3:base:4:replace | پوچھی لائی شگفتہ صبا لحظہ مستی |
| improved | madid-musamman-makhbun-4:base:6:replace | گیا کس ہَے نفَس جو خُوشتر ر لگی |
| improved | qarib-musaddas-akhrab-makfuf:base:2:drop | مُردہ حذر پیشتر مصیبت |
| improved | qarib-musaddas-akhrab-makfuf:base:8:replace | تربت رہو صد کمال منکر |
| improved | mushakil-musaddas-salim:base:4:replace | راس شکل حقیقت خوب رسوا کو |
| improved | hazaj-murabba-ashtar:base:5:drop | سعی جاؤں سن ضد |
| improved | kamil-murabba-salim:base:8:drop | لیا تشنہ سخن وفا |
| improved | madid-murabba-salim:base:1:replace | تند تھی وہم حنا |
| improved | jamil-murabba-salim:base:2:replace | شکار پیمائی محرم سَر |
| improved | rubai-hazaj-musamman-akhrab-makfuf-majbub:base:3:replace | سینہ کہاں کا حد کہے دب شیوہ بال |
| improved | rubai-hazaj-musamman-akhrab-makfuf-abtar:base:9:replace | موجود سی بستگی عارف نغمہ |
| improved | rubai-hazaj-musamman-akhrab-maqbuz-makfuf-majbub:base:4:drop | جم خود غیب سبز مت دل لیے مِن |
| improved | rubai-hazaj-musamman-akhrab-maqbuz-makfuf-majbub:base:5:replace | پائے بد بیش بخش کیسی نگوں تجھ |
| improved | rubai-hazaj-musamman-akhram-ashtar-makfuf-majbub:base:5:drop | حق باہم یقین دیکھا نُمو کر |
| improved | rubai-hazaj-musamman-akhram-ashtar-makfuf-majbub:base:9:drop | تابی بندہ ناتوانی رہی حج |
| improved | rubai-hazaj-musamman-akhram-ashtar-abtar:base:10:replace | کف ہَے فُرقت حَسد مزید زاہد تُو |
| improved | rubai-hazaj-musamman-akhrab-akhram-abtar:base:1:drop | دِلّی حرم تُہمت عنقا خود سے |
| improved | rubai-hazaj-musamman-akhrab-akhram-abtar:base:6:replace | بدتر گنہ ناز پروانہ ہیں جُز |
| improved | rubai-hazaj-musamman-akhrab-majbub:base:3:drop | جرأت گِلا غش دَم مانِع جو بھلا |
| improved | rubai-hazaj-musamman-akhram-akhrab-majbub:base:8:drop | پس دریا ناکامی سنگ جُدا |
| improved | rubai-hazaj-musamman-akhram-abtar:base:1:drop | وَش قائل پردہ ہیں خستہ جو |
| improved | rubai-hazaj-musamman-akhram-abtar:base:2:drop | پیری باطن ہستی پستی کش |
| improved | rubai-hazaj-musamman-akhram-abtar:base:3:replace | بَر پَر مطلق ود کھٹکا باور |
| improved | rubai-hazaj-musamman-akhram-abtar:base:8:replace | ساز تابی کھوئے مانگے تھوڑی |
| improved | mutadarik-musamman-muzaaf-salim:base:6:replace | تُو جوانی بگڑنا مَیں حالت قیامت سُخن خودبیں کھِل مال سَم جو مجھ |

## Forms not tiled

None.
