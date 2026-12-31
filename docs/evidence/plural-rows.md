# Plurals in وں whose 2015 row differs from the singular

Status: 27 December 2026 (#280, ADR-049). The 124 plural rows #280 lists, one by one: 13 words #242 left open, and 119 whose weight is not the singular's with -on added, eight of them in both lists. 33 words are corrected, 5 get a second form (عظمتوں is in both groups), 3 garbled duplicates are left out, 62 rows are right as they are, 4 were corrected by #242, and 18 are not settled. The improved profile reads the corrections; the parity profile reads the 2015 rows as before.

This list is kept by hand. The rows themselves are in `data/lexicon/` (`n:171` to `n:208`) and `data/lexicon/superseded.tsv`.

## How a weight is found

1. **The singular** comes from a source someone opened: Platts' *Dictionary* (by page), Rekhta Dictionary (its word page, with its weight, "vazn", where it gives one: 1 is short, 2 long), or the Urdu Lughat of the Urdu Dictionary Board (udb.gov.pk), which prints the vowel signs. Mahendra Caturvedi's *A Practical Hindi-English Dictionary* (1970) supports one English loan. The Urdu Lughat's site stopped answering during the work: the words cited from it were read before that, and some loans that are not settled may still be found there.
2. **The plural** adds -on to the last consonant (Platts, *Grammar*, §41, p. 40), so that consonant opens the last syllable.
3. **The short *a* drops** when a word of two syllables has a short vowel in an open first syllable and *a* in the second: *jagah*, *jagheṅ* (Platts, *Grammar*, §34 Rem. c, p. 36: "generally"). So خبر `-=` gives خبروں `=x`. The consonant before the lost *a* closes the first syllable, which is then long: *iwaẓ*, *iw-ẓoṅ*. Longer words, such as بڑھئی, مسمط and سپروائزر, keep their *a*. The handbook has *naz̤roṅ* `=x` (ch. 3). The rule names only *a*, so روش (*ravish*) and بہت (*bahut*) keep their second vowel.
4. **A nasal long vowel is long**, not overlong (Thiesen, §296, p. 195): دانت, دانتوں `=x`.

A last وں may be long or short, `x`. Everything here was copied from the pages, not recalled (C-08).

## Corrected: the 2015 row is wrong

| Word | Old weight | New weight | Source for the singular | Rows |
|---|---|---|---|---|
| ڈھینگوں | `=-x` | `=x` | Rekhta Dhii.ng 21, nasal ī; a nasal long vowel is long | `p:10921` → `n:171` |
| درماندگیوں | `==--=-` | `==--x` | Rekhta dar-maa.ndagii, nasal ā (Platts p. 509 prints dar-māndagī); a nasal long vowel is long | `p:3665` → `n:172` |
| ہنسلیوں | `=--x` | `=-x` | Rekhta hanslii 22; Platts p. 1238, haṅslī | `p:12325` → `n:173` |
| رفتاریوں | `==-=-` | `==-x` | Rekhta raftaarii 222 | `p:4596` → `n:174` |
| لنگوروں | `==-x` | `==x` | Rekhta languur 221; Platts p. 966, laṅgūr | `p:7951` → `n:175` |
| بڑھئیوں | `--=-` | `---x` | Rekhta badhaii 112; Platts p. 153, baṛhaʼī | `p:1714, p:1751` → `n:176` |
| ڈانسوں | `=-x` | `=x` | Rekhta fancy-dance, the n marked nasal; Platts p. 563, ḍāṅs, gnat, weighs the same; a nasal long vowel is long | `p:10665` → `n:177` |
| جپسموں | `=-=x` | `=-x` | Rekhta gypsum, jipsam | `p:2874` → `n:178` |
| آستینوں | `=--x` | `=-=x` | Rekhta aastiin 2121; Platts p. 51, āstīn | `p:185` → `n:179` |
| آشوبیتوں | `==-=-` | `==--x` | Rekhta aashobayat 2212 | `p:226` → `n:180` |
| آفروں | `-x` | `=-x` | Urdu Lughat, āfar, an offer | `p:251` → `n:181` |
| آقائیتوں | `==-=-` | `==--x` | Rekhta aaqaaiyat 2212 | `p:265` → `n:182` |
| اقلیتوں | `==-x` | `-=--x` | Rekhta aqalliyat 1212 | `p:841` → `n:183` |
| انجینیروں | `==-=-` | `==--x` | Urdu Lughat, injīniyar; Caturvedi p. 77, iñjīniyar | `p:907` → `n:184` |
| اچلوں | `-=x` | `=x` | Rekhta achal 12; Platts p. 26, aćal; short *a* drops | `p:1004` → `n:185` |
| بیاجوں | `-=x` | `=x` | Rekhta byaaj 21; Platts p. 204, byāj | `p:1879` → `n:186` |
| جمہوریتوں | `==-=-` | `==--x` | Rekhta jamhuuriyat 2212 | `p:2757` → `n:187` |
| رئیسوں | `=-x` | `-=x` | Rekhta raiis 121; Platts p. 612, raʼīs | `p:4342` → `n:188` |
| روشوں | `-=-` | `--x` | Rekhta ravish 12; Platts p. 605, ravish | `p:4735` → `n:189` |
| سوروں | `-=-` | `=x` | Rekhta suvar 12; Platts p. 696, suwar; short *a* drops | `p:5756` → `n:190` |
| سپروائزروں | `-===x` | `-==--x` | Urdu Lughat, suparvāʼizar | `p:5819` → `n:191` |
| عظمتوں | `--=-` | `---x` | Platts p. 762, ʻaz̤amat; Urdu Lughat, the same | `p:6685` → `n:192` |
| عوضوں | `-=-` | `=x` | Rekhta ivaz 12; Platts p. 766, ʻiwaẓ, and ʻěwẓī before a vowel; short *a* drops | `p:6798` → `n:194` |
| لٹروں | `-=-` | `=x` | Rekhta hectoliter, liṭar; short *a* drops | `p:7994` → `n:196` |
| مرضوں | `--x` | `=x` | Rekhta maraz 12; Platts p. 1023, maraẓ, vulgarly marẓ; short *a* drops | `p:8602` → `n:197` |
| مسمطوں | `=-x` | `-=-x` | Rekhta musammat 122 | `p:8744` → `n:198` |
| مشککوں | `=--x` | `-=-x` | Rekhta mushakkik 122 | `p:8802` → `n:199` |
| پرورشوں | `==x` | `=--x` | Platts p. 256, parwarish; Rekhta parvarish | `p:9861` → `n:200` |
| پگوں | `=x` | `-x` | Rekhta pag 2; Platts p. 266, pag | `p:10124` → `n:201` |
| کرکٹوں | `==-` | `=-x` | Urdu Lughat, kirkiṭ, the game | `p:11361` → `n:202` |
| کمشنوں | `--=-` | `---x` | Platts p. 848, kamishanar, commissioner | `p:11642` → `n:203` |
| آئڈیلوں | `=--=-` | `=---x` | Urdu Lughat, āʼiḍiyal | `p:6` → `n:204` |
| بہتوں | `-=x` | `--x` | Rekhta bahut 12; Platts p. 182, bahut | `p:1868` → `n:208` |

## A second form added

The 2015 row stands, and a source has another form of the word beside it.

| Word | Weight kept | Weight added | Source | Row |
|---|---|---|---|---|
| عظمتوں | `---x` | `=-x` | Rekhta azmat 22; Platts p. 762, vulgarly ʻaz̤mat | `n:193` |
| فوقیتوں | `==-x` | `=--x` | Rekhta fauqiyat 212 (Platts p. 784, fauqīyat, is the 2015 row) | `n:195` |
| ڈھکنوں | `=x` | `=-x` | Rekhta dhakkan 22 | `n:205` |
| ککڑوں | `=x` | `=-x` | Rekhta kukkad 22; Platts p. 840, kukkaṛ | `n:206` |
| چمچوں | `=x` | `=-x` | Rekhta chammach 22; Platts p. 441, ćammać | `n:207` |

## Garbled duplicates left out

The word has a second 2015 row, which is right.

| Word | Weight left out | Source | Row |
|---|---|---|---|
| دیکھوں | `=-x` | Rekhta dekhnaa 212, dekh- with one kh; the 2015 split doubles it, and e:403 is right | `p:4254` |
| روموں | `==x` | Platts p. 607, rūm; the 2015 split has letters the word does not, and p:4758 is right | `p:4759` |
| صرافوں | `=x` | Platts p. 744, ṣarrāf; Rekhta sarraaf 221; the 2015 split drops the long ā, and p:6286 is right | `p:6285` |

## Right: the short *a* drops

All weigh `=x`. The page is where Platts' dictionary prints the short vowels, unless another source is named.

| Word | Singular | Row |
|---|---|---|
| اثروں | as̤ar p. 22 | `p:550` |
| بطخوں | bat̤aḵẖ p. 158 | `p:1577` |
| بطخوں | bat̤aḵẖ p. 158 | `p:1578` |
| بکسوں | bakas p. 160 | `p:1766` |
| بہنوں | bahan p. 191 | `p:1875` |
| جرسوں | jaras p. 379 | `p:2638` |
| جنموں | janam p. 392 | `p:2778` |
| جکڑوں | Rekhta jakad 12 | `p:2880` |
| جگتوں | jugat p. 383 | `p:2886` |
| جھڑپوں | jhaṛap p. 404 | `p:2988` |
| خبروں | ḵẖabar p. 486 | `p:3299` |
| دہلوں | duhal p. 545 | `p:4182` |
| دہنوں | dahan p. 547 | `p:4187` |
| رگڑوں | ragaṛ p. 598 | `p:4863` |
| سجنوں | sajan p. 643 | `p:5452` |
| سفروں | safar p. 662 | `p:5626` |
| صدفوں | ṣadaf p. 744 | `p:6266` |
| عددوں | ʻadad p. 759 | `p:6628` |
| لحدوں | laḥad p. 954 | `p:7808` |
| لٹکوں | laṭak p. 952 | `p:7998` |
| مغلوں | mug̠al p. 1051 | `p:8867` |
| مٹکوں | maṭak p. 998 | `p:8986` |
| ٹکٹوں | ṭikaṭ p. 357 | `p:9479` |
| ٹہلوں | ṭahal p. 364 | `p:9526` |
| پلکوں | palak p. 268 | `p:9947` |
| پہروں | pahar p. 285 | `p:10184` |
| ڈھلکوں | ḍhalak p. 572 | `p:10871` |
| کرموں | karam p. 826 | `p:11302` |
| کرنوں | kiran p. 828 | `p:11317` |
| کزنوں | Urdu Lughat kazan (also kazin) | `p:11408` |
| کسروں | kasar p. 833 | `p:11419` |
| کفنوں | kafan p. 839 | `p:11483` |
| کڑکوں | Rekhta kadak 12 | `p:11884` |
| ہرنوں | haran, hiran p. 1226 | `p:12309` |

## Right for another reason

Most differ from the singular because the singular's row is the wrong one, or another word.

| Word | Weight | Source for the singular | Row |
|---|---|---|---|
| آہنگوں | `==x` | Platts p. 111, āhang; the 2015 singular leaves out the last letter | `p:460` |
| باڑوں | `=x` | Rekhta baad 21; the 2015 singular is written twice over | `p:1413` |
| بیسیوں | `=-x` | Rekhta biisii 22; the listed singular بیس is another word | `p:1896` |
| تارکینوں | `=-=x` | Rekhta taarikiin, long last vowel; the listed singular تارک is another word | `p:1971` |
| تانترکوں | `=--x` | Rekhta taantrik 212 | `p:2022` |
| جارحیتوں | `=-=-x` | Rekhta jaarehiyyat, y doubled | `p:2535` |
| جمالوں | `-=x` | Rekhta jamaal 121 | `p:2735` |
| خاوندوں | `==x` | Rekhta khaavind 221 | `p:3287` |
| خداوندوں | `-==x` | Rekhta khudaavand 1221 | `p:3326` |
| دانتوں | `=x` | Platts p. 503, dāṅt, nasal ā | `p:3551` |
| درآمدوں | `==-x` | Rekhta dar-aamad 222 | `p:3599` |
| سرونٹوں | `==x` | Urdu Lughat sarwinṭ | `p:5559` |
| سرہنگوں | `==x` | Rekhta sarhang 221 | `p:5586` |
| شقوں | `=x` | Rekhta shiqq 21 | `p:6040` |
| شہروں | `=x` | Platts p. 738, shahr; the listed singular شہرت is another word | `p:6141` |
| فرہنگوں | `==x` | Rekhta farhang 221 | `p:7049` |
| فیڈروں | `=-x` | Urdu Lughat fīḍar; the listed singular فیڈ is another word | `p:7290` |
| لواحقوں | `-=-x` | Rekhta lavaahiq 122 | `p:7701` |
| مانگوں | `=x` | Platts p. 986, māṅg, nasal ā | `p:8250` |
| ملمعوں | `-=-x` | Rekhta mulamma 122; the 2015 singular is wrong | `p:8900` |
| پانوں | `=x` | Platts p. 219, pān | `p:9659` |
| پلانٹوں | `-=x` | Rekhta taksiifii-plant, the n marked nasal | `p:9934` |
| پیوندوں | `==x` | Rekhta paivand 221 | `p:10259` |
| چاپلوسیوں | `=-=-x` | Rekhta chaapluusii 2122 | `p:10330` |
| چونچوں | `=x` | Platts p. 453, ćoṅć, nasal o | `p:10451` |
| چھلانگوں | `-=x` | Rekhta chhalaang 121; Platts p. 463, ćhalāṅg | `p:10556` |
| چھٹانکوں | `-=x` | Rekhta chhataank 121 | `p:10576` |
| کرچیوں | `=-x` | Rekhta kirchii 22 | `p:11351` |

## Not settled

These keep the 2015 row. #280 stays open for them.

| Word | Weight now | What was found | Row |
|---|---|---|---|
| رینکوں | `=-x` | Rank is in no source opened; Platts p. 612 has only reṅk, braying, which would give `=x` | `p:4973` |
| پینٹوں | `=-x` | Caturvedi p. 439 has peṇṭ, paint; whether the n is nasal is not marked | `p:10255` |
| لانڈریوں | `=--=-` | In no source opened | `p:7761` |
| ایمبولینسوں | `=-==-x` | Caturvedi p. 100 has embulens; no source for the Urdu spelling with و | `p:1067` |
| آرگنائزیشنوں | `=--=-=-x` | The Urdu Lughat has only the spelling آرگنائیزیشن, with a long ī; the row agrees with it but for that vowel | `p:140` |
| بائیسکلوں | `==--x` | In no source opened; Caturvedi p. 797 has only sāikil | `p:1076` |
| برشوں | `=x` | Rekhta burish 12 and Platts p. 147 are other words; brush is in no source opened | `p:1522` |
| ٹفنوں | `=x` | Tiffin is in no source opened | `p:9418` |
| پچوں | `=x` | Platts p. 229 and Rekhta have pach, another word; the row is for pich (pitch) | `p:10082` |
| پیروں | `-=-` | The row reads an English word as *piyar*; no source opened has it. The other readings of پیروں are right (`=x`) | `p:10218` |
| چیمپینوں | `=--=-` | Rekhta aalamii champion has چَیمْپِیَن without a weight, which would give `=--x`; not checked in a second source | `p:10627` |
| ڈانسروں | `=-=-` | Dancer is in no source opened | `p:10667` |
| ڈیپارٹمنٹوں | `====x` | Rekhta home-department has two spellings, and a weight that fits neither | `p:10947` |
| کشنوں | `=x` | Cushion is in no source opened | `p:11463` |
| کلیکشنوں | `-=-=-` | In no source opened | `p:11584` |
| کیبنٹوں | `=-=-` | Rekhta cabinet has kaibinṭ and kebinṭ; the row reads a vowel between ن and ٹ | `p:11953` |
| کیپٹلوں | `=-=-` | In no source opened | `p:12001` |
| گرانٹوں | `-=x` | Rekhta miizaaniya graant has girānṭ; whether the n is nasal is not marked | `p:12067` |

