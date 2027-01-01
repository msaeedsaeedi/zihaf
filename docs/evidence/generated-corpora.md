# Generated corpora

Written by `packages/data/scripts/generated-corpora.ts --report` (WP-QA-03, architecture document §11 "Generated corpora") at e2303bc; do not edit by hand. Seed `zihaf-generated-1`, 10 tiled lines per form of each metre, one corruption of each base-form line. The parity profile tiles the regular and rubai metres only: it matches Hindi and zamzama metres with legacy's machines, which the oracle tests check (R-MTR-020).

- **Tiling:** words that the engine reads alone with one lexicon reading, taken from the development Ghalib text, tile a metre's pattern, or one of the variant forms its catalogue entry lists (R-MTR-002..004). The intended metre must be among the matches. A miss is a matcher or catalogue error.
- **Metamorphic:** an in-metre line (tiled, or a development line in its poem's metre) with its words given extra or doubled spaces, a ZWNJ at the end of each word, or diacritics from the reading the engine chose, keeps its verdict (level and set of metres), or the intended metre among its matches for diacritics (R-TOK-010, R-NRM-040).
- **Corruption:** one word of a tiled line dropped, added or replaced by a word of other weights, so that the line fits no form of its metre that the profile accepts (parity: both extra shorts in every metre, R-MTR-002, R-MTR-003), by construction. The truth (metre, operation, word) is known without labels. Over-acceptance is the share for which the engine still lists the true metre (BM-ACC-07). Islah accuracy on this set (BM-ACC-05) is below.

| Profile | Vocabulary | Tiled lines with their metre | Forms not tiled | Corruptions still in their metre | Corruptions given *fits* (any metre) |
|---|--:|--:|--:|--:|--:|
| parity | 1530 | 2990 of 2990 (100.0%) | 0 | 0 of 1410 (0.0%) | 261 (18.5%) |
| improved | 1777 | 3270 of 3270 (100.0%) | 0 | 67 of 1540 (4.4%) | 522 (33.9%) |

## Islah (BM-ACC-05)

The improved profile's islah (R-ISL-010, WP-ENG-08) on lines with one word broken. *Ghalib* is development lines that fit their poem's metre (Pritchett's, ADR-033), each broken the same way. The word columns are against the true metre's family, as when the user pins it (R-RNK-060), so a break that moves a line to another form of it is not seen; for a dropped word, either neighbour of the gap is right. *Word first* is the first word of the first fix; *word named* counts the words of every tied fix (R-ISL-030). The metre columns are with no metre given. The guesser weighs words the lexicon lacks (R-G2P-001), as on the site; the rest of this section is without it.

| Lines | Count | Word first | Word named | Words named | Metre first | Metre in top 3 | Metre in top 3, lines that fit no metre |
|---|--:|--:|--:|--:|--:|--:|--:|
| Generated | 1540 | 65.4% | 88.2% | 1.7 of 6.7 | 24.8% | 53.1% | 64.1% (1018) |
| Ghalib | 1715 | 65.1% | 90.7% | 1.9 of 8.2 | 24.0% | 54.0% | 70.5% (980) |
| Ghalib, with the guesser | 1715 | 64.9% | 90.4% | 1.9 of 8.2 | 23.5% | 53.8% | 70.6% (935) |

**In the poem.** The same 1715 Ghalib lines, each in its place in its ghazal with the other lines as written and no metre given (R-ISL-020). The poem's metre is clear and of the true family for 98.0% of them, clear and of another for 5, and not settled for 30, where the result is hedged. The true metre is in the first three listed on 97.9% of all 1715 (FR-ISL-01 asks for 95%). Over all 1715, a hedged line counting as a miss, the broken word is among the words named on 88.9% and first on 63.8%; 1.9 words are named on a line that is held to a metre. A line may be held to any metre of the family, so a break that moves it to another metre of the family is not seen.

**In a sher.** 1713 of the same lines, each with only the misra it is written beside and no metre given (R-ISL-020). The true metre is in the first three listed on 93.3% of them. The first metre listed is of the true family on 87.1%, and the words its fixes name include the broken one on 82.8%. Without the other misra the figures are 24.8% and 34.5%.

**What can be known.** A line out of its metre can often be mended in more than one word, and then nothing in the weights says which was broken. Only one word can explain 49.4% of the generated lines. A judge who knew exactly how the lines were broken, and chose the likeliest word each time, would be right on about 86.6% of them (`wordBound`, `packages/data/src/generated/islah.ts`). So FR-ISL-04 asks that the broken word be among the words named on 90% of lines, and the number of words named is given beside it.

## Words the lexicon lacks (R-ISL-040, BM-ACC-11)

Islah gives, for a word the lexicon lacks, the close words with which the line fits. One letter of one word is changed in each development Ghalib line that fits its poem's metre and is held to it, read with the guesser as on the site: for one with other dots, or for one of the same sound. The letters are drawn from sets the rule has too, so this shows what the lexicon and the metre let through, not how often people make such slips.

| Slip | Wrong dots | Same sound |
|---|--:|--:|
| It makes a word of the lexicon or one derived from it, not questioned | 556 of 2093 (26.6%) | 201 of 2094 (9.6%) |
| It makes an unknown word: the line still fits | 1500 of 1537 (97.6%) | 1728 of 1893 (91.3%) |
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
| A line with a broken word, marks as typed, still in its metre | 4 of 1715 (0.2%) | 4 of 1715 (0.2%) |

Of the 838 izafats supplied in the right metre with the marks off, 791 of 838 (94.4%) stand where a mark had been. Some of the others are izafats the text does not mark.

The rule could give one metre to lines that share none. Of 400 groups of 2 lines from different places, 38 are given a metre with the marks off and the rule on, and 42 with the marks typed and no rule. Of 400 groups of 4 lines from different places, 43 are given a metre with the marks off and the rule on, and 51 with the marks typed and no rule. Of 400 groups of 8 lines from different places, 7 are given a metre with the marks off and the rule on, and 9 with the marks typed and no rule.

## Metamorphic checks (BM-ACC-08)

Lines the engine places in their metre are changed in ways that should not change the verdict: extra and doubled spaces, a ZWNJ at the end of each word, or the diacritics of the reading the engine chose. With spaces and ZWNJ the line keeps its level and its set of metres; with diacritics it keeps the intended metre among the matches. The lines are the tiled lines above and the development lines of Ghalib, with Pritchett's metre.

| Profile | Lines in their metre | Whitespace kept | ZWNJ kept | Metre kept with diacritics | Words given diacritics |
|---|--:|--:|--:|--:|--:|
| parity | 4660 of 5150 | 4660 of 4660 (100.0%) | 4660 of 4660 (100.0%) | 4451 of 4451 (100.0%) | 14937 of 35182 |
| improved | 4985 of 5430 | 4985 of 4985 (100.0%) | 4985 of 4985 (100.0%) | 4799 of 4799 (100.0%) | 16651 of 37315 |

A line that is not in its metre to begin with is left out, since it has no verdict to keep. A word gets no diacritics when its reading has none that spell the word's own letters, or when it is in izafat; a line where no word gets any has no diacritic variant.

The diacritics column shows that correct marks do no harm. That marks choose a reading (R-LEX-010, improved profile) is checked with wrong ones: in 99 of these lines a word was typed with the marks of another of its readings. The reading the engine had chosen was removed in 75, stayed at a higher cost in 24, where a lexicon row of its weight has no marks, and stayed as it was in 0.

## Tiled lines without their metre

None.

## Corruptions still in their metre

| Profile | Line | Text |
|---|---|---|
| improved | hazaj-musamman-maqbuz:base:2:replace | جہت نجف کتر گداختہ مزے زن م خوش |
| improved | hazaj-musamman-akhrab-makfuf-mahzuf-4:base:2:drop | شامل کشی نالاں وہاں جانی دِل کِس |
| improved | hazaj-musamman-akhrab-makfuf-mahzuf-4:base:4:replace | نطق دو ہنسی عطر غنیمت پوچھی پھِر |
| improved | hazaj-musamman-akhrab-makfuf-mahzuf-4:base:6:replace | صہبا رم دریا م لڑائی غالبؔ سے |
| improved | hazaj-musaddas-mahzuf:base:6:replace | رعونت باغ داب ساز نغمہ |
| improved | hazaj-musaddas-akhrab-maqbuz-mahzuf:base:9:drop | دیوانگی صدا حنا ور |
| improved | hazaj-murabba-mahzuf-muzaaf:base:3:replace | یہی حلقہ کلیسا سَم غالبؔ کُجا ہیں |
| improved | rajaz-musamman-matvi:base:10:drop | سمجھیں تصّوف بدی گلشن سا حور حَذر |
| improved | rajaz-musamman-makhbun-matvi:base:4:replace | ولی محروم رہی گزارا ذرّہ یوں گسل |
| improved | rajaz-musaddas-salim:base:5:drop | تو ماریے نومیدی تقوی رشتہ |
| improved | rajaz-musaddas-matvi:base:10:drop | ٹپکا سی یافت سراسر دنوں ہو |
| improved | ramal-musamman-mahzuf:base:1:replace | بس یُوں کُچھ بینش رِہا کر شب کہن لطف بکف |
| improved | ramal-musamman-mahzuf:base:4:drop | بستگی چل دعوے جانا قِصّہ سَم کی مجھ |
| improved | ramal-musamman-mahzuf:base:7:replace | شعلہ شب طول نظّارے کے کُل خس جزو رب |
| improved | ramal-musamman-makhbun-mahzuf-maqtu:base:3:replace | سرمہ سیماب گِلا جرأت صد کرتی رخ |
| improved | ramal-musamman-makhbun-mahzuf-maqtu:base:9:replace | ساز دوست عدو ضد گِر کِسے نازک تشنہ |
| improved | ramal-musamman-makhbun-mahzuf-maqtu-2:base:8:drop | ہَے گزر کیسی گدائی پری فُرقت |
| improved | ramal-musamman-mashkul:base:2:replace | پیا خواستہ رخ زر ہنسی ذات برپا لیلیٰ |
| improved | ramal-musamman-makhbun:base:2:drop | سبو عنقا ہے بھلا سب کریں تند کفن رم |
| improved | ramal-musaddas-makhbun-mahzuf:base:3:drop | فکر کعبہ نجف حُور جسے |
| improved | ramal-musaddas-makhbun-mahzuf-musakkan:base:10:replace | جن بیمار زبوں کہتے جل |
| improved | mutaqarib-musamman-salim-muzaaf:base:8:replace | حنائی تری صاعقہ ڈالیے پیشہ سائے بیان جواہر گزر مِن |
| improved | mutaqarib-musamman-asram-maqbuz:base:2:replace | بخیہ عزیز بس فسوں حلقہ |
| improved | mutadarik-musaddas-salim:base:9:replace | موجزن خیز ہَے ر پری |
| improved | mutadarik-murabba-mukhalla-muzaaf:base:8:replace | سَر نافہ درماندگی میں سی |
| improved | kamil-musaddas-salim:base:7:replace | یہی راز خواستہ گوش کن گِل نقش تُجھ |
| improved | muzare-musamman-makfuf-mahzuf:base:3:drop | مسائل نیازی متقابل نگاہ ہی |
| improved | mujtass-musamman-makhbun-mahzuf:base:1:drop | فریبی نفی شور تا حیا تری چپ |
| improved | mujtass-musamman-makhbun-mahzuf-musakkan-2:base:9:drop | حرم نُمو نوشی جزو طوطی ہوں ہش |
| improved | mujtass-musaddas-makhbun-2:base:6:replace | خودی حُسن رسوا کدھر رسن |
| improved | munsareh-musamman-salim:base:7:drop | بھی مرتے گرمی غنچہ سَر سکا گستاخی تُو |
| improved | munsareh-musamman-matvi-manhur:base:5:replace | تازہ ہوں پُھول کا تو بیٹھا بھلا سن |
| improved | munsareh-musamman-matvi-manhur:base:6:drop | چوری وفاداری نکتہ جل سودا |
| improved | muqtazab-musamman-salim:base:8:drop | دلّی طبع ہوں جانوں قد یار تَن پیشہ سا |
| improved | muqtazab-musamman-matvi:base:10:replace | یُوں ترے وہاں صلے ماہ حد جہاں وُہ دیئے |
| improved | sari-musaddas-makhbun-maksuf:base:2:replace | ہیچ زیاں برسات ذرہ گُزرے |
| improved | khafif-musaddas-salim:base:3:drop | پنبہ خاکستر مکافات رہتا |
| improved | khafif-musaddas-salim:base:9:drop | سن گم نوشی خُور خندہ محمل |
| improved | khafif-musaddas-makhbun:base:2:drop | سپہ ساغر حنا ہوں سیاہی |
| improved | khafif-musaddas-makhbun-mahzuf-maqtu-2:base:1:replace | بُت حاصل ترے عداوت غم |
| improved | khafif-musaddas-makhbun-mahjuf:base:4:drop | لہنا جدا دل درد دعویٰ |
| improved | tavil-musamman-maqbuz:base:8:replace | زمین کمر دماغ تُو لیجو چھٹ لیا |
| improved | tavil-musamman-maqbuz:base:10:drop | مبدّل قبول پیری ظلمت وجود |
| improved | madid-musamman-makhbun:base:9:replace | گرہ حج گری رونا حَسد مَسَّنی گم |
| improved | madid-musamman-makhbun-2:base:4:drop | پیو ور کان قدح واہ دو دِن |
| improved | madid-musamman-salim-makhbun:base:6:replace | تجھ رعونت زبوں گُل ہوں ظلمت گری ہے |
| improved | madid-musamman-salim-makhbun:base:9:drop | ریز جل ولی زندگی سا مرا ود |
| improved | basit-musamman-salim:base:6:replace | فرض یگانہ کہے جانیں یوں خُور جیب ہے |
| improved | jadid-musaddas-salim:base:10:replace | خُود لہنا شور تکیہ سیما تمثال تو |
| improved | jamil-musamman-salim:base:10:replace | تپش ہی فانوس تشنہ نظّارے غمزہ خُود لیا تکلف |
| improved | hazaj-murabba-ashtar-maqbuz:base:6:replace | ناز گھاس یک خوش |
| improved | ramal-musaddas-makhbun-2:base:7:drop | تحفہ دوزخ نَے سکتا سیاہی |
| improved | ramal-murabba-salim:base:2:drop | جلوت سر رقم حج |
| improved | ramal-murabba-salim:base:6:replace | خم کنعاں کرتی وسعت |
| improved | ramal-murabba-salim:base:7:drop | دانہ زر معاصی |
| improved | hazaj-murabba-mahzuf-2:base:3:replace | فن مراد وائے رگ |
| improved | madid-murabba-salim:base:9:replace | چند دب خوش گری |
| improved | hazaj-musamman-salim-muzaaf:base:9:drop | مَیں طوطی بِک رہی ہونا نے کِس سبزہ شناور چند قبلہ جرأت ہش گہر نے چاہے غم مارا |
| improved | rubai-hazaj-musamman-akhram-ashtar-abtar:base:7:replace | ویرانی گشت مطرب خنجر رک |
| improved | rubai-hazaj-musamman-akhram-ashtar-abtar:base:9:drop | کرتی نسبت ہلال قلزم |
| improved | rubai-hazaj-musamman-akhram-akhrab-majbub:base:10:drop | جز گیری فن ذلت ہوں نَے تھے |
| improved | rubai-hazaj-musamman-akhram-abtar:base:5:replace | بندہ وہ ناخوش دینی نخشب |
| improved | rubai-hazaj-musamman-akhram-akhrab-abtar:base:5:replace | تَن ویرانہ دکھ طرب تب جوہر |
| improved | rubai-hazaj-musamman-akhram-akhrab-makfuf-majbub:base:8:drop | گھر کاکل فرق ولی سبز چُھری |
| improved | mutadarik-musamman-muzaaf-salim:base:4:replace | غالب لحظہ باجا عدو کنج ٹکڑا گزارا سمجھ گِہ نگہ خار پس |
| improved | mutadarik-musamman-muzaaf-salim:base:10:drop | پیروی شیشہ طُرّہ رنجوری پندار مانع شفا جاہ دیکھوں ہے بت |
| improved | mutaqarib-musaddas-muzaaf-maqbuz-aslam:base:9:replace | جلال دامن کن فشانی علیہ عاجز |

## Forms not tiled

None.
