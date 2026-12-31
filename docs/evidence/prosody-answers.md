# Answers to the prosody questions, from published work

Status: 17 December 2026, complete for parts A to C (WP-QA-07, #183, ADR-036). The questions are in [`expert-questions.md`](expert-questions.md), which stays as it was written. This file gives each one an outcome:

- **answered**: a cited source says so;
- **sources disagree**: each is cited, with the maintainer's choice and the reason;
- **no published answer found**: with where was searched. The engine's default stays and is marked provisional.

Covered here: parts A, B and C and the two open letter rules. Parts D and E have other owners, named near the end.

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
| Hasrat [R57] | Hasrat Mohani, *Nukat-e-Sukhan* (Ghazanfar Academy, Karachi, 1987), ch. 2, "معائبِ سخن" (faults of verse) | A poet and critic. The handbook (§6.1) credits his *Ma'aib-e-Sukhan* (Kanpur, 1941) with the first study of the caesura. The edition read has a foreword by Abul Lais Siddiqi |
| Safdar [R58] | Safdar Mirzapuri, *Mashshata-e-Sukhan* (Siddiq Book Depot, Lucknow; foreword dated 1 February 1918) | Corrections that Mus'hafi, Atish, Nasikh and others made in their pupils' verse. The foreword, by Mirza Muhammad Hadi Aziz of Lucknow, gives rules for correcting a pupil; it is cited here as "Aziz" |
| Deo and Kiparsky [R59] | Ashwini Deo and Paul Kiparsky, "Poetries in Contact: Arabic, Persian, and Urdu" (2011) | Linguists; a paper on these metres in an academic volume. Its Urdu column rests on the handbook and an anthology, so it is not fully independent |
| Pritchett's Mir [R60] | F. W. Pritchett, *A Garden of Kashmir*: chart of Mir's metres, and an index with a metre for each ghazal | The same author as the handbook, applying it to a whole body of work |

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

**Corrected 17 December 2026 (part 2).** This section first said that no source calls any of these a fault. Hasrat does, and by the kind of word, not its origin alone: see A2. That does not change how often poets shorten them.

**What it means.** Legacy forbids the short reading for Arabic words in ا or ی and Persian words in ا (R-WGT-020). The sources disagree with that ban. **Decided by the maintainer, 17 December 2026:** the improved profile allows the short reading, at a cost that is higher for these words, because the sources describe a tendency. It is built under #110; parity keeps the ban. The sources differ on loanwords in ی: Thiesen counts their shortening as rare, the handbook as almost always possible. Learning the cost from verse can settle its size; no source gives one. **Decided by the maintainer, 20 December 2026:** built behind the switch `loanFinalShort` and off by default until its cost is learned (#33); measured in ch. 6.

## A4. Word-grafting: when is it disliked?

**Condition and frequency answered. When it is disliked: no published answer found.**

- Condition. Faruqi 6.18.1.5 (p. 100, scan 52): the word begins with ا, and the last letter of the word before it is neither ا nor a letter carrying a hamza. Ch. 10, "الف موصولہ" (p. 163, scan 83) describes the same joining. Handbook §3.1 is narrower: the first word ends in a consonant; after ی، و or ے it is "very rare".
- Frequency. Thiesen §287 (p. 191, scan 217): the rules are the same as in Persian, but in Urdu "liaison is much less common" than leaving the words apart. Handbook §3.1: "less than half the time".
- Dislike (across a caesura, onto a proper name, onto a Hindi word): not addressed. Searched: handbook ch. 2, 3, 4 and 6; Thiesen ch. VI in part (§49–50) and ch. XXIV; Faruqi 6.18 and ch. 10 (pp. 163–167); the scansion rules and the list of faults in Pybus.

**What it means.** R-CRW-030 stands: an extra reading that always costs something. Its cost stays provisional (A4).

## A7. The extra short at the end of a line

**Line end: sources disagree on one metre. Caesura: answered.**

- Faruqi 6.18.2.6 (p. 101, scan 52): a lone unvowelled letter left at the end of a line is generally ignored in taqti'; آج at a line end is his example. Ch. 10, "ساکن حرف" (p. 166, scan 85) repeats it. He names no exception there. His pages on single metres were not read (see below).
- What the extra short may be: handbook §6.1 says it is "almost always" a one-letter syllable, or hamza and a vowel. Faruqi's is a lone unvowelled letter. Neither gives a whole word such as ہیں (see C4, B07).
- Thiesen calls a long syllable with one more consonant *overlong* (§35, p. 15, scan 41) and counts it `=-` inside a line (§36, same page). An overlong syllable where the metre ends in `=` is therefore the handbook's extra short. §41 (p. 18, scan 44): the last syllable "may be short, long or overlong". §187 (p. 119, scan 145): overlong syllables are "quite common" at the end of a line in all metres. Appendix One, no. 84 (p. 236, scan 262) gives ہزج مثمن سالم itself a form with an overlong end.
- Handbook §6.1: the extra short is "permitted in all the meters except #26", which is ہزج مثمن سالم. Abbas and Asif's list has the same exception, but they took their rules from Pritchett (Evidence appendix), so it is not a second source.

| | ہزج مثمن سالم | Every other metre |
|---|---|---|
| Handbook | not allowed | allowed |
| Thiesen (Persian chapters) | allowed | allowed |

**Decided by the maintainer, 17 December 2026:** follow the handbook, as the catalogue does now. It speaks of Urdu verse; Thiesen's statement is in his Persian chapters, and his Urdu chapter does not return to it.

At a caesura, handbook §6.1 allows the extra short in its metres 2, 4, 7, 20, 21, 22, 25 and 36. Thiesen §187 agrees for metres that pause in the middle: an overlong syllable may stand before the pause, but is "quite rare" there. The catalogue's list is compared with these eight below, after B4.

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

The lexicon already has the main weights for دوست، خود، آئینہ، اور، لیے، گئی and ہوئی. It lacks the one-long reading of گئی, which the handbook calls archaic for گئے. Its second reading of کیا, `-=`, is the verb "did". That word is کِیا, *kiyā*, with a zer (Platts p. 887; Rekhta Dictionary, vazn 12), and its final ا may be short (A1), so its own row gives `-x`. The 2015 row had a zabar and is superseded (n:242, 31 December 2026).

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

## A2. Can the licences be ranked?

**Partly answered: some are called faults, some are not. No source ranks all ten.**

Two sources treat the matter, and they ask different questions. Thiesen says what poets do. Hasrat says what they should avoid.

- Thiesen §114–115 (p. 61, scan 87): grafting, long or short izafat and و, and the like "cannot be called poetic licence", because speech has the same choices. Licence is changing the word itself, as in A6. §315 (p. 205, scan 231) applies this to Urdu, and adds that Urdu poets use licence less than Persian ones because their language leaves more open.
- Faruqi 6.18.1 (p. 100, scan 52) lists where a word may be read shorter or longer: with izafat; with و or ے between two words; at a final ا، ں، و، ہ، ی or ے; in a word with more than one pronunciation; and in grafting. He calls it a freedom (آزادی) and does not rank the cases.
- Hasrat §6–8 (pp. 146–154, same scans): a ی، و or ا that comes out pressed (دب کر نکلنا) is counted a fault, but not everywhere.

| Final vowel shortened in | Hasrat | Page |
|---|---|---|
| particles: میں، سے، کو، کے، کا، تو، جو; also ہے and تھا | allowed | 147 |
| pronouns: the ی or ے of مری، تری، مجھے، اسے | general, not a fault | 149 |
| the ا of مرا | does not sound good | 154 |
| nouns and adjectives, Persian ones above all (مستی; in ا: سودا، سناٹا) | a fault | 148, 152 |
| verbs (اٹھے، دی; in ا worse than in nouns) | a fault, "certainly" | 147–148, 152 |

He reports that Nasikh told his pupils not to drop these letters freely, and quotes Tabatabai that nobody managed to obey (p. 146).

| Licence of the question | What the sources say |
|---|---|
| 1. final vowel, function word | allowed (Hasrat); common (Thiesen, handbook) |
| 2. final vowel, content word | common in native words (Thiesen §301); a fault (Hasrat) |
| 3. grafting | less common than not (A4). Doing it over a spoken ع is never allowed (Hasrat §24, p. 193) |
| 4. izafat on a consonant | no licence at all, an ordinary choice (Thiesen) |
| 5. izafat on ی | ordinary as `=-x`. With the ی doubled it is an agreed fault, though every age has examples (Hasrat §11, p. 162) |
| 6. joined و | an ordinary choice (Thiesen); Faruqi defines it without comment (ch. 10, p. 169, scan 86) |
| 7. extra short, line end | ignored in taqti' (A7) |
| 8. extra short, caesura | "quite rare" (A7) |
| 9. ں weightless | a rule: it is not counted (Faruqi 6.18.2.2, p. 100) |
| 10. اک، مرا | "the commonest poetic licence" (Thiesen §316, A6) |

Searched for a full ranking: the handbook, ch. 2, 3, 6 and 7; Thiesen, ch. XII and XXIV; Faruqi 6.18 and ch. 10; Pybus, Part I ch. 2 and the chapter on defects; Hasrat's chapter on faults.

**What it means.** The costs stay learned from verse (R-RNK-010): they say what a poet probably did, and Thiesen's evidence is of that kind. Hasrat's grades are not a reason to prefer another scansion, since the poets he quotes did shorten these words. They are something to tell the writer (A3).

## A3. Is there a "tolerated flaw"?

**Answered: yes. Criticism has a long list of faults (معائب) in verse that scans. Whether a learner understands the middle verdict: no published answer found.**

- Hasrat's chapter 2 is such a list. Its faults of metre are the pressed letters of A2, a dropped ع، ک or ح (§24, p. 193), and شکستِ ناروا (§25, pp. 194–195): where a metre falls into two halves, a word or phrase that straddles them. His examples are by Mir, Iqbal and others, so a fault does not put a line out of metre. A missing or extra foot is a separate section (§30, p. 213).
- Pybus, "Defects in poetry" (pp. 122–123, scan 66) draws the same line: seven changes are allowed by licence, and "any other change than these is held to be a 'defect'".

**Decided by the maintainer, 17 December 2026:** no fourth result level, and no change to a cost. The level says whether the line scans, and a fault is a note on a line that fits: its name, the word, and whose judgement it is. Not built (#205).

**A rule this touches.** Hasrat's first example, by Mir, has an izafat carried over the middle of the line (زلفِ / سیہ). The improved profile rejects that line: R-MTR-010 forbids a carried boundary at a caesura. A source that calls it a fault in a real line shows that the ban is too strong. **Decided by the maintainer, 17 December 2026:** allow a boundary carried by izafat there at a cost, with the note. Not built (#205).

## A5. Izafat with no zer typed

**Answered: the reader supplies it.** This is the question's choice (a).

- Handbook §7, on a syllable that does not fit its column: one thing to consider is "the possible presence" of an izafat, "even if it is not written". It also warns of the opposite, an izafat the calligrapher put in by mistake.
- Faruqi, ch. 10, "تقطیع" (p. 164, scan 84): taqti' goes by the letters heard, not the letters written.
- Thiesen §84 (p. 39, scan 65), on Persian: a ن after a long vowel that counts in the metre tells the reader that an izafat follows it.

No source gives a cost, or says where a reader should not supply one.

**What it means.** R-CRW-012 stands: an extra reading at a cost, which is provisional (A5). Built on 23 December 2026 (#97) by the words' origin instead of their part of speech (ADR-041); the result also names the word and its spelling with the mark.

## A6. Spelling variants

**The optional tashdid and the short forms are answered. For ایک and میرا spelt in full and read short, the sources disagree.**

- Short forms. Handbook §2.4 lists میرا/مرا، وہاں/واں، ایک/اک/یک and more, and says such words are "always scanned exactly as they are written". Thiesen §316 (p. 206, scan 232) calls مرا، ترا and اک "the commonest poetic licence".
- Full spelling, short reading. Thiesen §317 (pp. 206–207, scans 232–233): "we occasionally find" میرا، تیرا and ایک in the script "where the metre requires" the short form. §312 (p. 204, scan 230) has an example by Iqbal, with میری. Handbook §7 meets the same thing and calls it a misspelling by the calligrapher, ایک for اک being "the most common".
- وہاں، یہاں. Thiesen §309 (p. 202, scan 228): the contraction is written واں، یاں. §310 (p. 203, scan 229) knows وھاں، یھاں, with ھ, as a "very rarely" used spelling of it. No source reads the spelling with ہ as one syllable.
- نہیں is different. Thiesen §307 and §310 (pp. 202–203) have it as `-=` or contracted to `=`, "whether written" نئیں or نہیں. Faruqi 6.18.1 (p. 100) also lets its ی be barely heard.
- ن and ں. Handbook §2.4: a final ن after ا، و، ی or ے may become ں and the reverse, by spelling. Handbook §7 adds that a copyist may confuse them. جہان before a vowel needs no variant: grafting gives the same weights.
- Tashdid. Handbook §2.4: often not written and still to be assumed. Very often in رکھا، چکھا; sometimes in پکا، اٹھا; rarely in لکھا; more often absent in دکان، شکر. Thiesen §312: elsewhere, doubling for the metre is "very rare".

| | ایک, میرا in full, short needed |
|---|---|
| Handbook | a misspelling of اک, مرا |
| Thiesen | occasionally found; read it short |

**Decided by the maintainer, 17 December 2026:** read them short at a cost, and tell the writer to spell اک or مرا. Both sources agree on what the line scans as; they differ on whom to blame. No such reading for وہاں، یہاں. The lexicon had ایک as `=` at no cost and without a word (its variation rows), and میرا only as `=x`. Built as R-LEX-040 (#110). **Decided by the maintainer, 20 December 2026:** the inflected forms میری، میرے، تیری، تیرے too; نہیں stays `-x`, though the sources allow `=`; the note to the writer only where the best match reads the word short.

The lexicon already has both weights for رکھا، دکان and شکر. Both sources speak of a doubling that is not written; neither has a written tashdid left out. **Decided by the maintainer, 26 December 2026:** a word of the lexicon gets no extra reading without its typed tashdid (R-WGT-070).

## B1. Mir's Hindi metre

**Answered: the catalogue's pattern is the published one. Freer forms exist and are rare. Where the metre ends and prose begins: no published answer found.**

- The pattern. Handbook §6.2 recommends Russell's model: 15 longs, a break after the eighth, and every even long but the eighth replaceable by two shorts. Thiesen §323, note 52 (p. 209, scan 235) prints the same pattern as the Hindi rhythm "most commonly met with". Both are what the catalogue writes (ADR-031).
- The eighth long. Pritchett's chart of Mir's metres [R60], M1: replacing it is "rare".
- Syncopation, `-=-` for `=--`. The same chart: "very rarely". Handbook §6.2: "once in a while", with verses cited.
- The extra short. Allowed at the end of the line, never before the break (handbook §6.2).
- How free. Faruqi 6.17.3 (p. 99, scan 51) sets apart two metres, which he calls Mir's metres for ease: the number of feet is fixed, the order of the feet is not. One is scanned as متقارب, the other as متدارک. These are the catalogue's Hindi and zamzama groups. The handbook's metre #6 is the second, where any odd long may be two shorts.
- Not a fixed spec. The handbook adds that Mir used the metre in "more complex and idiosyncratic ways" than any diagram shows.

T04 and T05: Pritchett gives both ghazals (1736 and 7) this metre. Both lines now fit it in the improved profile.

The boundary with prose. The handbook gives marks and no test: great length, a last long, shorts in pairs, lines of a poem that all differ. Searched: handbook §6.2 and ch. 7; Thiesen ch. XXIV; Faruqi 6.17; Deo and Kiparsky [R59].

**Decided by the maintainer, 17 December 2026:** keep the pattern for a line alone. Allow the two rare forms, at a cost, only in a poem whose metre is already this one, by its other lines or a pin. On any line, syncopation alone raised the broken lines accepted from 4.3% to 25.5% (ADR-031). Not built (#208).

The two mismatches ADR-031 left open: two entries let the last long split. Every source has the line end in a long, so the entries were wrong, and are corrected (#207).

## B2. One pattern, two names

**Answered: ہزج مثمن اشتر first.** The handbook names the pattern so (§6.1, #20). Faruqi 6.15 (p. 96, scan 50) lists مقتضب among the metres so little used in Urdu that one need not know them. The catalogue already shows ہزج and keeps the other name as an alias.

The same question arises once more in the catalogue, unasked: `==-/=-==//==-/=-==` has two entries. The handbook calls it مضارع مثمن اخرب (#4); the entry with the caesura is named رمل مثمن مشکول مسکن. **Decided by the maintainer, 17 December 2026:** show the handbook's name, with the other as an alias. Built (#207).

## B3. Variants inside a family

**Answered: one metre, with a note.**

| Variants | Source | In the catalogue |
|---|---|---|
| the second-to-last long as two shorts | Handbook §6.1: five pairs (#1 and 9, 14 and 15, 16 and 17, 18 and 19, 33 and 34) that work as "permutations of a single meter", though in theory "quite separate". Deo and Kiparsky [R59] (p. 160): some poets interchange them, others do not | each pair is one family |
| فاعلاتن or فعلاتن in the first foot | Handbook §6.1, at #14–19: the first syllable is "properly long, but may be replaced with a short". The question sheet says the handbook does not address this; it does. Deo and Kiparsky (p. 157): only in رمل and خفیف, only at the start | one family |
| محذوف or مقصور | Faruqi 6.16.15 (p. 98, scan 51): the change called قصر has no practical use. It is the extra short of A7 | one entry with `final_short` |

Behind the first row is a general licence. Faruqi 6.16.3.3 (p. 97, scan 50): wherever three moving letters meet, the middle one may be made still. That is why #1 and #9 mix.

**Which families this covers (25 December 2026, #261).** The families come from the 2015 engine, so each was tested by calculation: its metres must follow from one another by the rows above. Two shorts and the first letter of the syllable after them are three moving letters, so by 6.16.3.3 the two may become one long wherever a syllable follows them; or in رمل and خفیف the first syllable changes its length. Of the 14 families with more than one metre, 12 do. The rubai's mix by its own rule (A8). For `rajaz-musamman-matvi` (مفتعلن and مفاعلن in three orders) no source was found; the site shows its metres as close forms and does not say that a poem may mix them. The engine still takes it as one family (ADR-034). The test is `mayMix` in `apps/web/src/metres/catalogue.ts`.

So the note for such a line names the variant, never a fault. R-POEM-010 already works by family.

## B4. Common and rare metres

**Answered for two classes: the handbook's metres are common, and the rest are rare. Nothing published was found to draw a middle class.**

- Handbook §6.1: the 37 are "the meters commonly used in Urdu", and those left out are "very rare indeed". One of the 37, #6, it marks "Very rare" itself. §7: they cover "something like 95%".
- Faruqi 6.15 (p. 96, scan 50): طویل، مدید، وافر، مقتضب، جدید، قریب and مشاکل are very little used in Urdu.
- Deo and Kiparsky [R59], table 4 (p. 155): طویل، بسیط، مدید and وافر are not used in Urdu. For the rest they mark use only, because they found no count for Urdu.
- Thiesen §322 (p. 209, scan 235): سریع is "very rare in Urdu"; the sound eight-foot کامل (§262) is "quite common".

| Asked about | Used in Urdu? |
|---|---|
| کامل | yes, as مثمن سالم (handbook #37, Thiesen) |
| طویل، وافر، مدید | no, or very little (Faruqi; Deo and Kiparsky) |
| بسیط | not used (Deo and Kiparsky); Faruqi lists it (p. 95) without a remark |

**One poet counted.** Pritchett's index [R60] gives a metre for 1,915 of Mir's 1,916 ghazals and marks the last as a rubai's (counted by script on 17 December 2026). They use 23 metres. Twenty-two are in the handbook's list and the other is Mir's own.

| Metre | Ghazals | Share |
|---|--:|--:|
| مضارع مثمن اخرب مکفوف محذوف | 396 | 20.7% |
| خفیف مسدس مخبون محذوف (with مقطوع) | 261 | 13.6% |
| مضارع مثمن اخرب | 248 | 13.0% |
| Mir's Hindi metre | 189 | 9.9% |
| رمل مثمن محذوف | 163 | 8.5% |
| رمل مثمن مخبون محذوف (with مقطوع) | 127 | 6.6% |
| the next eight | 481 | 25.1% |
| the last nine together | 50 | 2.6% |

**The handbook's 37 against the catalogue** 34 are there, all marked common now: 33 by the same pattern (compared by script), and #6, whose flexible form is the catalogue's zamzama metre of eight feet: 16 longs, each odd one replaceable by two shorts. Missing: #12 in eight feet (its four-foot form is there), #13 and #31.

**Decided by the maintainer, 17 December 2026:** common for the handbook's metres but #6, the forms it allows in them, rubai and Mir's metre; rare for every other metre. Of the 129 regular metres that leaves 41 common and 88 rare, where 13 are rare now, and the zamzama metres become rare too; *occasional* left unused. One poet's count cannot fill a middle class for Urdu: کامل is 0.2% of Mir and "quite common" for Thiesen. T. Grahame Bailey's count over some 400 poems (1939, named by Deo and Kiparsky) could not be opened.

A trial on the development lines of Ghalib, not committed and with the zamzama metres left common: the right family is the first match for 1,935 of 2,160 lines (89.6%), against 1,827 (84.6%) with legacy's usage flag. Built, with the zamzama metres rare and the costs relearned, it is 1,933 (89.5%) (#207).

## Which metres have a caesura

**Answered, with one correction to the catalogue.** The handbook's eight (§6.1) are 2, 4, 7, 20, 21, 22, 25 and 36.

- Seven carried the caesura and the extra short in the catalogue. #2, متقارب مثمن اثرم (in the catalogue متقارب مربع اثلم سالم مضاعف, the same weights), had neither and now has both (#207).
- The catalogue marks two more, ہزج مربع محذوف مضاعف and رجز مثمن مخبون مطوی. The handbook does not list these metres. They have the shape it describes, foot A, foot B, break, foot A, foot B, so they keep it.
- #35 "does not have caesura", and the catalogue gives it none.
- Faruqi (6.12, p. 95, scan 49; ch. 10, p. 167, scan 85) describes the same shape under the name شکستہ بحر, with a pause in the middle that is compulsory.

## The size in a metre's name

**Answered for the words, on 25 December 2026 (#262).** Not one of the numbered questions: three metres of the 2015 catalogue had a name and feet that did not agree.

- مثمن is eight feet to the verse, four to a misra; مسدس is six, three to a misra (Pybus §12, p. 9, scan 9; handbook §6.1, for the misra).
- مضاعف doubles. The handbook (§6.2) gives the Hindi metre "eight feet" and the name متقارب مثمن مضاعف.
- طویل مثمن سالم is فعولن مفاعیلن فعولن مفاعیلن: Thiesen, Appendix One, no. 76 (p. 235, scan 261), and Pybus (p. 55, scan 32), in the third circle.

| Legacy's entry | Feet | Wrong | Now |
|---|--:|---|---|
| طویل مثمن سالم | 3 | the feet: the first فعولن is missing | four feet |
| بحرِ ہندی/ متقارب مثمن محذوف | 3 | the name | متقارب مسدس محذوف |
| بحرِ ہندی/ متقارب مسدس محذوف | 6 | the name | متقارب مسدس محذوف مضاعف |

For the two Hindi metres the feet stand because legacy has them twice: in the pattern and in the length it checks (R-MTR-020). No published name was found for a Hindi line of exactly three or six feet. Searched: handbook §6.2; Thiesen §323 and Appendix One; Pybus; an article on Hafeez Hoshiarpuri's metres in *Khayaban* (University of Peshawar, 2007). So only the size word is corrected from the sources, and محذوف is legacy's; whether it is right for the metres that end in a full فعلن is #265.

## C1. Order of checks

**Answered: the question's list is the handbook's, but it is not given as an order.**

Handbook §7 has two lists and says only to "consider" what is in them.

1. The line is too long or too short: اور as one syllable or two, grafting, then the choices its metre allows (two shorts for a long, a short first syllable, the extra short at a caesura).
2. One syllable has the wrong weight: grafting, tashdid, izafat, irregular words, a misspelling, ن or ں, و/ی/ے as vowel or consonant.

Only the last step has a fixed place: "if none of these possibilities" explains the line, suspect the text and compare another edition. No other source read here gives an order.

**What it means.** The explanations (#35) try what applies to the kind of break: list 1 for a syllable too many or missing, list 2 for a wrong weight, and a fault in the text last. Within a list the order is ours.

## C2. Typo or mistake?

**Answered for classical verse. For a learner's own line, no published answer found.**

- Handbook §7: a mistake in transmission is "much more likely" than a line "flagrantly out of meter". It excepts the oldest poets, who may have archaic usages, and the newest, who may be experimenting.
- Hasrat §30 (p. 213): in some metres even practised poets lose or add a foot unawares. So a poet's own mistake is possible, above all a whole foot.

Searched for learners: the handbook, ch. 7; Aziz's rules for correcting a pupil (C3), which take the line as the pupil wrote it.

**What it means.** R-ISL-040 gives close words beside the metre fault and calls neither the likelier (maintainer, 23 December 2026). Whether the typo comes first for a classical poem, and the metre first for one's own verse, is decided with the islah view (#50); no source was found for the second half.

## C3. Which fixes may be suggested?

**Answered in part, from a teacher's rules and from critics.** The marks are this file's reading of the sources, for the maintainer to decide.

Aziz's rules for correcting a pupil (Safdar, pp. 13–14, same scans): change only the words, not the thought (2); if a whole line needs rewriting, tell the pupil to try again (3); explain the reason for every change (4); do not compose verse for the pupil, who then relies on the teacher (6).

| Fix | Proposed | Source |
|---|---|---|
| another word of the right weight, same meaning | suggest | Aziz 2. Most corrections on the pages read are of this kind: زخم to داغ (Safdar, p. 23), جانو to سمجھو (p. 34) |
| new order of the words | suggest with care | Tabatabai and Hasrat mend lines this way (Hasrat, pp. 148, 154). Moving a word from its natural place without need is itself a fault, تعقید (pp. 133–134, quoting Shauq Nimvi) |
| another function word | suggest with care | No source names it. کا/کی/کے and ہے/تھا also change the grammar or the sense |
| drop a short word | suggest with care | Leaving out a needed کو، ہے، تو، کا، وہ or پر is a fault, at times bearable (Hasrat §5, p. 139) |
| add a short word | suggest with care | A word that adds nothing is a fault, حشو (Hasrat §28, p. 209) |
| spelling variant, ایک to اک | suggest | A6 |
| add an izafat mark | suggest | A5; handbook §7 |
| remove an izafat mark | suggest with care | handbook §7 names only a copyist's mistake |
| rewrite the line | never | Aziz 3 and 6 |

**What it means.** For #37: a suggestion changes words, gives its reason (Aziz 4), and is never a new line.

## C4. The broken test lines

**The metres of 18 of the 25 clean and tricky lines are published. Whether the altered lines are broken: no published answer found, and none can be, because the project made them up.**

The metres. Sixteen of the 25 clean and tricky lines are by Ghalib and were matched to their poem in the development corpus, whose metre Pritchett publishes (ADR-033). All 16 labels agree with hers in family. Five (C03, C05, C07, C10, T08) name the other form of a pair that may be mixed in one poem. Mir's two are published as well (B1). The other seven were not checked: five lines of Ghalib were not found in the development corpus as typed, and two are Iqbal's. C11 fits سالم with اور as `=-` and محذوف with اور as `=`, so the line alone does not support its label.

The altered lines, by the rules as the improved profile has them (engine run, 17 December 2026; not a source, C-08):

| Lines | Result |
|---|---|
| B04, B05, B06 | not broken: they fit the metre they came from. B04 reads ایک as اک (A6); B06 grafts جہان onto اور |
| B13 | a sound line typed without its zer (A5); it fits none as typed |
| B07 | fits its metre only if the whole word ہیں is the extra short, which A7's sources do not describe |
| B02, B03, B09, B10, B14, B15 | fit only some other metre |
| B01, B08, B11, B12 | fit none |

So B04, B05, B06 and B13 should not count as errors a tool failed to catch. In the improved profile any flexible syllable can be the extra short (R-MTR-002); one that is not what the handbook describes costs more since 20 December 2026 (#110), so B07 still fits, at a higher cost.

## C5. Rating explanations and suggestions

**Replaced.** ADR-036 has the maintainer, or a contributor they name, check a fixed sample of 50 against the rule and its source.

## Parts D and E

Not part of this work. Part D (qafiya) is after v1 and belongs to WP-ENG-17 (#197), which asks for an outcome for each of its questions. Part E is the wording on the screen and belongs to #190.

## R-NRM-013. When does ه stand for ھ?

**Answered: the letter alone cannot tell.**

- Modern spelling keeps them apart. Thiesen §274 (pp. 183–184, scans 209–210): ھ marks aspiration and ہ a separate consonant, as in پھل "fruit" and پہل "side".
- Older spelling does not. Handbook §1.2: "Older texts often use a simple h" (ہ) for both. Platts §1, rem. b (p. 8, scan 32): the distinction "is not generally regarded in India".

So no rule on letters can choose; the word has to. ه stays ہ with a diagnostic. **Decided by the maintainer, 20 December 2026:** in the improved profile a typed ه is tried as ھ too, always, not only where the ہ spelling is no word, since بهی, پهر and گهر spell words both ways; at a cost where both are words. Built (#110); measured in `typed-heh.md`.

Handbook §1.2 names 11 consonants that commonly take ھ (ب پ ت ٹ ج چ د ڈ ڑ ک گ), and ن and ل in a few words. The engine's list for the diagnostic also has ر and م. Thiesen's note 13 (p. 187, scan 213) supports م: initial nh and mh "are really aspirated nasals". No source was found for رھ, so ر stays on the list as a provisional default.

## R-NRM-015. How does ۃ scan?

**Answered: as ت.** Platts §1 (p. 8, scan 32): with two points over it the letter "is then sounded like ت t, into which letter it is sometimes changed". Handbook §4.4 agrees for words in ۃً, which end in the syllable *tan*.

## R-NRM-041. May typed marks give a word a new weight?

**Answered: not a word the lexicon knows.** The question came from بَنَجر (#203), typed with a zabar the lexicon does not have.

- A word is weighed as it is said, not as one line needs it. Handbook §1.4: the division into syllables "must follow normal standard (prose) pronunciation as closely as possible", and a doubtful word is looked up, in Platts for one. Thiesen §11: poetic licence does not allow a poet "to change the words at will whenever the rhythm requires it". §115: the changes poets do make are older forms, dialect forms or their own, and studying them "belongs to lexicography rather than prosody"; §315 says the same holds for Urdu, where poets use them less.
- بنجر has one form in Platts, *banjar*, which is `==`.
- No source was found that speaks of typed marks as such. The answer is drawn from what they say of pronunciation.
- In the development verse 421 marked word forms were counted; 22 agree with no row. In 15 only the vowel differs and the weight is the same (اُسے, نُمو); in 7 the mark is on the wrong letter (تصّور, عرَبدہ). None supports a new weight.

**Decided by the maintainer, 27 December 2026:** typed marks give a known word no new weight, and FR-TAQ-05 stays as it is. A word the lexicon lacks has no known pronunciation, so there the marks choose among the guesses and the splits (R-LEX-010).

## Verse seen while reading

The evaluation protocol keeps pages that scan held-out Ghalib poems unread until the systems are frozen. Some pages cited here quote Ghalib with a scansion. At least one line, in Thiesen §298, is held out. No answer above rests on a line of Ghalib. Faruqi's pages on single metres, which are full of examples, were left unread after p. 101 for this reason. Hasrat's chapter quotes many lines of Ghalib as examples of faults, and says which letter is pressed in some. The three couplets read at full size (pp. 147 and 149) were compared with the held-out hashes: none matched, though most match no line of the corpus as typed. The exposure is recorded in §8 of [`eval-protocol.md`](eval-protocol.md).
