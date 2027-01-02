# Golden v0: lines copied from *Bahr-ul-Fasahat*

WP-QA-06, #116, ADR-036, ADR-040. Golden v0 is at least 100 lines, mostly in metres and rules the Ghalib labels do not cover (Chapter 7, "Corpora"; #274 holds the target after v1). Written 25 December 2026, with the first batch; updated with each batch. The maintainer checked the first two batches on 26 December 2026 and the third on 1 January 2027: their 80 lines are in `data/corpus/golden.tsv` and make, with the pilot's 20, the 100 lines of golden v0. The lines were chosen, copied and checked without any engine's output.

## Method

As the pilot (`golden-pilot.md`), which the maintainer approved:

- **Source.** Najm-ul-Ghani, *Bahr-ul-Fasahat* (Lucknow, 1927), archive.org item `bahrulfasaahat`, marked public domain there. The printed page is the photo's number: `page/n<page>_w1000.jpg`. The scan is 1024 px wide: a larger width gives the same pixels, as the item's own JP2 for p. 220 shows.
- **Index.** Agents (Claude Opus 5.5) read pp. 125–290 and listed every bahr heading and every example under it: the poet as printed, whether the book splits the words foot by foot, and whether it is Urdu. Ghalib's couplets were marked as his without their words. The metre sections run from p. 180 (hazaj) to p. 282; from p. 283 the book treats rhyme.
- **Choice.** A couplet is taken if its metre is in the catalogue, the book divides its words into pieces with a foot name each, it is Urdu and not by Ghalib, its page is not one of the pilot's, and its poet's death date is published on a page that was opened and is before 1966 (C-05). Unlabelled metres first, common before rare; labelled metres only for the rules their split shows.
- **Copying.** Two agents (Opus) copied each couplet and its split from the photo, without seeing each other's copy or any engine output; a third settled every cell where they differed by looking at the page. The maintainer checks every line against the photo in a review sheet, one per batch, before it is imported by `import:golden`; the sheet is removed then.

## Poets

Death dates as the opened pages give them: Mir Hasan 1786, Mir 1810, Jur'at 1810, Insha 1817, Nasikh 1838, Momin 1852 (Rekhta's profile of each), Zafar 1862 and the book's author 1941 (as for the pilot). The second and third batches give theirs below. No page that was opened gives a date for Muhammad Raza Barq or for Rafiq, so their couplets are not taken.

## First batch

21 lines in 10 couplets, pp. 189–278. All pass the golden checks (L-37) as copied: the printed feet are the metre's and the word weights add up to them.

| Metre | Lines | Ghalib label | Class |
|---|--:|---|---|
| `mutaqarib-musamman-mahzuf` | 2 | none | common |
| `mutaqarib-murabba-aslam-salim-muzaaf` | 2 | none | common |
| `hazaj-musaddas-akhram-ashtar-mahzuf` | 2 | none | common |
| `mutadarik-musamman-maqtu-mahzuf` | 2 | none | common |
| `rubai-hazaj-musamman-akhrab-makfuf-abtar` | 3 | none | common |
| `rubai-hazaj-musamman-akhrab-maqbuz-abtar` | 1 | none | common |
| `ramal-musaddas-salim` | 2 | none | rare |
| `hazaj-musaddas-salim` | 1 | none | rare |
| `mutadarik-musamman-makhbun` | 2 | none | rare |
| `ramal-musaddas-mahzuf` | 2 | yes | common |
| `ramal-musamman-mashkul` | 2 | yes | common |

Of the 154 current metres, 128 have no label from Pritchett's Ghalib or the pilot: 19 common regular, 86 rare regular, 12 rubai forms, 8 Hindi and 3 zamzama. The first batch covers 9 of them (4 common regular, 3 rare, 2 rubai forms).

