# Generated corpora

Written by `packages/data/scripts/generated-corpora.ts --report` (WP-QA-03, architecture document §11 "Generated corpora") at 663bac6; do not edit by hand. Seed `zihaf-generated-1`, 10 tiled lines per form of each metre, one corruption of each base-form line. The parity profile tiles the regular and rubai metres only: it matches Hindi and zamzama metres with legacy's machines, which the oracle tests check (R-MTR-020).

- **Tiling:** words that the engine reads alone with one lexicon reading, taken from the development Ghalib text, tile a metre's pattern, or one of the variant forms its catalogue entry lists (R-MTR-002..004). The intended metre must be among the matches. A miss is a matcher or catalogue error.
- **Metamorphic:** an in-metre line (tiled, or a development line in its poem's metre) with its words given extra or doubled spaces, a ZWNJ at the end of each word, or diacritics from the reading the engine chose, keeps its verdict (level and set of metres), or the intended metre among its matches for diacritics (R-TOK-010, R-NRM-040).
- **Corruption:** one word of a tiled line dropped, added or replaced by a word of other weights, so that the line fits no form of its metre that the profile accepts (parity: both extra shorts in every metre, R-MTR-002, R-MTR-003), by construction. The truth (metre, operation, word) is known without labels. Over-acceptance is the share for which the engine still lists the true metre (BM-ACC-07). Islah accuracy on this set (BM-ACC-05) is below.

| Profile | Vocabulary | Tiled lines with their metre | Forms not tiled | Corruptions still in their metre | Corruptions given *fits* (any metre) |
|---|--:|--:|--:|--:|--:|
| parity | 1534 | 2990 of 2990 (100.0%) | 0 | 0 of 1410 (0.0%) | 267 (18.9%) |
| improved | 1788 | 3270 of 3270 (100.0%) | 0 | 48 of 1540 (3.1%) | 491 (31.9%) |

## Islah (BM-ACC-05)

The improved profile's islah (R-ISL-010, WP-ENG-08) on lines with one word broken. *Ghalib* is development lines that fit their poem's metre (Pritchett's, ADR-033), each broken the same way. The word columns are against the true metre's family, as when the user pins it (R-RNK-060), so a break that moves a line to another form of it is not seen; for a dropped word, either neighbour of the gap is right. *Word first* is the first word of the first fix; *word named* counts the words of every tied fix (R-ISL-030). The metre columns are with no metre given. The guesser weighs words the lexicon lacks (R-G2P-001), as on the site; the rest of this section is without it.

| Lines | Count | Word first | Word named | Words named | Metre first | Metre in top 3 | Metre in top 3, lines that fit no metre |
|---|--:|--:|--:|--:|--:|--:|--:|
| Generated | 1540 | 67.6% | 89.9% | 1.7 of 6.8 | 27.3% | 54.7% | 67.2% (1049) |
| Ghalib | 1712 | 65.0% | 90.1% | 1.9 of 8.2 | 23.9% | 53.5% | 69.6% (1004) |
| Ghalib, with the guesser | 1712 | 64.9% | 89.9% | 1.9 of 8.2 | 23.7% | 53.2% | 69.5% (961) |

**In the poem.** The same 1712 Ghalib lines, each in its place in its ghazal with the other lines as written and no metre given (R-ISL-020). The poem's metre is clear and of the true family for 97.8% of them, clear and of another for 5, and not settled for 32, where the result is hedged. The true metre is in the first three listed on 97.7% of all 1712 (FR-ISL-01 asks for 95%). Over all 1712, a hedged line counting as a miss, the broken word is among the words named on 88.1% and first on 63.8%; 1.9 words are named on a line that is held to a metre. A line may be held to any metre of the family, so a break that moves it to another metre of the family is not seen.

**In a sher.** 1710 of the same lines, each with only the misra it is written beside and no metre given (R-ISL-020). The true metre is in the first three listed on 92.5% of them. The first metre listed is of the true family on 86.0%, and the words its fixes name include the broken one on 81.9%. Without the other misra the figures are 25.3% and 36.3%.

**What can be known.** A line out of its metre can often be mended in more than one word, and then nothing in the weights says which was broken. Only one word can explain 47.8% of the generated lines. A judge who knew exactly how the lines were broken, and chose the likeliest word each time, would be right on about 85.9% of them (`wordBound`, `packages/data/src/generated/islah.ts`). So FR-ISL-04 asks that the broken word be among the words named on 90% of lines, and the number of words named is given beside it.

## Words the lexicon lacks (R-ISL-040, BM-ACC-11)

Islah gives, for a word the lexicon lacks, the close words with which the line fits. One letter of one word is changed in each development Ghalib line that fits its poem's metre and is held to it, read with the guesser as on the site: for one with other dots, or for one of the same sound. The letters are drawn from sets the rule has too, so this shows what the lexicon and the metre let through, not how often people make such slips.

| Slip | Wrong dots | Same sound |
|---|--:|--:|
| It makes a word of the lexicon or one derived from it, not questioned | 513 of 2090 (24.5%) | 191 of 2091 (9.1%) |
| It makes an unknown word: the line still fits | 1542 of 1577 (97.8%) | 1738 of 1900 (91.5%) |
| It makes an unknown word: the right word is given | 1444 of 1577 (91.6%) | 1739 of 1900 (91.5%) |
| It makes an unknown word: it is the only word given | 1100 of 1577 (69.8%) | 1441 of 1900 (75.8%) |

Of the 2099 lines as written, 201 of 2099 (9.6%) have a word the lexicon lacks, and a close word is given on 60 of 2099 (2.9%), though nothing is wrong. So the note says only that the word is not in the lexicon, and never that it is a typo.

## Words that can be cut in two (R-LEX-030)

Ghalib's labelled development lines, each changed in one place so that a word outside the lexicon can be cut into two words of it, and read with the guesser as on the site. *Right* is by the labelled metre's family.

| Change | Lines | Right metre among the matches | Right metre first |
|---|--:|--:|--:|
| Two words typed as one | 2094 | 94.6% | 90.0% |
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
| A line with a broken word, marks as typed, still in its metre | 2 of 1712 (0.1%) | 2 of 1712 (0.1%) |

Of the 828 izafats supplied in the right metre with the marks off, 781 of 828 (94.3%) stand where a mark had been. Some of the others are izafats the text does not mark.

The rule could give one metre to lines that share none. Of 400 groups of 2 lines from different places, 38 are given a metre with the marks off and the rule on, and 42 with the marks typed and no rule. Of 400 groups of 4 lines from different places, 44 are given a metre with the marks off and the rule on, and 51 with the marks typed and no rule. Of 400 groups of 8 lines from different places, 7 are given a metre with the marks off and the rule on, and 8 with the marks typed and no rule.

## Metamorphic checks (BM-ACC-08)

Lines the engine places in their metre are changed in ways that should not change the verdict: extra and doubled spaces, a ZWNJ at the end of each word, or the diacritics of the reading the engine chose. With spaces and ZWNJ the line keeps its level and its set of metres; with diacritics it keeps the intended metre among the matches. The lines are the tiled lines above and the development lines of Ghalib, with Pritchett's metre.

| Profile | Lines in their metre | Whitespace kept | ZWNJ kept | Metre kept with diacritics | Words given diacritics |
|---|--:|--:|--:|--:|--:|
| parity | 4660 of 5150 | 4660 of 4660 (100.0%) | 4660 of 4660 (100.0%) | 4451 of 4451 (100.0%) | 14863 of 35274 |
| improved | 4982 of 5430 | 4982 of 4982 (100.0%) | 4982 of 4982 (100.0%) | 4799 of 4799 (100.0%) | 16820 of 37388 |

A line that is not in its metre to begin with is left out, since it has no verdict to keep. A word gets no diacritics when its reading has none that spell the word's own letters, or when it is in izafat; a line where no word gets any has no diacritic variant.

The diacritics column shows that correct marks do no harm. That marks choose a reading (R-LEX-010, improved profile) is checked with wrong ones: in 99 of these lines a word was typed with the marks of another of its readings. The reading the engine had chosen was removed in 75, stayed at a higher cost in 24, where a lexicon row of its weight has no marks, and stayed as it was in 0.

## Tiled lines without their metre

None.

## Corruptions still in their metre

| Profile | Line | Text |
|---|---|---|
| improved | hazaj-musamman-salim:base:4:drop | لڑکپن بزم نالاں عجز لائی پستی سائل |
| improved | hazaj-musamman-salim:base:8:drop | شناور برجا رخ جز غازہ جل فضا لیکن |
| improved | hazaj-musamman-ashtar:base:1:replace | ڈال خس بہاری بَر کس گداز بام مُند |
| improved | hazaj-musamman-akhrab-makfuf-mahzuf:base:10:drop | ہی سَم ملیں چرچا گُہر مرتبہ مارا |
| improved | hazaj-musamman-akhrab-makfuf-mahzuf-2:base:6:drop | گم عرصہ دَر عیادت خودی کافر |
| improved | hazaj-musamman-akhrab-makfuf-mahzuf-4:base:1:drop | طعن جلی باغ روش جو ہر فُرقت |
| improved | hazaj-musaddas-mahzuf:base:9:drop | تہی ضبط کہنے یار کہتی |
| improved | hazaj-musaddas-akhrab-maqbuz-mahzuf:base:10:drop | دھوکا سُخن گرانی پوچھی |
| improved | hazaj-musaddas-akhram-ashtar-mahzuf:base:8:replace | کرتا زُنّار باعث نقشہ |
| improved | hazaj-murabba-ashtar-maqbuz-muzaaf:base:8:replace | قال زاری غیب خُود کی موسم لگن مجھے |
| improved | rajaz-musamman-matvi:base:3:replace | ڈالیے ناز لئے نامے مزے فرعون گرہ |
| improved | ramal-musamman-salim:base:1:replace | لفظ ظرف دُود جاتی فن خوشی تابی لڑکپن |
| improved | ramal-musamman-mahzuf:base:1:drop | دو توقعّ شاید کن فِدا منت سُنا |
| improved | ramal-musamman-makhbun-mahzuf-maqtu:base:4:replace | دَم دولت دیا دعویٰ گئی جلتی روزن |
| improved | ramal-musaddas-mahzuf:base:8:replace | بازو شش تن برس گفتار بک |
| improved | ramal-musaddas-makhbun-mahzuf-musakkan-2:base:2:drop | گنہ شاہد تازہ پیری |
| improved | ramal-musaddas-makhbun-mahzuf-musakkan-2:base:8:replace | تلے ڈر تار قدح چین جم |
| improved | mutadarik-musamman-makhbun:base:8:replace | پڑی وش دبی سُن مِرا کُل سفر |
| improved | mutadarik-musaddas-salim:base:2:drop | کوزہ طلبی کشمکش |
| improved | mutadarik-murabba-mukhalla-muzaaf:base:1:drop | پارسائی سادہ زیاں |
| improved | muzare-musamman-salim:base:3:drop | گُریزاں سی کِس حریفانہ دیدہ ٹیڑھا لت قد |
| improved | muzare-musamman-makfuf-mahzuf:base:4:drop | شفق یاری دیکھنا گنہ حمزہ زیادہ |
| improved | muzare-musamman-akhrab:base:3:replace | تاکہ شرر تقاضا زرد قماش بارے |
| improved | muzare-musaddas-akhrab-makfuf:base:8:replace | سب کاش بالی گور وبال بیضہ |
| improved | mujtass-musamman-makhbun-4:base:7:replace | فگن زمانہ نفرت تلاش قال ملت |
| improved | mujtass-musamman-makhbun-mahzuf-2:base:7:replace | سفال ٹھہریں مار قصور خشت شرف |
| improved | mujtass-musamman-makhbun-mahzuf-musakkan-2:base:3:replace | تلے کمان مریم نُمو گناہوں خطّ |
| improved | muqtazab-musamman-salim:base:4:drop | زحمت گنج ہر چھوڑ صہبا خوار ہش نوش بز |
| improved | muqtazab-musamman-matvi:base:3:drop | جو حضور طُرّہ ذرا تشنہ قصور زیاں |
| improved | muqtazab-musamman-matvi:base:5:replace | نخشب شفق سی قضا پردہ کاغذی وہاں کہہ |
| improved | khafif-musamman-salim:base:7:replace | رونا گیری گیری مرا گردُوں چہرہ وحشی دو |
| improved | khafif-musaddas-makhbun:base:2:drop | سپہ سُن خلد نقش پیا کیسا |
| improved | khafif-musaddas-makhbun:base:7:drop | دو محبّت گداز بَن جہت حج |
| improved | madid-musamman-salim:base:2:drop | طُرّہ خطِّ کردہ لذت صنوبر دھوکا دِن |
| improved | basit-musamman-salim:base:8:drop | بردار رفتار فتنہ عشوہ لالہ میں |
| improved | basit-musamman-salim:base:9:drop | پانی سیاہی قدم ور نافہ کنج تن |
| improved | jadid-musaddas-salim:base:5:replace | سینہ سَر ساز خطِّ حد تحفہ جگر |
| improved | jadid-musaddas-salim:base:10:drop | پوشی مارے خستہ صد رنگ جس |
| improved | tavil-murabba-salim:base:2:replace | علی وظیفہ خُود |
| improved | hazaj-musamman-salim-muzaaf:base:4:drop | سویدا قتل سائے ڈوبی ٹپکا ہیچ مکتب رہگزر مستی نوشی عجب چاہا تپِش لذت |
| improved | jamil-murabba-salim:base:10:replace | ولے نوازش یگانہ بت |
| improved | rubai-hazaj-musamman-akhrab-makfuf-abtar:base:10:drop | جلاّد جراحت تپش سایہ سا |
| improved | rubai-hazaj-musamman-akhram-ashtar-makfuf-majbub:base:5:drop | باہر ہی رب نے قد وش کرو ڈر |
| improved | rubai-hazaj-musamman-akhrab-akhram-abtar:base:10:drop | حیرت مجھی بازو حد طاعت تَن |
| improved | rubai-hazaj-musamman-akhram-akhrab-majbub:base:1:drop | عبرت بہتر لازم دِن سی کمر |
| improved | rubai-hazaj-musamman-akhram-abtar:base:7:drop | ہیں دربانی بانی ظاہر |
| improved | rubai-hazaj-musamman-akhram-abtar:base:9:drop | لگ سُن دائم ورنہ تو بھولا |
| improved | rubai-hazaj-musamman-akhram-akhrab-makfuf-majbub:base:2:drop | وابستہ نَے چاہا تمامی سبو |

## Forms not tiled

None.
