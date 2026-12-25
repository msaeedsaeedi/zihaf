# Golden v0: lines copied from *Bahr-ul-Fasahat*

WP-QA-06, #116, ADR-036, ADR-040. Golden v0 is at least 100 lines, mostly in metres and rules the Ghalib labels do not cover (Chapter 7, "Corpora"; #274 holds the target after v1). Written 25 December 2026, with the first batch; updated with each batch. No engine has scanned these lines: they are scanned only after the maintainer has checked them.

## Method

As the pilot (`golden-pilot.md`), which the maintainer approved:

- **Source.** Najm-ul-Ghani, *Bahr-ul-Fasahat* (Lucknow, 1927), archive.org item `bahrulfasaahat`, marked public domain there. The printed page is the photo's number: `page/n<page>_w1000.jpg`. The scan is 1024 px wide: a larger width gives the same pixels, as the item's own JP2 for p. 220 shows.
- **Index.** Agents (Claude Opus 5.5) read pp. 125–290 and listed every bahr heading and every example under it: the poet as printed, whether the book splits the words foot by foot, and whether it is Urdu. Ghalib's couplets were marked as his without their words. The metre sections run from p. 180 (hazaj) to p. 282; from p. 283 the book treats rhyme.
- **Choice.** A couplet is taken if its metre is in the catalogue, the book divides its words into pieces with a foot name each, it is Urdu and not by Ghalib, its page is not one of the pilot's, and its poet's death date is published on a page that was opened and is before 1966 (C-05). Unlabelled metres first, common before rare; labelled metres only for the rules their split shows.
- **Copying.** Two agents (Opus) copied each couplet and its split from the photo, without seeing each other's copy or any engine output; a third settled every cell where they differed by looking at the page. The maintainer checks every line against the photo in the review sheet (`data/corpus/review/golden-v0.tsv`) before it is imported by `import:golden`.

## Poets

Death dates as the opened pages give them: Mir Hasan 1786, Mir 1810, Jur'at 1810, Insha 1817, Nasikh 1838, Momin 1852 (Rekhta's profile of each), Zafar 1862 and the book's author 1941 (as for the pilot). No page that was opened gives a date for Muhammad Raza Barq or for Rafiq, so their couplets are not taken.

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

## Not taken

- **Metres the book splits that the catalogue lacks** (for WP-DAT-06): wafir (p. 217); kamil with مستفعلن mixed in (مضمر, p. 216); رجز مثمن مطوی مرفل (p. 213); ہزج مثمن مکفوف محذوف (p. 186), اخرب مقبوض ازل and اخرب اہتم (p. 188); ہزج مسدس مقبوض (p. 189) and اخرب مقبوض مسبغ (p. 190); متقارب مثمن مقبوض اثلم (p. 227) and the اثرم forms of pp. 222–226, which the catalogue has only as Hindi metres; متدارک مسدس مخلع (p. 234).
- **No usable split:** examples whose feet are printed under the whole misra without dividing the words (Jur'at, p. 207; Kishan Prashad Shad, pp. 206–207); lines whose second misra is not split (p. 189).
- **No published death date found:** Muhammad Raza Barq (متقارب مسدس سالم, p. 229) and Rafiq (کامل مثمن سالم, p. 215). Many other examples are anonymous or by poets not yet looked up.
- **Already in the pilot:** three couplets first chosen (pp. 211, 218, 229) were the pilot's and were dropped.

## Copying accuracy

Those three pilot couplets were copied again, blind, before the overlap was seen, which measures the copying against six lines the maintainer has checked:

| Copy | Text right | Weights right | Split letter for letter |
|---|--:|--:|--:|
| First (Opus), blind | 5 of 6 | 6 of 6 | 1 of 6 |
| Second (Opus), blind | 5 of 6 | 6 of 6 | 0 of 6 |
| Settled against the page | 6 of 6 | 6 of 6 | 1 of 6 |

Both copies misread one word (گھنگروؤں), each differently; the settling read it right. The splits differ from the checked ones by a mark, a space or a letter (آ for the printed اا, a ن or ھ added, a pesh the pilot leaves out), which changes no weight. On the 21 new lines the two copies gave the same weights on every line; they differed in the text or the split on 15.

## Cost

Index: five agent runs over 166 pages, about 650,000 tokens. Copies: two per couplet and one settling run, about 850,000 tokens for 27 lines copied (21 kept). Page photos: about 10 MB, one request every few seconds, with a generic user agent; archive.org often cut a response short.
