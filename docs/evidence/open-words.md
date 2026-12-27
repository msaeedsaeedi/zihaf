# Words the 2015 rows and the sources weigh otherwise

Status: 27 December 2026 (#239, R-LEX-001, ADR-049). Words that kept sound lines from their poem's metre, and that #240 left without a row because no source settled them. The improved profile reads the corrections; the parity profile reads the 2015 rows as before.

This list is kept by hand. The rows themselves are in `data/lexicon/` (`n:219` to `n:241`) and `data/lexicon/superseded.tsv`. Everything here was copied from the pages, not recalled (C-08). "Vazn" is the weight Rekhta Dictionary prints on a word's page: 1 is short, 2 long. "Lines" are the development lines with the word whose readings include their poem's metre, before and after.

## Corrected by a new row

| Word | Old weight | New weight | Lines | Source | Rows |
|---|---|---|---|---|---|
| انہوں | `=x` | `-x` | 1 → 7 of 10 | Rekhta unho.n and inho.n, vazn 12; the 2015 row of its other spelling, انھوں, agrees | `n:219`, `n:220` for `v:321` |
| مہندی | `=-x` | `=x` | 2 → 10 of 14 | Platts p. 1109, meṅhdī. Rekhta meh.ndii has vazn 122, which no line here needs; neither has `=-x` | `n:221` for `m:54724` |
| مہندیاں, مہندیوں | `=--x` | `=-x` | none | The plurals of meṅhdī; Platts Grammar §41, p. 40 | `n:222` for `p:9015`, `n:223` for `p:9016` |

## A second weight beside the 2015 one

| Word | 2015 weight, kept | Added | Lines | Source | Row |
|---|---|---|---|---|---|
| مینہ | `=-` (Rekhta me.nh, vazn 21) | `=` | 0 → 9 of 9 | Platts p. 1081, miṅh, the same as meṅh; p. 1108, meṅh, mīṅh | `n:224` |
| روپے | `=x` (Rekhta ruupe, vazn 22) | `-x` | 1 → 4 of 4 | Platts p. 586, rupai, the plural of rupayā, whose و "is inserted merely to indicate that the vowel of ر is u" | `n:225` |

نشے, پیالے, پکے and ہندسے take a second weight from their singular by rule (R-LEX-025), and ملو is read as a verb form (R-LEX-026). They have no row here.

## A last consonant doubled before izafat

R-CRW-013 doubles it for a word whose row ends in a shadda. The 2015 rows of these words have none. Each new row (`n:226` to `n:241`) has the weight of the old one, and the shadda as Platts prints it. Platts calls the single letter vulgar in most of them; it can still be read before izafat, and is all that is heard elsewhere.

| Word | Platts | Word | Platts |
|---|---|---|---|
| محب | p. 1007, muḥibb | مخل | p. 1012, muḵẖill |
| محل | p. 1010, maḥall | مقر | p. 1055, maqarr; muqirr |
| مستحق | p. 1031, mustaḥaqq, mustaḥiqq | ممد | p. 1068, mumidd |
| مستعد | p. 1032, mustaʻidd | اہم | p. 110, ahamm, ahamm-ĕ-umūr |
| مستقر | p. 1032, mustaqarr, mustaqirr | اخص | p. 30, aḵẖaṣṣ |
| مستقل | p. 1032, mustaqill | اشد | p. 56, ashadd |
| مشتق | p. 1038, mushtaqq | اقل | p. 63, aqall, aqall-i-darja |
| مضر | p. 1043, muẓirr | | |

پرتو needs no row: its 2015 row, پَر+تَو, already has the zabar that makes it *partav* in izafat (Platts p. 242; R-CRW-011).

## Not settled

No row was added. Either the sources disagree with each other or with the lines, or no source for the word has been opened yet. #239 has them.

| Word | The engine reads | The lines need | What the sources say |
|---|---|---|---|
| انگیا, انگیاں | `=-x` | `=x` | Platts p. 98, aṅgiyā; Rekhta, `--=`, whose short first syllable no line has |
| منگا, منگائی | `=x`, `==x` | `-x`, `-==` | Platts p. 1081, maṅgānā, which can be read with a nasal vowel; Rekhta mangaanaa, vazn 222, as the engine |
| انگڑائی | `=-=x` | `==x` | Platts p. 97, aṅgṛāʼī, three syllables; Rekhta, `=-==`, as the engine |
| سنگار | `==-` | `-=-` | Platts p. 686, siṅgār, which can be read with a nasal vowel; Rekhta, vazn 221, as the engine |
| پائیدار, ناپائیدار | `===-` (guessed), `====-` | `=-=-`, `==-=-` | Rekhta paa.edaar, vazn 2221, as the engine |
| تیوہار | `-==-` | `--=-`, `==-` | Rekhta, vazn 221; Platts p. 353, teʼohār; neither gives `--=-` |
| ببر | `-=`, `==` | `=-` | Platts p. 130 and Rekhta, babar, `-=`: the lines are doubtful, not the row |
| بعینہ | `-=-x` | `-==-`, `-==` | Platts p. 158, bi-ʻainihi, as the engine; the two lines differ from each other |
| لکھو, اٹھو | `-x` | `==`, `=-` | Handbook §2.4 doubles likhaa and uThaa now and then; it does not name these forms |
| پنہا | `==` | `-=` | Platts p. 275, pinhānā, another word than the lexicon's |
| پوے, کسان (in izafat), ناامیدی, حیدرآباد, الحزن | | | No source opened that weighs the word as the lines do |
