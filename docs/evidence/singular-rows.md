# Singulars whose 2015 row is wrong

Status: 27 December 2026 (#305, R-LEX-001, ADR-049). The singulars that #280 found wrong or doubtful while it checked their plurals, one by one, with eight more words of the same kinds. The improved profile reads the corrections; the parity profile reads the 2015 rows as before.

This list is kept by hand. The rows themselves are in `data/lexicon/` (`n:210` to `n:218`) and `data/lexicon/superseded.tsv`. Everything here was copied from the pages, not recalled (C-08). "Vazn" is the weight Rekhta Dictionary prints on a word's page: 1 is short, 2 long. Where a source prints no weight, the weight follows from the vowels and nasals it prints. A nasal long vowel is long, and its ن weighs nothing (Thiesen, §296, p. 195; handbook §1.2).

## Corrected by rule

R-WGT-050 corrects these for every word with the same fault, so they have no row of their own (`packages/data/test/noon-cluster.test.ts`).

| Word | Old weight | New weight | Source |
|---|---|---|---|
| فرہنگ | `==` | `==-` | Rekhta farhang, vazn 221; Platts p. 780 |
| سرہنگ | `==` | `==-` | Rekhta sarhang, vazn 221; Platts p. 658 |
| خاوند | `==` | `==-` | Rekhta khaavind, vazn 221; Platts p. 486 |
| خداوند | `-==-`, `-==` | `-==-` | Rekhta khudaavand, vazn 1221; Platts p. 487 |
| سرونٹ | `==` | `==-` | Urdu Lughat, sarwinṭ |
| چھلانگ | `-==` | `-=-` | Rekhta chhalaang, vazn 121; Platts p. 463 |
| چھٹانک | `-==` | `-=-` | Rekhta chhataank, vazn 121 |
| پلانٹ | `-==` | `-=-` | Rekhta taksiifii-plant, the n marked nasal |
| گرانٹ | `-==` | `-=-` | No page with its weight was found. Handbook §1.2: a ن after a long vowel, before a consonant, as in چھلانگ |

## Corrected by a new row

| Word | Old weight | New weight | Source | Rows |
|---|---|---|---|---|
| آئڈیل | `=-=-`, `==-=` | `=--=`, `==-=` | Urdu Lughat, āʼiḍiyal; its other spelling آئیڈیل is āʼīḍiyal, `==-=`, and stays | `n:210` for `m:25` |
| اقلیت | `--==`, `===` | `-=-=`, `-===` | Rekhta aqalliyat, vazn 1212; Urdu Lughat, aqalliyat or aqalliyyat | `n:211` for `m:3603`, `n:212` for `v:281` |
| بیاج | `==` | `=-` | Rekhta byaaj, vazn 21; Platts p. 204, byāj | `n:213` for `m:10245` |
| بیاز | `==` | `=-` | Platts p. 205, byāz; a form of بیاج, which also read this row | `n:214` for `v:647` |
| ملمع | `=-=` | `-==` | Rekhta mulamma, vazn 122; Platts p. 1065 | `n:215` for `m:50031` |
| ٹھونگ | `==` | `=-` | Rekhta Tho.ng, vazn 21; Platts p. 365 | `n:216` for `m:65394` |
| ڈانٹھ | `==` | `=-` | Rekhta Daa.nTh, vazn 21 | `n:217` for `m:73775` |
| جھونٹھ | `==` | `=-` | Rekhta jhuu.nTh, vazn 21 | `n:218` for `v:946` |

## A wrong second row left out

Another row of the word already has the source's weight.

| Word | Left out | Stays | Source | Row |
|---|---|---|---|---|
| دانت | `==` | `=-` | Rekhta daant, vazn 21; Platts p. 503 | `m:22216` |
| چونچ | `==` | `=-` | Rekhta chonch, vazn 21; Platts p. 453 | `m:72189` |
| مانگ | `==` | `=-` | Platts p. 986, māṅg | `m:42405` |
| جھونٹ | `==` | `=-` | Rekhta jhuu.nT, vazn 21; Platts p. 410 | `v:945` |
| جھونک | `==` | `=-` | Rekhta jho.nk, vazn 21; Platts p. 411 | `v:950` |
| لونگ | `==` | `=-` | Rekhta lau.ng, vazn 21; Platts p. 971 | `v:1851` |
| باڑ | `=-=-` | `=-` | Rekhta baad, vazn 21; Platts p. 121. The 2015 split has the word twice | `m:7230` |
| آہنگ | `==` | `==-` | Platts p. 111, āhang | `e:538` |

`v:945` and `v:946` were also read for جھوٹ, which keeps only its own `=-`.

## Left as they are

| Word | Weights | Why |
|---|---|---|
| جمال | `-=-`, `==-` | Two words with one spelling: jamāl, beauty (Rekhta jamaal, vazn 121; Platts p. 388), and jammāl, camel driver (Rekhta jammaal; Urdu Lughat) |
| عظمت | `--=`, `==` | Both are sourced: Platts p. 762, ʻaz̤amat, vulgarly ʻaz̤mat; Rekhta azmat, vazn 22. Neither costs more than the other |
| کیبنٹ | `=-=` | No page with its weight was found. Rekhta's Hindi spelling, कैबिनेट, has three syllables, kai-bi-neṭ, which agrees; its Urdu one, kaibinṭ, leaves the last vowel open. So the row is not contradicted |
| پاژند | `==`, `==-` | Not settled. The 2015 split has ی for ژ, but Rekhta paazhand marks the ن nasal and gives no vazn, while the handbook (§1.2) has a nasal ن only after a long vowel or in the first syllable. Both weights are read |