Rules the printed splits show, as copied (each line may show several): R-WGT-020 on 15 lines, R-WGT-050 on 10, R-WGT-060 on 10, R-CRW-030 on 4, R-CRW-010 on 3, R-CRW-020 on 2, R-MTR-002 on 2. Not yet shown: R-WGT-030, R-WGT-040, R-WGT-070, R-WGT-080, R-CRW-011, R-CRW-012, R-CRW-040, R-MTR-003.

## Second batch

25 lines in 10 units (bf:27–bf:36), pp. 250–279. Death dates from the opened Rekhta profiles: Qalaq 1879 (the page is titled Asad Ali Khan Qalaq), Goya 1850, Ameer Minai 1900, Ismail Merathi 1917; Rind 1857 as for the pilot.

| Metre | Lines | Ghalib label | Class |
|---|--:|---|---|
| `khafif-musaddas-makhbun-mahzuf-2` | 2 | none | common |
| `khafif-musaddas-makhbun-mahzuf-maqtu-2` | 2 | none | common |
| `mujtass-musamman-makhbun-mahzuf` | 1 | none | common |
| `rubai-hazaj-musamman-akhrab-maqbuz-abtar` | 10 | none | common |
| `rubai-hazaj-musamman-akhrab-maqbuz-makfuf-majbub` | 4 | none | common |
| `jadid-musaddas-salim` | 2 | none | rare |
| `jadid-musaddas-makhbun` | 2 | none | rare |
| `basit-musamman-makhbun` | 2 | none | rare |

With both batches, 16 of the 128 unlabelled metres have a line (7 common regular, 6 rare, 3 rubai forms). The second batch adds R-WGT-070 (2 lines) and R-WGT-080 (1); with it R-CRW-010 is on 16 lines, R-WGT-020 on 33, R-WGT-050 on 24, R-WGT-060 on 18. Not tagged then: R-WGT-030, R-WGT-040, R-CRW-011, R-CRW-012, R-CRW-040, R-MTR-003. The rule tags are the copies' reading of the split and are checked with the rest.

The two copies gave the same weights on 25 of the 27 misras copied; the settling took the page's reading for the other two (bf:30b, bf:34a).

## Third batch

34 lines in 18 couplets (bf:37–40, 42–53, 55, 56), pp. 166–179 and 246, written 31 December 2026 and checked on 1 January 2027. All 34 were accepted, which brings golden v0 to 100 lines.

All but bf:56 come from the chapter on the letters taqti' counts and leaves out (pp. 165–179). They were chosen for the rules, not the metres: the examples there stand under no metre heading, so the metre is the catalogue's whose feet the split prints. bf:56 (p. 246) is a couplet whose two misras stand in different forms of muzare, which the book allows.

Death dates from the Rekhta profiles, opened on 31 December 2026: Dard 1785, Bedar 1797, Zauq 1854, Amanat 1858, Safeer Bilgrami 1890, Muhammad Husain Azad 1910; Munir 1880 as for the pilot, the others as above.

| Metre | Lines | Ghalib label | Class |
|---|--:|---|---|
| `ramal-musamman-makhbun-mahzuf-maqtu` | 11 | yes | common |
| `hazaj-musamman-salim` | 5 | yes | common |
| `ramal-musamman-mahzuf` | 4 | yes | common |
| `ramal-musamman-salim-makhbun-mahzuf` | 3 | none | common |
| `muzare-musamman-akhrab-makfuf-mahzuf` | 3 | yes | common |
| `mutaqarib-musamman-salim` | 2 | yes | common |
| `mujtass-musamman-makhbun-mahzuf` | 1 | none | common |
| `mujtass-musamman-makhbun-mahzuf-musakkan` | 1 | yes | common |
| `khafif-musaddas-makhbun-mahzuf-maqtu` | 1 | yes | common |
| `khafif-musaddas-makhbun-mahzuf-maqtu-2` | 1 | none | common |
| `mutaqarib-musamman-mahzuf` | 1 | none | common |
| `muzare-musamman-akhrab-mahzuf` | 1 | none | rare |

When it was imported, the batch was the first with lines tagged R-CRW-012 (12 lines), R-WGT-040 (6), R-CRW-011 (1) and R-CRW-040 (1). R-MTR-003 is still not shown.

