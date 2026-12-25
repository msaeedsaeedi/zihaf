# Generated corpora

Written by `packages/data/scripts/generated-corpora.ts --report` (WP-QA-03, architecture document §11 "Generated corpora") at f446c0d; do not edit by hand. Seed `zihaf-generated-1`, 10 tiled lines per form of each metre, one corruption of each base-form line. The parity profile tiles the regular and rubai metres only: it matches Hindi and zamzama metres with legacy's machines, which the oracle tests check (R-MTR-020).

- **Tiling:** words that the engine reads alone with one lexicon reading, taken from the development Ghalib text, tile a metre's pattern, or one of the variant forms its catalogue entry lists (R-MTR-002..004). The intended metre must be among the matches. A miss is a matcher or catalogue error.
- **Metamorphic:** an in-metre line (tiled, or a development line in its poem's metre) with its words given extra or doubled spaces, a ZWNJ at the end of each word, or diacritics from the reading the engine chose, keeps its verdict (level and set of metres), or the intended metre among its matches for diacritics (R-TOK-010, R-NRM-040).
- **Corruption:** one word of a tiled line dropped, added or replaced by a word of other weights, so that the line fits no form of its metre that the profile accepts (parity: both extra shorts in every metre, R-MTR-002, R-MTR-003), by construction. The truth (metre, operation, word) is known without labels. Over-acceptance is the share for which the engine still lists the true metre (BM-ACC-07). Islah accuracy on this set (BM-ACC-05) is below.

| Profile | Vocabulary | Tiled lines with their metre | Forms not tiled | Corruptions still in their metre | Corruptions given *fits* (any metre) |
|---|--:|--:|--:|--:|--:|
| parity | 1534 | 2990 of 2990 (100.0%) | 0 | 0 of 1410 (0.0%) | 267 (18.9%) |
| improved | 1792 | 3270 of 3270 (100.0%) | 0 | 68 of 1540 (4.4%) | 507 (32.9%) |

## Islah (BM-ACC-05)

The improved profile's islah (R-ISL-010, WP-ENG-08) on lines with one word broken. *Ghalib* is development lines that fit their poem's metre (Pritchett's, ADR-033), each broken the same way. The word columns are against the true metre's family, as when the user pins it (R-RNK-060), so a break that moves a line to another form of it is not seen; for a dropped word, either neighbour of the gap is right. *Word first* is the first word of the first fix; *word named* counts the words of every tied fix (R-ISL-030). The metre columns are with no metre given. The guesser weighs words the lexicon lacks (R-G2P-001), as on the site; the rest of this section is without it.

| Lines | Count | Word first | Word named | Words named | Metre first | Metre in top 3 | Metre in top 3, lines that fit no metre |
|---|--:|--:|--:|--:|--:|--:|--:|
| Generated | 1540 | 67.5% | 88.0% | 1.7 of 6.7 | 25.9% | 54.5% | 66.2% (1033) |
| Ghalib | 1706 | 64.8% | 89.8% | 1.9 of 8.2 | 23.9% | 55.0% | 71.3% (1007) |
| Ghalib, with the guesser | 1706 | 64.7% | 89.6% | 1.9 of 8.2 | 23.6% | 54.9% | 71.3% (968) |

**In the poem.** The same 1706 Ghalib lines, each in its place in its ghazal with the other lines as written and no metre given (R-ISL-020). The poem's metre is clear and of the true family for 97.4% of them, clear and of another for 9, and not settled for 36, where the result is hedged. The true metre is in the first three listed on 97.5% of all 1706 (FR-ISL-01 asks for 95%). Over all 1706, a hedged line counting as a miss, the broken word is among the words named on 87.2% and first on 63.1%; 1.9 words are named on a line that is held to a metre. A line may be held to any metre of the family, so a break that moves it to another metre of the family is not seen.

**In a sher.** 1704 of the same lines, each with only the misra it is written beside and no metre given (R-ISL-020). The true metre is in the first three listed on 91.8% of them. The first metre listed is of the true family on 85.7%, and the words its fixes name include the broken one on 82.6%. Without the other misra the figures are 25.1% and 34.0%.

**What can be known.** A line out of its metre can often be mended in more than one word, and then nothing in the weights says which was broken. Only one word can explain 46.8% of the generated lines. A judge who knew exactly how the lines were broken, and chose the likeliest word each time, would be right on about 85.7% of them (`wordBound`, `packages/data/src/generated/islah.ts`). So FR-ISL-04 asks that the broken word be among the words named on 90% of lines, and the number of words named is given beside it.

## Words the lexicon lacks (R-ISL-040, BM-ACC-11)

Islah gives, for a word the lexicon lacks, the close words with which the line fits. One letter of one word is changed in each development Ghalib line that fits its poem's metre and is held to it, read with the guesser as on the site: for one with other dots, or for one of the same sound. The letters are drawn from sets the rule has too, so this shows what the lexicon and the metre let through, not how often people make such slips.

| Slip | Wrong dots | Same sound |
|---|--:|--:|
| It makes a word of the lexicon or one derived from it, not questioned | 519 of 2083 (24.9%) | 209 of 2084 (10.0%) |
| It makes an unknown word: the line still fits | 1531 of 1564 (97.9%) | 1717 of 1875 (91.6%) |
| It makes an unknown word: the right word is given | 1449 of 1564 (92.6%) | 1710 of 1875 (91.2%) |
| It makes an unknown word: it is the only word given | 1097 of 1564 (70.1%) | 1438 of 1875 (76.7%) |

Of the 2092 lines as written, 203 of 2092 (9.7%) have a word the lexicon lacks, and a close word is given on 59 of 2092 (2.8%), though nothing is wrong. So the note says only that the word is not in the lexicon, and never that it is a typo.

## Words that can be cut in two (R-LEX-030)

Ghalib's labelled development lines, each changed in one place so that a word outside the lexicon can be cut into two words of it, and read with the guesser as on the site. *Right* is by the labelled metre's family.

| Change | Lines | Right metre among the matches | Right metre first |
|---|--:|--:|--:|
| Two words typed as one | 2094 | 94.3% | 89.8% |
| A letter with the wrong dots | 1365 | 94.9% | 89.1% |
| A letter of the same sound | 908 | 86.2% | 78.2% |

## Izafat with no mark typed (R-CRW-012)

Ghalib's 168 labelled development ghazals, as typed and with every typed izafat mark taken off, as most typed and web text is written. Read as on the site, with the guesser for words the lexicon lacks. *Right* is by the labelled metre's family. The rule was tried and its word lists were checked on these lines, so this is not a held-out result.

| Case | Without the rule | With it |
|---|--:|--:|
| Marks off: a line's first metre is right | 1351 of 2160 (62.5%) | 1887 of 2160 (87.4%) |
| Marks off: a ghazal's metre is right | 105 of 168 (62.5%) | 163 of 168 (97.0%) |
| Marks off: a ghazal is given a wrong metre | 3 of 168 (1.8%) | 0 of 168 (0.0%) |
| As typed: a line's first metre is right | 2001 of 2160 (92.6%) | 2024 of 2160 (93.7%) |
| As typed: a ghazal's metre is right | 166 of 168 (98.8%) | 167 of 168 (99.4%) |
| A line with a broken word, marks as typed, still in its metre | 6 of 1706 (0.4%) | 6 of 1706 (0.4%) |

Of the 813 izafats supplied in the right metre with the marks off, 766 of 813 (94.2%) stand where a mark had been. Some of the others are izafats the text does not mark.

The rule could give one metre to lines that share none. Of 400 groups of 2 lines from different places, 38 are given a metre with the marks off and the rule on, and 42 with the marks typed and no rule. Of 400 groups of 4 lines from different places, 44 are given a metre with the marks off and the rule on, and 50 with the marks typed and no rule. Of 400 groups of 8 lines from different places, 8 are given a metre with the marks off and the rule on, and 8 with the marks typed and no rule.

## Metamorphic checks (BM-ACC-08)

Lines the engine places in their metre are changed in ways that should not change the verdict: extra and doubled spaces, a ZWNJ at the end of each word, or the diacritics of the reading the engine chose. With spaces and ZWNJ the line keeps its level and its set of metres; with diacritics it keeps the intended metre among the matches. The lines are the tiled lines above and the development lines of Ghalib, with Pritchett's metre.

| Profile | Lines in their metre | Whitespace kept | ZWNJ kept | Metre kept with diacritics | Words given diacritics |
|---|--:|--:|--:|--:|--:|
| parity | 4660 of 5150 | 4660 of 4660 (100.0%) | 4660 of 4660 (100.0%) | 4451 of 4451 (100.0%) | 14863 of 35274 |
| improved | 4976 of 5430 | 4976 of 4976 (100.0%) | 4976 of 4976 (100.0%) | 4794 of 4794 (100.0%) | 17311 of 37350 |

A line that is not in its metre to begin with is left out, since it has no verdict to keep. A word gets no diacritics when its reading has none that spell the word's own letters, or when it is in izafat; a line where no word gets any has no diacritic variant.

The diacritics column shows that correct marks do no harm. It does not show that marks choose a reading: the engine does not use them for that yet (R-LEX-010, #110), so marks that contradict the reading would pass too.

## Tiled lines without their metre

None.

## Corruptions still in their metre

| Profile | Line | Text |
|---|---|---|
| improved | hazaj-musamman-akhrab-salim:base:7:drop | جتنا سپہ قد گُل تُجھ زانو تجلّی مَیں |
| improved | hazaj-musamman-akhrab-makfuf-mahzuf:base:4:drop | پڑھ تو نظر گردوں مِرا گیری کہن بر |
| improved | hazaj-musamman-akhrab-makfuf-mahzuf-2:base:3:drop | کے ظلمت نے کشتہ کُجا سن رگ سا |
| improved | hazaj-musamman-akhrab-makfuf-mahzuf-3:base:3:replace | بھائی کریں چیز سرمایہ لہنا تھے تحفہ |
| improved | hazaj-musaddas-akhrab-maqbuz-mahzuf:base:6:replace | خوابی نیام گزرے باہر |
| improved | rajaz-musamman-salim:base:8:replace | کردہ عیادت کھیت گریہ کس تم جلتی قدح |
| improved | rajaz-musamman-matvi:base:6:replace | نام فن دو گنہ خار دنوں سنج کسے |
| improved | rajaz-musamman-matvi-makhbun:base:2:replace | ڈر حَسد رقیب گھر ہاتھوں ذرا دگر چڑھی |
| improved | rajaz-musaddas-salim:base:6:replace | مرد صنم مونس بقا کوزہ ہمیں |
| improved | rajaz-musaddas-matvi:base:6:replace | خامُشی سال سروپا گلا رکھ |
| improved | ramal-musamman-salim:base:1:drop | فیض محمل بالی جاری غلط خالی ہماری |
| improved | ramal-musamman-salim:base:4:replace | حال دشنہ قیل حالانکہ گُریزاں لشکر شق |
| improved | ramal-musamman-mahzuf:base:2:drop | کوہکن بز حیا عرصہ تلف نخشب حرم |
| improved | ramal-musamman-salim-makhbun-mahzuf-2:base:6:drop | کہا گیسو ہَے بس شوخ بہائی کے قدح |
| improved | ramal-musamman-makhbun-mahzuf-maqtu-2:base:9:replace | تہی ظلم جدائی چُھری کرتا سُن ہُوں |
| improved | ramal-musamman-mashkul:base:7:replace | پڑی کش حوصلہ بت ہی پیام تھے درازی |
| improved | ramal-musaddas-mahzuf:base:6:drop | رک تَن قاتِل حنائی تنکا ور |
| improved | ramal-musaddas-makhbun-mahzuf-musakkan:base:5:drop | شرم یاس تلف پروانہ |
| improved | ramal-musaddas-makhbun-mahzuf-2:base:3:replace | ز گُل بادہ بقا مُجھ پئے بد |
| improved | ramal-musaddas-makhbun:base:9:replace | گُل طاعت کہا ٹپکا گیا یہ سن |
| improved | mutaqarib-musamman-salim:base:2:drop | مقابِل تپِش تکیہ نخشب خوش |
| improved | mutaqarib-musamman-asram-maqbuz:base:8:drop | ماندگی گلو ہے گزر گِر |
| improved | mutaqarib-musaddas-salim:base:3:replace | تھا بَر نافہ نقشہ سب خود |
| improved | mutaqarib-murabba-aslam-salim-muzaaf:base:1:replace | تازہ تُنک فن وش سیاہی |
| improved | mutaqarib-murabba-aslam-salim-muzaaf:base:2:drop | سی غنیمت بُت فتنہ عرصہ |
| improved | mutadarik-musaddas-salim:base:3:replace | تر پُرکار ذرّے فِدا |
| improved | mutadarik-musaddas-salim:base:10:drop | جستہ وابستہ صبح دکھ |
| improved | mutadarik-murabba-mukhalla-muzaaf:base:4:replace | تحفہ خُود پُر داب سرمہ ذہن |
| improved | kamil-musamman-salim:base:9:drop | ہوس ثواب گزارا دھمکی درست چاہو گرانی پل |
| improved | vafir-musaddas-maqtuf:base:9:drop | ستانا طلب فلک طرب تصّوف |
| improved | muzare-musamman-akhrab:base:4:replace | نایاب نکتہ کھِل جو سعی فلک ہمیشہ |
| improved | muzare-musamman-akhrab-mahzuf:base:5:drop | گیسو شبانہ سُن پنبہ رحم تو |
| improved | mujtass-musamman-makhbun-2:base:2:drop | شگفتہ حقِّ مُجھ حجرہ جگر رہو مزہ شق |
| improved | mujtass-musamman-makhbun-3:base:3:drop | سیاہی شغل تیوری زیادہ جلوہ مُجھ |
| improved | mujtass-musamman-makhbun-3:base:10:drop | رسول حمزہ شفا جَیب جاتا پُر خنجر |
| improved | mujtass-musamman-makhbun-mahzuf-musakkan:base:9:replace | شکیب کاٹ کم وقت جزو پچ کس ہُوں |
| improved | mujtass-musamman-makhbun-mahzuf-musakkan-2:base:2:drop | گداختہ حاصل لالہ کاغذی یک |
| improved | mujtass-musamman-makhbun-mahzuf-musakkan-2:base:4:drop | دیئے گزرنا تر شوق ورنہ مسجد |
| improved | mujtass-musamman-makhbun-mahzuf-musakkan-2:base:10:drop | رہے دو غفلت باقی گناہوں تَن فن |
| improved | munsareh-musaddas-matvi-maksuf:base:9:drop | لہنا زدہ بلبل طرفہ مگر |
| improved | sari-musaddas-makhbun-maksuf:base:10:drop | غم مُحبِّ قد بد ہنسی فراہم |
| improved | khafif-musaddas-salim:base:9:drop | نامہ زاری نکتہ عالم نفَس بر |
| improved | khafif-musaddas-makhbun-mahzuf-maqtu-2:base:6:drop | ہی دیا شعر طرفہ نوکر |
| improved | khafif-musaddas-makhbun-mahjuf:base:5:drop | جہت عرصہ پشت شیریں |
| improved | madid-musamman-makhbun:base:2:replace | پُر صَیقل مزہ مرتے تکلف لئے رکھ |
| improved | madid-musamman-salim-makhbun:base:7:drop | لوگ پیری وفا کہتا برہم د ولی |
| improved | jadid-musaddas-makhbun:base:3:replace | عدو تن خواہ غرور رہائی خس |
| improved | mushakil-musaddas-salim:base:1:replace | بازو دربانی فکر کان حائل کُچھ |
| improved | hazaj-murabba-ashtar:base:1:drop | ناشگفتہ تنہا |
| improved | hazaj-murabba-ashtar-maqbuz:base:2:replace | سنگ سیم وش خود |
| improved | hazaj-murabba-salim:base:2:drop | رہائی زبوں ہیں کھل |
| improved | hazaj-murabba-salim:base:5:replace | تعجّب وش قبلہ جل |
| improved | hazaj-murabba-mahzuf-2:base:7:drop | فتنہ زاری بن |
| improved | tavil-murabba-salim:base:8:drop | زلیخا سی پُر بھر |
| improved | madid-murabba-salim:base:4:replace | شوق گُل دِل صلے |
| improved | hazaj-musamman-salim-muzaaf:base:3:drop | رعونت پیروی تشنہ حقِّ بھولا بُرائی دُشمنی گِل خاک گل راضی غضب دِل خامشی پوچھا |
| improved | rubai-hazaj-musamman-akhram-ashtar-makfuf-majbub:base:1:replace | قبلہ دھمکی فگار مال تہی کس |
| improved | rubai-hazaj-musamman-akhram-ashtar-abtar:base:1:drop | برپا بالیں وُہ بار مل تشنہ |
| improved | rubai-hazaj-musamman-akhram-ashtar-abtar:base:5:drop | دینی حمزہ طلسم پستی بھی |
| improved | rubai-hazaj-musamman-akhram-ashtar-abtar:base:6:replace | لت بس خواستہ نصیحت فُرقت |
| improved | rubai-hazaj-musamman-akhrab-akhram-abtar:base:10:drop | حقِّ سمجھیں بدی دعویٰ طاعت تَن |
| improved | rubai-hazaj-musamman-akhram-akhrab-majbub:base:2:drop | لہنا نغمہ گر مِنّت ہی بھلا کن |
| improved | rubai-hazaj-musamman-akhram-akhrab-majbub:base:6:drop | گِر منظر پل کھل داراب نُمو |
| improved | rubai-hazaj-musamman-akhram-abtar:base:10:replace | دھمکی دکھ مطرب مستی شایاں |
| improved | rubai-hazaj-musamman-akhram-akhrab-abtar:base:4:drop | سوتا دو بک خطِّ مزہ خطِّ یُوں دِن |
| improved | rubai-hazaj-musamman-akhram-akhrab-makfuf-majbub:base:3:drop | سن محفل دب دو وُہی قیس قفس |
| improved | mutadarik-musamman-maqtu-mahzuf:base:2:drop | غم پستی حجّت عدم لگ |
| improved | mutadarik-musamman-maqtu-mahzuf:base:4:drop | کاش لاچار کشتی پیدا |

## Forms not tiled

None.
