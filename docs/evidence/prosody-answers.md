# Answers to the prosody questions, from published work

Status: 17 December 2026, part 1 of 3 (WP-QA-07, #183, ADR-036). The questions are in [`expert-questions.md`](expert-questions.md), which stays as it was written. This file gives each one an outcome:

- **answered**: a cited source says so;
- **sources disagree**: each is cited, with the maintainer's choice and the reason;
- **no published answer found**: with where was searched. The engine's default stays and is marked provisional.

Covered here: A1, A4, A7, A8, A9, A10 and the two open letter rules. Still to come under #183: A2, A3, A5, A6 and part C (part 2), and part B (part 3).

## How the sources were read

An agent found the passages and compared each one cited below with the page itself: the page image for the printed books, the web page for the handbook. Text made by character recognition was used only to find passages. Anyone can repeat the check from the links. The maintainer sets the rule statuses (`docs/prosody/rules.md`).

**Notation:** `=` long, `-` short, `x` either. "p." is the printed page, "scan" the page of the PDF.

## Sources

| Short name | Work | Why it counts |
|---|---|---|
| Handbook [R1] | F. W. Pritchett and Khaliq Ahmad Khaliq, *Urdu Meter: A Practical Handbook* | Published as a book in 1987, and the handbook the 2015 engine cites; Pritchett's metres are already the Ghalib labels (ADR-033) |
| Faruqi [R54] | S. R. Faruqi, ch. 6 and ch. 10 of *Dars-e-Balaghat* (Taraqqi Urdu Bureau, New Delhi, 1981) | A textbook published by the Government of India's bureau for the promotion of Urdu; the contents page names him as author of both chapters. The handbook sends readers to his book on prosody (§2.2, §6.1) |
| Thiesen [R53] | Finn Thiesen, *A Manual of Classical Persian Prosody, with chapters on Urdu, Karakhanidic and Ottoman prosody* (Harrassowitz, 1982) | An academic press, with a grant from the Danish Research Council for the Humanities; reviewed by L. P. Elwell-Sutton in the *Journal of the Royal Asiatic Society* (1984; the review was not read). Ch. XXIV is on Urdu |
| Platts [R55] | J. T. Platts, *A Grammar of the Hindustani or Urdu Language* (1892 printing) | The author of *A Dictionary of Urdu, Classical Hindi, and English* (1884), to which the handbook sends its readers (§1.4); used for letters only |
| Pybus [R56] | G. D. Pybus, *A Textbook of Urdu Prosody and Rhetoric* (Lahore, 1924) | An army officer's textbook, listed in Thiesen's bibliography. Used only to support another source |

The scan of Thiesen was read without the corrigenda slip that the review's heading mentions.

## A1. Does the word's origin matter?

**Answered: yes, as a difference in how often, not as a ban.**

- Thiesen §298 (p. 197, scan 223): "In Urdu all final long vowels and diphthongs whether nasalized or not may be shortened as the metre requires."
- Thiesen §301 (p. 198, scan 224): in native words, and in Persian loanwords in final ہ (§299), long and shortened finals are "equally common"; in other Persian and Arabic loanwords, those in original long ا included, the shortening "is rare". His example shortens دعویٰ.
- Handbook §2.2: final ی، ے and ہ are "almost always" flexible, و and ا "often"; Indic words, verb forms above all, more than Persian and Arabic ones. Some words are always long, such as Persian رہا "released".
- Faruqi 6.18.1.3 (p. 100, scan 52): a word may be read shorter or longer when it ends in ا، ں، و، ہ، ی or ے. He makes no exception for origin.
- Pybus §14(g) (p. 11, scan 10): the final vowel letters "of Hindi words are usually dropped".

| Words of the question | Short final vowel |
|---|---|
| میرے، تیرے؛ کا، کی، کے، کو، سے؛ تھا، تھی، تھے؛ جانا، دیکھا | fine |
| دنیا، تمنا، خدا، صبا، دریا | allowed but rare |

No source calls any of them a fault.

**What it means.** Legacy forbids the short reading for Arabic words in ا or ی and Persian words in ا (R-WGT-020). The sources disagree with that ban. **Decided by the maintainer, 17 December 2026:** the improved profile allows the short reading, at a cost that is higher for these words, because the sources describe a tendency. It is built under #110; parity keeps the ban. The sources differ on loanwords in ی: Thiesen counts their shortening as rare, the handbook as almost always possible. Learning the cost from verse can settle its size; no source gives one.

## A4. Word-grafting: when is it disliked?

**Condition and frequency answered. When it is disliked: no published answer found.**

- Condition. Faruqi 6.18.1.5 (p. 100, scan 52): the word begins with ا, and the last letter of the word before it is neither ا nor a letter carrying a hamza. Ch. 10, "الف موصولہ" (p. 163, scan 83) describes the same joining. Handbook §3.1 is narrower: the first word ends in a consonant; after ی، و or ے it is "very rare".
- Frequency. Thiesen §287 (p. 191, scan 217): the rules are the same as in Persian, but in Urdu "liaison is much less common" than leaving the words apart. Handbook §3.1: "less than half the time".
- Dislike (across a caesura, onto a proper name, onto a Hindi word): not addressed. Searched: handbook ch. 2, 3, 4 and 6; Thiesen ch. VI in part (§49–50) and ch. XXIV; Faruqi 6.18 and ch. 10 (pp. 163–167); the scansion rules and the list of faults in Pybus.

**What it means.** R-CRW-030 stands: an extra reading that always costs something. Its cost stays provisional (A4).

## A7. The extra short at the end of a line

**Line end: sources disagree on one metre. Caesura: answered.**

- Faruqi 6.18.2.6 (p. 101, scan 52): a lone unvowelled letter left at the end of a line is generally ignored in taqti'; آج at a line end is his example. Ch. 10, "ساکن حرف" (p. 166, scan 85) repeats it. He names no exception there. His pages on single metres were not read (see below).
- Thiesen calls a long syllable with one more consonant *overlong* (§35, p. 15, scan 41) and counts it `=-` inside a line (§36, same page). An overlong syllable where the metre ends in `=` is therefore the handbook's extra short. §41 (p. 18, scan 44): the last syllable "may be short, long or overlong". §187 (p. 119, scan 145): overlong syllables are "quite common" at the end of a line in all metres. Appendix One, no. 84 (p. 236, scan 262) gives ہزج مثمن سالم itself a form with an overlong end.
- Handbook §6.1: the extra short is "permitted in all the meters except #26", which is ہزج مثمن سالم. Abbas and Asif's list has the same exception, but they took their rules from Pritchett (Evidence appendix), so it is not a second source.

| | ہزج مثمن سالم | Every other metre |
|---|---|---|
| Handbook | not allowed | allowed |
| Thiesen (Persian chapters) | allowed | allowed |

**Decided by the maintainer, 17 December 2026:** follow the handbook, as the catalogue does now. It speaks of Urdu verse; Thiesen's statement is in his Persian chapters, and his Urdu chapter does not return to it.

At a caesura, handbook §6.1 allows the extra short in its metres 2, 4, 7, 20, 21, 22, 25 and 36. Thiesen §187 agrees for metres that pause in the middle: an overlong syllable may stand before the pause, but is "quite rare" there. Matching the catalogue's list against these eight is part 3 (#183).

## A8. Rubai: 24 forms or 12?

**Answered: 12, and OQ-04 closes.**

- Faruqi 6.21 (p. 101, scan 52): 24 patterns are laid down, but 12 of them come only from adding a last unvowelled letter, so there are really 12.
- Handbook §6.3 says the same.
- Thiesen §256 (p. 167, scan 193) gives the metre as one formula. Expanded, it gives exactly the catalogue's 12 rubai patterns (compared by script on 17 December 2026). §42 (p. 18, scan 44): telling long from overlong line ends "serves no practical purpose".

## A9. Weights of awkward words

| Word | Weight | Source | Outcome |
|---|---|---|---|
| دوست، راست، گوشت | `=-`, never `==` | Handbook §4.2. Thiesen §39 (p. 17, scan 43): the last consonant "is not reckoned". Faruqi 6.18.2.5 (p. 101, scan 52): of three unvowelled letters in a row the last can be ignored | answered |
| ہوئی، ہوئے، ہوا "became" | `-x` | Handbook §4.3. Thiesen §305 (p. 200, scan 226) adds one long, `=`, for ہوئی | answered |
| گئی، گئے | `-x`; also `=` | Thiesen §305: `-=`, or `=`. His examples are by Vali and Mazhar; the handbook's glossary calls `=` for گئے archaic. The short final is A1's rule | answered |
| لیے | `-x` | Thiesen §284 (p. 189, scan 215) scans it `-=` in a verse by Aish. The short final is A1's rule | answered |
| جائے | `=x` | Handbook §2.2, on جائے گا. Thiesen §306 (p. 201, scan 227): at a line end its two vowels may join | answered |
| کیے / کئے | `-x`, as لیے | No source names it | no published answer found |
| آئیے، جائیے، چاہیے | `=-x`, as کیجیے | Thiesen §313 (p. 204, scan 230) gives `=-=` for کیجیے, which has the same ending. No source names these words | no published answer found |
| خود، خویش، خواب | `=`, `=-`, `=-` | Handbook §4.2. Faruqi 6.18.2.3 (p. 100): the و that is not heard is not counted. Platts §1 (p. 8, scan 32) | answered |
| شروع، متاع | extra short counted | Handbook §4.1. No source read here disagrees | answered |
| آئینہ / آئنہ | `=xx`; the second syllable is normally short | Handbook §2.2. Faruqi 6.18.1.4 (p. 100) allows both. Thiesen §318 (p. 207, scan 233): "normally short" | answered |
| ہوا "air" | `-=`, short final rare | A1: a loanword in original long ا | answered |
| اور | `=-` or `=` | Handbook §2.1. Faruqi 6.18.1.4. Thiesen §285 (p. 189, scan 215): the second "is more common" | answered |
| کیا "what", کیوں | `=` | Handbook §4.3. Faruqi 6.18.2.4 (p. 101): their ی is not counted | answered |

Searched for the unanswered words: the handbook's chapters 1–4 and glossary, Thiesen ch. XXIV, Faruqi 6.18. Both defaults are provisional (A9).

The lexicon already has the main weights for دوست، خود، آئینہ، اور، لیے، گئی and ہوئی. It lacks the one-long reading of گئی, which the handbook calls archaic for گئے. Its second reading of کیا, `-=`, is the verb "did".

## A10. Flexible monosyllables

**The flexible list is answered. Sources disagree on کہ.**

- The handbook's list of flexible words (§2.1) stands. Thiesen §298 and Faruqi 6.18.1.3 let any word in a final long vowel be short, so neither removes a word from it.
- تا، گو، یا long: handbook §2.1 only. Its glossary adds rare or archaic short readings of گو and یا.
- واں، یاں: long now; short "once in a while" in older poetry (handbook §2.1). The question sheet left out the second half.
- بہ short (handbook). نہ short: Thiesen §293 (p. 194, scan 220) says always; the handbook says always "in modern usage", with Mir an exception.
- To add: چھ and پہ. Thiesen §293 has both always short, with the long forms written چھے and پر. The handbook's glossary has پہ flexible.

| | کہ short | کہ long |
|---|---|---|
| Handbook §2.1, glossary | always, in modern usage | Mir "from time to time"; "archaic variant" |
| Thiesen §295 (p. 195, scan 221) | generally | allowed, as in Persian |

**Decided by the maintainer, 17 December 2026:** short as the plain reading, and long as an extra reading at a cost, the same for نہ. That fits both sources: they differ on whether the long reading is alive, not on which is usual. Today the lexicon has only the short reading. Building it is part of #110's lists.

## R-NRM-013. When does ه stand for ھ?

**Answered: the letter alone cannot tell.**

- Modern spelling keeps them apart. Thiesen §274 (pp. 183–184, scans 209–210): ھ marks aspiration and ہ a separate consonant, as in پھل "fruit" and پہل "side".
- Older spelling does not. Handbook §1.2: "Older texts often use a simple h" (ہ) for both. Platts §1, rem. b (p. 8, scan 32): the distinction "is not generally regarded in India".

So no rule on letters can choose; the word has to. ه stays ہ with a diagnostic. Trying the ھ spelling when the ہ spelling is not a word is not built (#110).

Handbook §1.2 names 11 consonants that commonly take ھ (ب پ ت ٹ ج چ د ڈ ڑ ک گ), and ن and ل in a few words. The engine's list for the diagnostic also has ر and م. Thiesen's note 13 (p. 187, scan 213) supports م: initial nh and mh "are really aspirated nasals". No source was found for رھ, so ر stays on the list as a provisional default.

## R-NRM-015. How does ۃ scan?

**Answered: as ت.** Platts §1 (p. 8, scan 32): with two points over it the letter "is then sounded like ت t, into which letter it is sometimes changed". Handbook §4.4 agrees for words in ۃً, which end in the syllable *tan*.

## Verse seen while reading

The evaluation protocol keeps pages that scan held-out Ghalib poems unread until the systems are frozen. Some pages cited here quote Ghalib with a scansion. At least one line, in Thiesen §298, is held out. No answer above rests on a line of Ghalib. Faruqi's pages on single metres, which are full of examples, were left unread after p. 101 for this reason. The exposure is recorded in §8 of [`eval-protocol.md`](eval-protocol.md).