**Tags added on 2 January 2027** to seven lines of the first two batches, whose splits show a rule they were not tagged with. No text, split or weight changed.

- R-WGT-040, one consonant after a long vowel, which opens the next piece and carries no izafat: سوا | ل (bf:31b), خا | ک (bf:32c), وا | ہ (bf:35a), برا | ت (bf:35d), عتا | ب (bf:36a).
- R-WGT-030, two consonants after a long vowel, of which one is not counted: دوست, split دو | س (bf:24b), and زیست at a line end, فعول with its م (bf:34c). The maintainer asked whether دو | س, without its ت, is right. Page 231 prints it so, and page 171 gives the rule: of three letters without a vowel in a row, inside a misra the first stays, the second is given a vowel and the third is not counted; at the end of a misra the first two stay and the third drops. Its two examples are دوست and زیست.

**Copying.** Two blind copies as before, copy A by Claude Opus 5.6 and copy B by an Opus agent. Unlike the earlier batches, no third reader settled the differences: the writer of copy A did, with each disputed word magnified. The `copies` column names every cell settled, and copy B's reading was taken where the page has it (عدو in bf:37a, where A had عدد). The copies differed in the text of 9 of the 35 misras copied and in the weights of 4 (bf:43b, not taken, is among the 9): two places B left as `?` (bf:39b), one misread word (bf:48a) and two choices of which word a syllable belongs to (bf:42b, bf:47b).

**Misprints corrected in the split.** The maintainer's check added one: د for the printed و before گلگو in bf:40a, the د of قدِ گلگوں. The other two are foot names. The checks read the split's foot names, so two misprinted names are given as the feet their pieces have, and the row's note says what is printed: فعلاتن for فاعلاتن in bf:39b, and علاتن for فاعلاتن in bf:51b.

## The maintainer's check

The first two batches: done on 26 December 2026, line by line in the two sheets; no cell was changed. Ten lines (bf:25a, 25b, 27a, 27b, 29a, 29b, 32a, 32b, 34b, 36a) were first marked `drop` because of the letters of their printed split, and then accepted: only the spelling was in question, not the text, the metre or the weights.

The third batch: done on 1 January 2027. One letter of a split was corrected (bf:40a, above). The maintainer asked whether وہ ہیں in bf:52b should be وہیں or وہ ہی; the page prints وہ and ہین as two words, so it stays. All three have the same weights.

The split is kept as the book prints it, but for the misprints named above, since it is evidence, and its letters are not modern spelling. The book writes a piece as it is heard (کڑی for گھڑی, دستے for دستِ), uses older spellings (ہی for ہے, بڑون for بڑوں) and has slips (درش in bf:27a, where the verse has وہ رشک; بالفر in bf:32a, without its ض; بے for نہ in bf:23b). The checks (L-37) read only the split's foot names; the weights are given per word of `text`.

## Not taken

