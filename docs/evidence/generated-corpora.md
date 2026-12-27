# Generated corpora

Written by `packages/data/scripts/generated-corpora.ts --report` (WP-QA-03, architecture document §11 "Generated corpora") at 8d02d8a; do not edit by hand. Seed `zihaf-generated-1`, 10 tiled lines per form of each metre, one corruption of each base-form line. The parity profile tiles the regular and rubai metres only: it matches Hindi and zamzama metres with legacy's machines, which the oracle tests check (R-MTR-020).

- **Tiling:** words that the engine reads alone with one lexicon reading, taken from the development Ghalib text, tile a metre's pattern, or one of the variant forms its catalogue entry lists (R-MTR-002..004). The intended metre must be among the matches. A miss is a matcher or catalogue error.
- **Metamorphic:** an in-metre line (tiled, or a development line in its poem's metre) with its words given extra or doubled spaces, a ZWNJ at the end of each word, or diacritics from the reading the engine chose, keeps its verdict (level and set of metres), or the intended metre among its matches for diacritics (R-TOK-010, R-NRM-040).
- **Corruption:** one word of a tiled line dropped, added or replaced by a word of other weights, so that the line fits no form of its metre that the profile accepts (parity: both extra shorts in every metre, R-MTR-002, R-MTR-003), by construction. The truth (metre, operation, word) is known without labels. Over-acceptance is the share for which the engine still lists the true metre (BM-ACC-07). Islah accuracy on this set (BM-ACC-05) is below.

| Profile | Vocabulary | Tiled lines with their metre | Forms not tiled | Corruptions still in their metre | Corruptions given *fits* (any metre) |
|---|--:|--:|--:|--:|--:|
| parity | 1534 | 2990 of 2990 (100.0%) | 0 | 0 of 1410 (0.0%) | 267 (18.9%) |
| improved | 1782 | 3270 of 3270 (100.0%) | 0 | 51 of 1540 (3.3%) | 512 (33.2%) |

## Islah (BM-ACC-05)

The improved profile's islah (R-ISL-010, WP-ENG-08) on lines with one word broken. *Ghalib* is development lines that fit their poem's metre (Pritchett's, ADR-033), each broken the same way. The word columns are against the true metre's family, as when the user pins it (R-RNK-060), so a break that moves a line to another form of it is not seen; for a dropped word, either neighbour of the gap is right. *Word first* is the first word of the first fix; *word named* counts the words of every tied fix (R-ISL-030). The metre columns are with no metre given. The guesser weighs words the lexicon lacks (R-G2P-001), as on the site; the rest of this section is without it.

| Lines | Count | Word first | Word named | Words named | Metre first | Metre in top 3 | Metre in top 3, lines that fit no metre |
|---|--:|--:|--:|--:|--:|--:|--:|
| Generated | 1540 | 64.8% | 88.8% | 1.8 of 6.7 | 25.5% | 53.9% | 66.6% (1028) |
| Ghalib | 1712 | 65.4% | 90.8% | 1.9 of 8.2 | 24.1% | 55.4% | 72.1% (1000) |
| Ghalib, with the guesser | 1712 | 65.3% | 90.7% | 1.9 of 8.2 | 23.9% | 55.1% | 72.5% (959) |

**In the poem.** The same 1712 Ghalib lines, each in its place in its ghazal with the other lines as written and no metre given (R-ISL-020). The poem's metre is clear and of the true family for 97.7% of them, clear and of another for 7, and not settled for 33, where the result is hedged. The true metre is in the first three listed on 98.5% of all 1712 (FR-ISL-01 asks for 95%). Over all 1712, a hedged line counting as a miss, the broken word is among the words named on 88.6% and first on 64.1%; 1.9 words are named on a line that is held to a metre. A line may be held to any metre of the family, so a break that moves it to another metre of the family is not seen.

**In a sher.** 1710 of the same lines, each with only the misra it is written beside and no metre given (R-ISL-020). The true metre is in the first three listed on 94.4% of them. The first metre listed is of the true family on 88.2%, and the words its fixes name include the broken one on 83.5%. Without the other misra the figures are 25.3% and 34.0%.

**What can be known.** A line out of its metre can often be mended in more than one word, and then nothing in the weights says which was broken. Only one word can explain 47.3% of the generated lines. A judge who knew exactly how the lines were broken, and chose the likeliest word each time, would be right on about 86.0% of them (`wordBound`, `packages/data/src/generated/islah.ts`). So FR-ISL-04 asks that the broken word be among the words named on 90% of lines, and the number of words named is given beside it.

## Words the lexicon lacks (R-ISL-040, BM-ACC-11)

Islah gives, for a word the lexicon lacks, the close words with which the line fits. One letter of one word is changed in each development Ghalib line that fits its poem's metre and is held to it, read with the guesser as on the site: for one with other dots, or for one of the same sound. The letters are drawn from sets the rule has too, so this shows what the lexicon and the metre let through, not how often people make such slips.

| Slip | Wrong dots | Same sound |
|---|--:|--:|
| It makes a word of the lexicon or one derived from it, not questioned | 513 of 2090 (24.5%) | 191 of 2091 (9.1%) |
| It makes an unknown word: the line still fits | 1541 of 1577 (97.7%) | 1739 of 1900 (91.5%) |
| It makes an unknown word: the right word is given | 1444 of 1577 (91.6%) | 1739 of 1900 (91.5%) |
| It makes an unknown word: it is the only word given | 1100 of 1577 (69.8%) | 1442 of 1900 (75.9%) |

Of the 2099 lines as written, 202 of 2099 (9.6%) have a word the lexicon lacks, and a close word is given on 60 of 2099 (2.9%), though nothing is wrong. So the note says only that the word is not in the lexicon, and never that it is a typo.

## Words that can be cut in two (R-LEX-030)

Ghalib's labelled development lines, each changed in one place so that a word outside the lexicon can be cut into two words of it, and read with the guesser as on the site. *Right* is by the labelled metre's family.

| Change | Lines | Right metre among the matches | Right metre first |
|---|--:|--:|--:|
| Two words typed as one | 2094 | 94.5% | 90.0% |
| A letter with the wrong dots | 1366 | 95.2% | 89.4% |
| A letter of the same sound | 908 | 87.1% | 79.4% |

## Izafat with no mark typed (R-CRW-012)

Ghalib's 168 labelled development ghazals, as typed and with every typed izafat mark taken off, as most typed and web text is written. Read as on the site, with the guesser for words the lexicon lacks. *Right* is by the labelled metre's family. The rule was tried and its word lists were checked on these lines, so this is not a held-out result.

| Case | Without the rule | With it |
|---|--:|--:|
| Marks off: a line's first metre is right | 1353 of 2160 (62.6%) | 1894 of 2160 (87.7%) |
| Marks off: a ghazal's metre is right | 105 of 168 (62.5%) | 165 of 168 (98.2%) |
| Marks off: a ghazal is given a wrong metre | 3 of 168 (1.8%) | 0 of 168 (0.0%) |
| As typed: a line's first metre is right | 2005 of 2160 (92.8%) | 2028 of 2160 (93.9%) |
| As typed: a ghazal's metre is right | 166 of 168 (98.8%) | 167 of 168 (99.4%) |
| A line with a broken word, marks as typed, still in its metre | 0 of 1712 (0.0%) | 0 of 1712 (0.0%) |

Of the 827 izafats supplied in the right metre with the marks off, 780 of 827 (94.3%) stand where a mark had been. Some of the others are izafats the text does not mark.

The rule could give one metre to lines that share none. Of 400 groups of 2 lines from different places, 38 are given a metre with the marks off and the rule on, and 42 with the marks typed and no rule. Of 400 groups of 4 lines from different places, 44 are given a metre with the marks off and the rule on, and 51 with the marks typed and no rule. Of 400 groups of 8 lines from different places, 7 are given a metre with the marks off and the rule on, and 8 with the marks typed and no rule.

## Metamorphic checks (BM-ACC-08)

Lines the engine places in their metre are changed in ways that should not change the verdict: extra and doubled spaces, a ZWNJ at the end of each word, or the diacritics of the reading the engine chose. With spaces and ZWNJ the line keeps its level and its set of metres; with diacritics it keeps the intended metre among the matches. The lines are the tiled lines above and the development lines of Ghalib, with Pritchett's metre.

| Profile | Lines in their metre | Whitespace kept | ZWNJ kept | Metre kept with diacritics | Words given diacritics |
|---|--:|--:|--:|--:|--:|
| parity | 4660 of 5150 | 4660 of 4660 (100.0%) | 4660 of 4660 (100.0%) | 4451 of 4451 (100.0%) | 14863 of 35274 |
| improved | 4982 of 5430 | 4982 of 4982 (100.0%) | 4982 of 4982 (100.0%) | 4788 of 4788 (100.0%) | 16753 of 37427 |

A line that is not in its metre to begin with is left out, since it has no verdict to keep. A word gets no diacritics when its reading has none that spell the word's own letters, or when it is in izafat; a line where no word gets any has no diacritic variant.

The diacritics column shows that correct marks do no harm. That marks choose a reading (R-LEX-010, improved profile) is checked with wrong ones: in 99 of these lines a word was typed with the marks of another of its readings. The reading the engine had chosen was removed in 75, stayed at a higher cost in 24, where a lexicon row of its weight has no marks, and stayed as it was in 0.

## Tiled lines without their metre

None.

## Corruptions still in their metre

| Profile | Line | Text |
|---|---|---|
| improved | hazaj-musamman-akhrab-makfuf-salim:base:4:replace | تنہا یہ گلو تکیہ معذور دہن کردہ |
| improved | hazaj-musamman-akhrab-salim:base:10:replace | پہلو ہنسی فرد بُت بَر شیفتہ سائے ڈر |
| improved | hazaj-musamman-akhrab-makfuf-mahzuf-4:base:4:drop | جلتی ہے فسوں ظلم وگرنہ جل چل |
| improved | hazaj-murabba-ashtar-maqbuz-muzaaf:base:6:replace | یار ہم جہت رسن پُوچھ حائل سُخن |
| improved | rajaz-musamman-salim:base:1:replace | زر ہلاک ریشہ بیضہ صد طرب جاوید تر |
| improved | rajaz-musamman-salim:base:6:drop | سن خط تجلّی تامّل پشت محمل صاعقہ |
| improved | rajaz-musamman-matvi:base:6:replace | سمجھا نشیب بدی گلشن سا دماغی دیا تک |
| improved | rajaz-musamman-matvi-makhbun:base:2:replace | لال رہائی جُز چاک لاف کرو جدا ولے |
| improved | ramal-musamman-salim:base:4:drop | خامشی ٹپکا جو دینا کردہ جانی زن سچ |
| improved | ramal-musamman-salim-makhbun-mahzuf-2:base:6:drop | رہے طرفہ تلے تب سنگ گری دَم رہی |
| improved | ramal-musamman-makhbun:base:5:drop | کرو لیکن نُمو رونق مجھے کاسہ کدہ جن |
| improved | ramal-musamman-makhbun:base:10:drop | کے تعلّق کہے کندھا کریں کوزہ تھی وَش گز |
| improved | ramal-musaddas-makhbun-mahzuf-musakkan:base:9:replace | باغ روز ز بجا بَر سایہ |
| improved | mutaqarib-musamman-salim:base:2:drop | کہیں پیری ہیں جستہ دِلّی حق |
| improved | mutaqarib-musamman-salim-muzaaf:base:5:replace | معاصی دہم خس بہاری وُہ برہم سَمَندر گرہ مغتنم سن زُنّار |
| improved | mutaqarib-musaddas-mahzuf:base:9:replace | فضا طعن نعل سبب |
| improved | mutaqarib-murabba-aslam-salim-muzaaf:base:1:replace | ظلم نے چپ گل ہنگامہ واعظ |
| improved | kamil-musaddas-salim:base:3:replace | پیو باغ زر مراد بخش سفر سنا |
| improved | muzare-musamman-akhrab-mahzuf:base:1:drop | مشکیں زبانی پُر ود مزاج کر |
| improved | muzare-musaddas-akhrab-makfuf:base:4:replace | بز سفر دراز مکرّر مل |
| improved | mujtass-musamman-salim:base:2:replace | کوشش خدا کیش ماتم خواہش مَیں پار صنم گر |
| improved | mujtass-musamman-salim:base:5:replace | گوہر کہوں مغتنم حُسن خُوب کچھ گستری لگ |
| improved | mujtass-musamman-salim:base:6:drop | تو تو خود گیسو من نازک دوستی حجرہ مُردہ |
| improved | mujtass-musamman-makhbun-2:base:3:drop | ہَے بھولا شش مینائی گدائی نیازی |
| improved | mujtass-musamman-makhbun-2:base:6:drop | گری سزا رخ نکلا م ریختہ تپِش خطِّ |
| improved | mujtass-musamman-makhbun-4:base:8:replace | جو فن سمجھ دفتر شادمانی قال گلُ بس |
| improved | mujtass-musamman-makhbun-4:base:10:drop | گزارا غالبٓ زاری گِر تعجّب مجھ بَر |
| improved | mujtass-musamman-makhbun-mahzuf-musakkan:base:1:replace | دراز ہنس گہر عندلیب باقی ہیں |
| improved | mujtass-musamman-makhbun-mahzuf-musakkan-2:base:2:replace | فروش شیوہ شامل علی خندہ یُوں |
| improved | mujtass-musaddas-makhbun-2:base:3:replace | سیاہ زن دم جیب تپِش پڑا |
| improved | munsareh-musamman-matvi-maksuf:base:4:replace | گز سکا چھڑکیں ہی ہش جتنا فریبی سا |
| improved | muqtazab-musamman-salim:base:1:replace | سادہ زن جراحت حَسد پَر باقی نالاں ہنسی |
| improved | muqtazab-musamman-matvi:base:3:drop | کام مانا کاسہ لطافت رواں خدائی ہوں |
| improved | sari-musaddas-makhbun-maksuf:base:6:replace | ہیچ وفاداری تلے کئی جس |
| improved | khafif-musamman-salim:base:10:drop | رک خواہش گزری شایاں پئے خُور بازار گلُ |
| improved | tavil-musamman-salim-maqbuz:base:9:replace | لہنا تر تعلّق پوشی گھر نے زہے کڑی |
| improved | tavil-musamman-maqbuz:base:1:drop | تصوّر بیان خستہ زاری رفو |
| improved | madid-musamman-makhbun-3:base:1:drop | عارف پھر فسوں صید دماغی رُبا |
| improved | madid-musamman-makhbun-5:base:1:replace | لگی نوش رہی سائے نگہ محمل بُت |
| improved | madid-musamman-salim-makhbun:base:8:drop | کھِل قیامت تھے لگی تازہ مستی ہمیں |
| improved | qarib-musaddas-salim:base:4:replace | پڑی قط عربدہ گردُوں لازم غمزہ |
| improved | qarib-musaddas-akhrab-makfuf:base:3:drop | جتنا دہن طول زار صورت |
| improved | jadid-musaddas-makhbun:base:2:drop | گئے فتنہ ہَے خُدائی کاری دن |
| improved | jadid-musaddas-makhbun:base:4:replace | پڑا شیرازہ پُر غزل قبا |
| improved | jamil-musamman-salim:base:2:drop | مَلخ مقدّر پڑا صبا پڑھ زمانے فُرقت تھا شیوہ تم |
| improved | hazaj-murabba-ashtar:base:7:replace | چال فصل گوشت گز |
| improved | rubai-hazaj-musamman-akhrab-makfuf-majbub:base:7:drop | سَم غلطی ہشت ولی فتنہ وُہ ہی |
| improved | rubai-hazaj-musamman-akhram-ashtar-abtar:base:9:replace | عاشق جو جز گز ولے نرگس سچ |
| improved | rubai-hazaj-musamman-akhram-abtar:base:5:replace | ہستی پُر مشرب شرمندہ بھی |
| improved | rubai-hazaj-musamman-akhram-abtar:base:10:drop | ویرانی رفتہ طرفہ تابی |
| improved | mutaqarib-musaddas-muzaaf-maqbuz-aslam:base:9:replace | معاف خاشاک فن ظلم سرشتہ لالہ |

## Forms not tiled

None.