- **Metres the book splits that the catalogue lacks** (for WP-DAT-06): kamil with مستفعلن mixed in (مضمر, p. 216); رجز مثمن مطوی مرفل (p. 213); ہزج مثمن مکفوف محذوف (p. 186), اخرب مقبوض ازل and, under that name, اخرب اہتم (p. 188; its weights are close to a rubai form, below); ہزج مسدس مقبوض (p. 189) and اخرب مقبوض مسبغ (p. 190); متقارب مثمن مقبوض اثلم (p. 227) and the اثرم forms of pp. 222–226, which the catalogue has only as Hindi metres; متدارک مسدس مخلع (p. 234).
- **Rubai misras whose printed feet are no catalogue form:** bf:33a (مفعول مفاعیل مفاعیلن فعول, Ismail Merathi, p. 278) and bf:34a (مفعول مفاعیل مفاعلن فع, Nasikh, p. 278). Either a misprint or a form the catalogue lacks; left for the catalogue's owner.
- **An extra final short the catalogue does not allow:** bf:43b (وہ نو وارد ہے کیا جانے دیار عشق کی رسمیں, Momin, p. 169). The book names its last foot مفاعیلان and so counts the ں of رسمیں. ہزج مثمن سالم has no extra final short here (R-MTR-002), and a ں adds no weight (R-WGT-050). The first misra is taken.
- **No usable split:** examples whose feet are printed under the whole misra without dividing the words (Jur'at, p. 207; Kishan Prashad Shad, pp. 206–207); lines of which one misra is not split (p. 189; the first of bf:55, p. 174).
- **No published death date found:** Muhammad Raza Barq (متقارب مسدس سالم, p. 229), Rafiq (کامل مثمن سالم, p. 215), Aziz Barelvi (three rubais, p. 277), Qadeer (مدید, p. 255) and Safi Amrohvi (طویل, p. 253). Many other examples are anonymous or by poets not yet looked up.
- **Already in the pilot:** three couplets first chosen (pp. 211, 218, 229) were the pilot's and were dropped.

## Metres without a golden line

WP-QA-06 asks that what no source covers is listed, not filled in (C-08). On 2 January 2027, 110 of the 154 current metres have no label from Pritchett's Ghalib, no pilot line and no golden line. This is what the index of *Bahr-ul-Fasahat*, pp. 125–290, says of each. It is a list for this one book: no other has been indexed, and looking in others is #274's. Examples were matched to metres by the weights of the feet the book prints; a last foot with one more short at its end counts as the same metre.

**The book splits an example, which was not taken (27):**

| Metre | Page | Example, and why it was not taken |
|---|---|---|
| `hazaj-musamman-maqbuz` | 183 | Bahadur Singh Kam Badayuni; death date not looked up |
| `hazaj-musamman-maqbuz-salim` | 184 | by Ghalib |
| `hazaj-musamman-akhrab-makfuf-salim` | 186 | no poet named |
| `rajaz-musamman-matvi` | 212–213 | no poet named; one misra split |
| `rajaz-musamman-makhbun-matvi` | 214 | no poet named |
| `ramal-musamman-salim` | 195 | one misra, quoted from a work (غرائب الجمل) with no poet named |
| `ramal-musamman-salim-makhbun-mahzuf-2` | 168, 199, 200 | Akbar (p. 168), death date not looked up; the others are by Ghalib |
| `ramal-musamman-makhbun` | 198 | Zafar, one misra of a stanza that ends in a Persian line; not chosen |
| `ramal-musaddas-makhbun-mahzuf-2` | 205 | Shaheed, one misra split; death date not looked up |
| `ramal-musaddas-makhbun-mahzuf-musakkan-2` | 205 | as the row above |
| `ramal-musaddas-makhbun` | 204 | no poet named |
| `mutaqarib-musaddas-salim` | 229 | Muhammad Raza Barq; no death date found |
| `kamil-musamman-salim` | 215 | Rafiq; no death date found |
| `vafir-musamman-salim` | 217 | Talib; death date not looked up |
| `muzare-musamman-makfuf-mahzuf` | 245 | no poet named |
| `muzare-musaddas-akhrab-makfuf` | 247–248 | no poet named |
| `mujtass-musamman-makhbun-2` | 250 | no poet named; the second misra only |
| `mujtass-musamman-makhbun-mahzuf-musakkan-2` | 252 | Shad Badayuni; death date not looked up |
| `muqtazab-musamman-salim` | 239 | Safi; death date not looked up |
| `muqtazab-musamman-matvi` | 239–240 | Sahar, death date not looked up; one couplet with no poet named |
| `sari-musaddas-makhbun-maksuf` | 261 | no poet named |
| `tavil-musamman-salim` | 253 | Kanhaiya Lal, death date not looked up; Safi Amrohvi, no death date found |
| `madid-musamman-salim` | 255 | Qadeer, no death date found; Safi, one misra split, death date not looked up |
| `basit-musamman-salim` | 256 | no poet named |
| `qarib-musaddas-akhrab-makfuf` | 267 | no poet named |
| `mushakil-musaddas-makfuf-mahzuf` | 268 | no poet named |
| `rubai-hazaj-musamman-akhrab-majbub` | 188–189 | Hakim, death date not looked up; the book calls the metre اخرب اہتم and prints its last foot as فعول, one short more than the catalogue's, and the misras stand in two weights |

**The same weights, under another bahr's feet (3).** `jamil-musamman-salim`: Zauq, p. 175, as فعول فعلن four times. `jamil-murabba-salim`: Talib, p. 227, as فعول فعلن twice. `khafif-musaddas-salim-makhbun-mahjuf`: p. 193, no poet named, as فاعلن فاعلن فعولن (hazaj). Whether such a split can stand for the catalogue's metre is not decided.

**Not settled by the index (28).** The book has split examples near these metres, but the index does not say which form each misra has, so none is claimed:

- `ramal-musaddas-makhbun-mahzuf` (pp. 206–207, whose words are not divided), `khafif-musaddas-makhbun-mahzuf` (p. 262, first feet mixed), `mujtass-musamman-makhbun-mahzuf-2` (p. 253, second and sixth feet mixed), `mutadarik-musamman-makhbun-muzaaf` (p. 233, mixed with فعلن of two longs), `mutadarik-musamman-muzaaf-salim` (p. 230, feet not in the index);
- the four اثرم forms of mutaqarib (pp. 222–226): `mutaqarib-musamman-asram-maqbuz`, `mutaqarib-musamman-asram-maqbuz-mahzuf`, `mutaqarib-musamman-asram-maqbuz-muzaaf`, `mutaqarib-musamman-asram-maqbuz-mahzuf-muzaaf`;
- 8 rubai forms (pp. 277 and 280, misras numbered by the book's circles): `rubai-hazaj-musamman-akhrab-makfuf-majbub`, `rubai-hazaj-musamman-akhram-ashtar-makfuf-majbub`, `rubai-hazaj-musamman-akhram-ashtar-abtar`, `rubai-hazaj-musamman-akhrab-akhram-abtar`, `rubai-hazaj-musamman-akhram-akhrab-majbub`, `rubai-hazaj-musamman-akhram-abtar`, `rubai-hazaj-musamman-akhram-akhrab-abtar`, `rubai-hazaj-musamman-akhram-akhrab-makfuf-majbub`;
- the 8 Hindi and 3 zamzama metres, which the book scans as forms of mutaqarib and mutadarik (pp. 172, 222–226, 232–234): `hindi-mutaqarib-musamman-muzaaf`, `hindi-mutaqarib-musaddas-muzaaf`, `hindi-mutaqarib-asram-maqbuz-mahzuf-muzaaf`, `hindi-mutaqarib-murabba-muzaaf`, `hindi-mutaqarib-asram-maqbuz-mahzuf`, `hindi-mutaqarib-musaddas-mahzuf`, `hindi-mutaqarib-musaddas-mahzuf-muzaaf`, `hindi-mutaqarib-murabba-mahzuf`, `zamzama-mutadarik-musamman-muzaaf`, `zamzama-mutadarik-musaddas-muzaaf`, `zamzama-mutadarik-murabba-muzaaf`.

**No split example in the index (52).** 8 of them have an example that is not split: `rajaz-musaddas-salim` (p. 214), `rajaz-musaddas-matvi` (p. 214), `hazaj-murabba-salim` (p. 194), `hazaj-murabba-salim-2` (p. 194), `ramal-murabba-salim` (p. 207), `hazaj-murabba-mahzuf-2` (p. 256), `madid-murabba-salim` (p. 256), `kamil-murabba-salim` (pp. 216–217). The other 44: `hazaj-musamman-akhrab-makfuf-mahzuf-2`, `hazaj-musamman-akhrab-makfuf-mahzuf-3`, `hazaj-musamman-akhrab-makfuf-mahzuf-4`, `hazaj-murabba-ashtar-maqbuz-muzaaf`, `hazaj-murabba-mahzuf`, `hazaj-murabba-mahzuf-muzaaf`, `mutaqarib-musamman-salim-muzaaf`, `mutaqarib-musaddas-mahzuf`, `mutadarik-musamman-salim-maqtu`, `mutadarik-musaddas-salim`, `mutadarik-murabba-mukhalla-muzaaf`, `kamil-musaddas-salim`, `vafir-musaddas-salim`, `vafir-musaddas-maqtuf`, `muzare-musamman-salim`, `mujtass-musamman-salim`, `mujtass-musamman-makhbun-3`, `mujtass-musamman-makhbun-4`, `mujtass-musaddas-makhbun`, `mujtass-musaddas-makhbun-2`, `munsareh-musamman-salim`, `munsareh-musaddas-matvi-maksuf`, `sari-musaddas-salim`, `khafif-musamman-salim`, `khafif-musaddas-salim`, `khafif-musaddas-makhbun-mahjuf`, `tavil-musamman-salim-maqbuz`, `tavil-musamman-maqbuz`, `madid-musamman-makhbun`, `madid-musamman-makhbun-2`, `madid-musamman-makhbun-3`, `madid-musamman-makhbun-4`, `madid-musamman-makhbun-5`, `madid-musamman-salim-makhbun`, `qarib-musaddas-salim`, `mushakil-musaddas-salim`, `hazaj-murabba-ashtar`, `hazaj-murabba-ashtar-maqbuz`, `hazaj-musamman-maqbuz-mahzuf`, `ramal-musaddas-makhbun-2`, `mutaqarib-murabba-salim`, `tavil-murabba-salim`, `hazaj-musamman-salim-muzaaf`, `mutaqarib-musaddas-muzaaf-maqbuz-aslam`.

## What the book still holds

From the index of pp. 165–290: the metre sections (pp. 180–282) hold 177 Urdu examples, not by Ghalib, whose words are split foot by foot, about 350 misras. The pilot and the first two batches take 66 of those misras, and bf:56 of the third two more. Of the rest:

- **By a named poet, about 240 misras less those taken.** Most of what is left is in metres the catalogue lacks, by poets with no date found, or in labelled metres. An estimate of 30–50 more usable lines, mostly in labelled metres, which serve the rules more than the metres.
- **Unattributed, 56 examples, about 110 misras,** many in rare metres no label covers (muzare, qarib, mushakil, sari, khafif murabba). The book names no poet for them; whether C-05 admits them is not settled here.
- **pp. 165–179,** the chapter on letters dropped in taqti: 37 split couplets by named poets, under no metre heading. The third batch takes 17 of them; their metre is read from the printed feet alone.

So the book alone gives golden v0 about 76–96 lines from named poets beyond the pilot, or about 96–116 with the pilot's 20; with the unattributed examples, well over 100.

## Copying accuracy

Those three pilot couplets were copied again, blind, before the overlap was seen, which measures the copying against six lines the maintainer has checked:

| Copy | Text right | Weights right | Split letter for letter |
|---|--:|--:|--:|
| First (Opus), blind | 5 of 6 | 6 of 6 | 1 of 6 |
| Second (Opus), blind | 5 of 6 | 6 of 6 | 0 of 6 |
| Settled against the page | 6 of 6 | 6 of 6 | 1 of 6 |

Both copies misread one word (گھنگروؤں), each differently; the settling read it right. The splits differ from the checked ones by a mark, a space or a letter (آ for the printed اا, a ن or ھ added, a pesh the pilot leaves out), which changes no weight. On the 21 new lines the two copies gave the same weights on every line; they differed in the text or the split on 15.

## Cost

Index: five agent runs over 166 pages, about 650,000 tokens. First batch: two copies and the settling, about 850,000 tokens for 27 lines copied (21 kept). Second batch: about 470,000 tokens for 27 misras copied (25 kept). Page photos: about 10 MB, one request every few seconds, with a generic user agent; archive.org often cut a response short.
