Yes. I can approach this as an **experienced Urdu Arooz (علمِ عروض) practitioner**, with an emphasis on classical Urdu ghazal, تقطیع, بحور, زحافات, قافیہ and ردیف.

I have read your entire attached document, *Research Phase 9: Questions for an Ustad (R6)*.

There are 45 numbered questions/subquestions across the document. I can answer a substantial portion, but I will distinguish established rules from areas where there are differences of opinion among Urdu prosodians.

One important principle: **I will not invent an answer merely to complete a table.** In Arooz, a confidently stated incorrect rule can be more damaging than an acknowledged uncertainty.

# **Preliminary expert review — علمِ عروض**

## **How I will classify answers**

High confidence

Established rule or well-supported practice.

Qualified

Generally accepted, but exceptions or اختلاف exist.

Uncertain

Requires specialist verification, textual evidence or corpus analysis.

**Important distinction**

I will distinguish between:

- Classical اصولِ عروض — established prosodic principles.
- اردو شاعری کا رواج — what Urdu poets actually practise.
- ذوقِ استاد — aesthetic judgments about what sounds acceptable or unpleasant.
- Computational approximation — rules an automated engine can reasonably implement.

# **Part 1 — Licences and basic principles**

## **A1. Does the word's origin matter?**

High confidence in the general principle

Yes. The origin of a word can influence how readily its final vowel is shortened.

Frances Pritchett's treatment of Urdu flexibility supports this distinction: Indic verb forms and grammatical particles are generally more flexible, whereas Arabic and Persian content words are less flexible. Final ی، ے، ہ are generally more flexible than final ا and و.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://www.franpritchett.com\&sz=32)

franpritchett.com+1



My preliminary assessment:

| Word               | Short final vowel | Assessment                            |
| ------------------ | ----------------- | ------------------------------------- |
| میرے، تیرے         | Fine              | Common flexibility                    |
| کا، کی، کے، کو، سے | Fine              | Very common                           |
| تھا، تھی، تھے      | Fine              | Common                                |
| جانا، دیکھا        | Fine / tolerated  | Depends on pronunciation and position |
| دنیا               | Tolerated         | Context-dependent                     |
| تمنا               | Tolerated / weak  | Arabic-origin content word            |
| خدا                | Tolerated / weak  | Persian-origin word                   |
| صبا                | Tolerated / weak  | Arabic-origin word                    |
| دریا               | Tolerated         | Final ی is relatively flexible        |

**My recommendation:** The engine should assign different default costs according to grammatical function, word structure and origin, rather than simply classifying all final vowels identically.

However, origin should not be the only deciding factor. Actual Urdu pronunciation and established poetic usage take precedence.

## **A2. Rank the licences**

Proposed ranking — needs refinement

I would initially use the following order, from most acceptable to least acceptable:

| Rank | Licence                                       | Initial judgment                            |
| ---- | --------------------------------------------- | ------------------------------------------- |
| 1    | Shortening a function word                    | Very acceptable                             |
| 2    | Extra short at line ending                    | Generally acceptable                        |
| 3    | Izafat on consonant-final word                | Acceptable                                  |
| 4    | Atf و                                         | Acceptable                                  |
| 5    | Shortening a content word                     | Context-dependent                           |
| 6    | Izafat on vowel-final word                    | Acceptable but pronunciation-sensitive      |
| 7    | Word-grafting                                 | Acceptable with restrictions                |
| 8    | Extra short at caesura                        | Metre-dependent                             |
| 9    | نون غنہ as weightless                         | Normal scansion convention                  |
| 10   | Changing spelling or reading a different form | Should be explicit and carefully controlled |

A qualification: نون غنہ should not really be treated as an ordinary poetic licence. It is part of the underlying orthographic and phonological rules of Urdu scansion.

Likewise, reading ایک as اک is not the same operation as shortening an ordinary flexible syllable.

## **A3. Is there a tolerated-flaw category?**

High confidence — recommended

Absolutely. I support three verdicts:

1. **درست الوزن:** The line fits the metre naturally.
2. **قابلِ قبول مگر کمزور:** The line fits, but relies on a less desirable licence.
3. **خلافِ وزن:** The line does not fit.

I would add a fourth category:

4\. **غیر یقینی:** Multiple plausible pronunciations or interpretations prevent a reliable verdict.

Why?

A line can technically fit a metre while sounding forced. A professional Arooz teacher does not necessarily consider every technically possible reading equally elegant.

The engine should distinguish between:

- وزن کا درست ہونا
- تلفظ کا فطری ہونا
- شعری حسن کا برقرار رہنا

These are three different things.

## **A4. Word-grafting**

Qualified

وصل یا الفِ وصل میں دو الفاظ کو صوتی طور پر ملا کر پڑھنا اردو شاعری میں تسلیم شدہ عمل ہے۔

Example:

دل اب → دِلَب

I would discourage or penalize it in these situations:

- Where it creates an unnatural pronunciation.
- Across a strong syntactic or rhythmic pause.
- Where a proper name becomes difficult to recognize.
- Where the resulting sound is ambiguous.
- Where it requires the reader to distort the natural pronunciation.

However, I would not categorically prohibit grafting onto Hindi-origin words or proper names. That requires examples and traditional usage.

## **A5. Izafat without a typed zer**

My recommendation: option (a), with safeguards

If a user writes:

دل ناداں تجھے ہوا کیا ہے

The engine should consider:

دلِ ناداں تجھے ہوا کیا ہے

But it must not automatically insert izafat everywhere.

My preferred implementation:

1. Identify plausible noun–modifier constructions.
2. Generate a candidate with izafat.
3. Test the resulting metre.
4. Assign a small cost because the user did not explicitly type the zer.
5. Show the proposed pronunciation to the user.

If multiple grammatical interpretations exist, show alternatives.

Importantly, a metrical fit alone does not prove that izafat was intended.

## **A6. Spelling variants**

Qualified

My proposed treatment:

| Variant                   | Recommendation                                           |
| ------------------------- | -------------------------------------------------------- |
| ایک → اک                  | Allow with cost; do not silently change spelling         |
| جہان → جہاں               | Do not treat as universally interchangeable              |
| میرا → مرا                | Recognize as an established poetic form                  |
| تیرا → ترا                | Recognize as an established poetic form                  |
| وہاں → واں                | Recognize as an established poetic form                  |
| یہاں → یاں                | Recognize as an established poetic form                  |
| رکھا with/without tashdid | Consider both readings where pronunciation supports them |
| دکان / دکّان              | Distinguish pronunciation and syllabic weight            |

The distinction between spelling and pronunciation is essential.

Arooz is not simply a spelling-counting exercise.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://urdubahr.com\&sz=32)

Interactive Urdu Meter Handbook+1



## **A7. Extra short at the end of a line**

High confidence in the general rule

The extra unscanned short at the end of a line is a recognized feature of Urdu scansion.

However, it is not universally permissible.

In particular, the Pritchett-based formulation excludes it in بحرِ ہزج سالم.

At a caesura, the same principle should be implemented only in metres whose structure permits the internal extra short.

**Recommendation:** Do not implement this as an unconditional global rule. Make it a property of the metre.

[image](https://www.google.com/s2/favicons?domain=https://github.com\&sz=32)

ukamathAppliedML/bahr · GitHub+1

## **A8. Rubai**

High confidence in Pritchett's formulation

I agree with the mathematical explanation presented in your question.

Pritchett's model generates 24 conventional forms, of which 12 are distinguished only by the presence of an additional final short that need not be scanned.

Thus, the 12 genuine patterns are the meaningful underlying patterns in that formulation.

One qualification: the 24-form traditional classification and the simplified 12-pattern representation are two different ways of describing the same metrical possibilities.

[image](https://www.google.com/s2/favicons?domain=https://pdfcoffee.com\&sz=32)

pdfcoffee.com+1

## **A9. Weights of awkward words**

Partially confident

I would not populate this entire table with definitive weights without examining the exact pronunciation and metrical environment.

Some important principles:

| Word                     | My preliminary assessment                                                          |
| ------------------------ | ---------------------------------------------------------------------------------- |
| دوست، راست، گوشت         | Your proposed `= -` deserves examination; the final consonant cluster matters      |
| ہوئی، گئی                | Pronunciation-dependent; examine as two vowel sequences                            |
| آئیے، جائیے، چاہیے       | Require careful syllabification                                                    |
| جائے، ہوئے، کیے          | Require pronunciation-specific treatment                                           |
| لیے / لئے                | Spelling and pronunciation both matter                                             |
| خواب، خود، خویش          | Silent و requires special treatment                                                |
| شروع، متاع               | ع and pronunciation need to be considered                                          |
| آئینہ / آئنہ             | Different pronunciations can produce different weights                             |
| ہوا (air) / ہوا (became) | Same basic written form, but pronunciation and grammatical context must be checked |

I would rather leave these as individual lexical entries in a verified pronunciation dictionary than impose one universal rule.

## **A10. Flexible monosyllables**

Generally agree

The list is broadly consistent with Pritchett's approach.

A few qualifications:

- اور deserves special treatment because it can scan as one or two syllables.
- کیا should not automatically be treated as an ordinary flexible monosyllable.
- The historical usage of بہ، کہ، نہ needs to be distinguished from modern usage.
- Flexibility is determined in the context of the particular line.

A flexible syllable is not simultaneously long and short in a single established scansion. Once the metre is resolved, its weight is determined.

[image](https://www.google.com/s2/favicons?domain=https://www.franpritchett.com\&sz=32)

franpritchett.com+1

# **Part 2 — Metres (بحور)**

## **B1. Mir's Hindi metre**

Partially confident

Pritchett's model is a useful computational specification of بحرِ ہندی.

The important characteristics are:

- Eight feet.
- Long syllables may be replaced by two short syllables under specified conditions.
- The eighth foot has a restriction.
- Caesura may occur.
- Syncopation is possible.

However, I would not accept every line that can be forced into this pattern as a legitimate Hindi metre.

The engine needs to distinguish a genuine metrical tradition from arbitrary syllabic matching.

I cannot confidently provide the exact تقطیع of both T04 and T05 without working through the historical scansion and comparing it with authoritative examples.

## **B2. One pattern, two names**

Qualified

Pattern:

`21212222121222`

My recommendation is to show both names when both have a defensible traditional derivation.

Display:

- Primary name: based on the chosen canonical classification.
- Alternative name: the corresponding classification under the other system.

I would not claim that two different names necessarily indicate two different rhythmic patterns.

## **B3. Variants inside a family**

Generally agree

I recommend grouping metrically related variants under a common family, with their traditional distinctions preserved.

| Variation                                  | My recommendation                              |
| ------------------------------------------ | ---------------------------------------------- |
| Second-to-last long replaced by two shorts | Same family, variant pattern                   |
| فاعلاتن / فعلاتن in first foot             | Same family, distinct foot variant             |
| محذوف / مقطوع / مقصور                      | Preserve as distinct endings within the family |

Do not erase traditional nomenclature merely to simplify the engine.

The user should be able to see both the family and the precise form.

## **B4. Common and rare metres**

Requires corpus research

I cannot responsibly classify all 152 metres without seeing the actual inventory and checking Urdu poetic usage.

I would particularly avoid assuming that a metre is commonly used merely because it is theoretically valid in Arabic or Persian prosody.

The five metres mentioned need individual historical examination:

- طویل
- کامل
- وافر
- مدید
- بسیط

I would not currently label any of these as common Urdu ghazal metres without supporting examples.

# **Part 3 — Islah (اصلاح)**

## **C1. Order of checks**

Qualified

I broadly agree with Pritchett's approach, but would improve the order.

My suggested order:

1. Verify the natural pronunciation.
2. Identify the syllable division.
3. Check flexible syllables.
4. Check izafat.
5. Check word-grafting.
6. Check tashdid.
7. Check irregular words.
8. Check نون غنہ.
9. Check spelling variants.
10. Compare the resulting pattern against recognized metres.

Why put pronunciation first?

Because an incorrect pronunciation can make every subsequent operation misleading.

## **C2. Typo or mistake?**

Agree

Yes, with an important qualification.

For classical poetry, textual corruption or copying error should be considered before declaring a famous poet's line metrically defective.

For a learner's original poetry, a metrical mistake is a more reasonable initial hypothesis.

But neither should be stated as a certainty.

Suggested wording:

- Classical text: "ممکن ہے یہاں کتابت یا نقل کی غلطی ہو۔"
- Learner's poetry: "اس مصرعے میں وزن کی ممکنہ غلطی ہے۔"

## **C3. Which fixes should the engine suggest?**

Recommended policy

| Correction                                            | Recommendation    |
| ----------------------------------------------------- | ----------------- |
| Replace word with same-meaning word of correct weight | Suggest           |
| Reorder words                                         | Suggest with care |
| Change function word                                  | Suggest with care |
| Add/drop short word                                   | Suggest with care |
| Use spelling variant                                  | Suggest with care |
| Add/remove izafat                                     | Suggest with care |

The engine must preserve the meaning and literary intention.

For example, changing ہے to تھا may solve the metre but change the tense and meaning. That is not automatically a good اصلاح.

## **C4. Broken test lines**

Not sufficiently verified

I would not mark these 15 lines as broken or unbroken without performing their individual تقطیع and comparing their actual readings against the original test-set metres.

Some of these are famous verses, and some appear to be deliberately modified.

A particularly important example is B13:

دل ناداں تجھے ہوا کیا ہے

It cannot be judged correctly without examining whether دلِ ناداں is intended.

Similarly, B04 requires examining ایک versus اک, and B06 requires examining the pronunciation of جہان.

I do not want to manufacture metre names or declare lines broken on the basis of intuition.

**My recommendation:** Treat C4 as a separate line-by-line verification exercise, not a rule-setting exercise.

## **C5. Rating explanations and repair suggestions**

Cannot answer without the material

This is a human evaluation task.

I can rate 50 explanations and 50 repair suggestions, but I need the actual 100 items.

The rating should consider:

- Prosodic correctness.
- Naturalness of pronunciation.
- Correct use of terminology.
- Whether the explanation identifies the actual defect.
- Whether the suggested repair preserves meaning.
- Whether the suggestion is aesthetically reasonable.

# **Part 4 — Qafiya and Radif (قافیہ و ردیف)**

This section requires special care because classical qafiya rules and modern Urdu pronunciation do not always align perfectly.

## **D1. Letters that sound alike**

Qualified

| Letter groups | My position                                             |
| ------------- | ------------------------------------------------------- |
| س، ص، ث       | Generally rhyme by sound                                |
| ز، ذ، ض، ظ    | Generally rhyme by sound                                |
| ت، ط          | Generally rhyme by sound                                |
| ح، ہ          | Generally rhyme in much contemporary Urdu pronunciation |

There is an important distinction between classical orthographic identity and actual Urdu pronunciation.

A computational engine should initially use phonetic equivalence for practical Urdu rhyme checking, while preserving orthographic information for stricter traditional analysis.

## **D2. Ma'ruf and majhul**

High confidence in the general principle

My recommendation:

| Pair      | Verdict                                         |
| --------- | ----------------------------------------------- |
| نور / شور | Fine                                            |
| تیر / شیر | Fine, subject to consistent vowel pronunciation |

The important thing is that the relevant vowel quality and rhyme structure remain consistent.

Ma'ruf and majhul vowels should not be indiscriminately treated as interchangeable.

## **D3. Aspirates**

High confidence

ہاتھ / بات

I would classify these as an error under strict Urdu qafiya rules.

The aspiration is a meaningful difference in pronunciation.

Ignoring it would make the rhyme engine too permissive.

## **D4. Nasal ending**

Qualified

ـاں / ـان

جہاں / جان

I would not automatically consider these equivalent.

A nasalized vowel and a vowel followed by a pronounced consonantal n are not necessarily the same phonetic ending.

My initial implementation would classify this as a warning or error depending on the actual pronunciation and traditional rhyme convention.

## **D5. Short vowel before the final letter**

High confidence in the underlying principle

The vowel associated with حرفِ روی matters.

Therefore:

- دل / گل: not an exact rhyme under strict matching of the short vowel.
- دل / چل: not an exact rhyme under strict matching of the short vowel.

The traditional rules distinguish the relevant vowel qualities.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://franpritchett.com\&sz=32)

franpritchett.com+1



I would not blindly trust a rhyme dictionary that lists words without explaining its phonological criteria.

## **D6. Faults in qafiya**

Partially confident

I can establish the broad traditional terminology, but would not assign final automated severity grades without checking the specific examples and the intended Urdu convention.

| Fault       | Preliminary position                 |
| ----------- | ------------------------------------ |
| اقوا (Iqwa) | Error                                |
| اکفا (Ikfa) | Error                                |
| سنادِ ردف   | Error under strict classical rules   |
| سنادِ توجیہ | Error under strict classical rules   |
| سنادِ تاسیس | Requires exact example               |
| ایطائے جلی  | Error                                |
| ایطائے خفی  | Error or context-dependent criticism |

One point worth emphasizing: not every defect is equally common in modern Urdu poetry, and the historical classifications should be preserved even if the engine chooses to issue a softer warning in some situations.

[image](https://www.google.com/s2/favicons?domain=https://franpritchett.com\&sz=32)

franpritchett.com+1

## **D7. Radif**

High confidence

If a radif is written differently but pronounced identically, I would treat it as a spelling variation.

Examples:

- ہے / ھے
- لیے / لئے
- گئے / گۓ

However, if the actual radif changes, it is not simply a spelling error.

For a conventional ghazal, the radif should remain consistent throughout.

There can be exceptional poetic structures, but those should not become the default acceptance rule.

## **D8. Matla and husn-e-matla**

High confidence in the basic rule

The engine should check:

**Matla:**

- Both lines must have qafiya.
- Both lines must have radif, if the ghazal uses one.
- Both lines must follow the established rhyme pattern.

**Husn-e-matla:**

The engine may recognize an additional couplet with the same rhyme arrangement, where appropriate, but should distinguish it from the obligatory matla.

# **Part 5 — User-facing terminology**

## **E1. Verdicts in Urdu**

My recommendations

| English outcome        | Suggested Urdu       |
| ---------------------- | -------------------- |
| Fits the metre         | درست الوزن           |
| Fits only a rare metre | نادر بحر میں درست    |
| Does not fit           | بے وزن               |
| Could not be checked   | تقطیع ممکن نہیں ہوئی |

I would use بے وزن carefully. It is a strong verdict, so the engine should only display it when the available readings have been adequately examined.

## **E2. Notation**

Recommendation

For beginners, I prefer:

`2 1`

For example:

- 2 = long
- 1 = short

For advanced users, provide:

`= -`

And also show the traditional foot names:

فاعلاتن، مفاعیلن، مستفعلن وغیرہ۔

The most useful interface would support all three representations.

## **E3. Technical terminology**

Strong recommendation

Use plain Urdu first, followed by the traditional term.

Example:

**اضافت (Izafat):** دو الفاظ کو زیر کے ذریعے ملانا، جیسے دلِ ناداں۔

**زحاف (Zihaf):** کسی مقررہ رکن میں مخصوص تبدیلی۔

**اشباع (Ishba'):** متعلقہ حرکت کو بڑھا کر پڑھنے کا اصول۔

**وصل (Wasl):** دو الفاظ کو صوتی طور پر ملا کر پڑھنا۔

This approach helps beginners without sacrificing the technical precision expected by advanced students.

# **Consolidated answer status**

Here is how I would classify the complete research sheet at this stage.

| Section          | Questions | Status                                                             |
| ---------------- | --------- | ------------------------------------------------------------------ |
| A — Licences     | A1–A10    | Mostly answered; A9 needs verification                             |
| B — Metres       | B1–B4     | Partially answered                                                 |
| C — Islah        | C1–C5     | C4 and C5 unresolved                                               |
| D — Qafiya/Radif | D1–D8     | Mostly answered; some classifications need specialist verification |
| E — Terminology  | E1–E3     | Answered                                                           |

## **Questions I cannot confidently settle yet**

These are the questions I would explicitly reserve for an Urdu Arooz specialist or additional evidence.

**Needs further verification**

Unresolved

**A9 — Awkward word weights**

Exact syllabification of all listed words, including دوست، ہوئی، چاہیے، آئینہ and ہوا.

**A4 — Word-grafting restrictions**

Whether grafting onto proper names, Hindi words, or across a caesura is specifically disliked in established Urdu practice.

**A7 — Caesura exceptions**

The exact list of metres permitting an extra short at the caesura.

**B1 — Mir's Hindi metre**

Authoritative scansion of T04 and T05 and the exact boundary between legitimate Hindi metre and prose.

**B2 — Alternative metre naming**

Which name should take precedence for `21212222121222` under the intended traditional nomenclature.

**B4 — Frequency of 152 metres**

The complete classification into common, occasional and practically unused metres.

**C4 — Fifteen broken test lines**

Exact تقطیع and identification of the correct metre for each line, including comparison against the test-set expectations.

**C5 — Rating 100 explanations and repairs**

Requires the actual explanations and repair suggestions.

**D6 — Detailed qafiya defect grading**

Especially سنادِ تاسیس and the exact severity of the different traditional defects in contemporary Urdu practice.

# **My overall recommendation for your Arooz engine**

There is one architectural decision I consider particularly important.

**Do not build an engine that only answers whether a line fits a metre. Build one that explains how it fits.**

For example, instead of:

Accepted

**This line fits بحرِ ہزج.**

Provide:

درست الوزن

**Identified metre:** بحرِ ہزج

**Taqti:** Show each syllable and its weight.

**Licence used:** Final vowel shortening.

**Explanation:** The final vowel of this word has been read short, which is an established possibility in this context.

**Alternative:** Show other plausible readings if they exist.

This is the difference between a basic metre detector and a genuinely useful علمِ عروض assistant.

I would also keep three independent scoring systems:

1. **Metrical validity:** Does the line fit?
2. **Linguistic validity:** Is the pronunciation natural and defensible?
3. **Literary acceptability:** Would an experienced Urdu poet consider the usage elegant?

These should not be collapsed into one score.

## **Sources informing this assessment**

- Frances W. Pritchett, [Urdu Meter: A Practical Handbook](https://www.franpritchett.com/00ghalib/meterbk/00_index.html?utm_source=chatgpt.com) — particularly flexibility, special constructions, irregular words, Hindi metre and rubai.
- [Bahr — Urdu Meter Handbook](https://urdubahr.com/?utm_source=chatgpt.com) — practical explanations of syllabification, flexibility and metre.
- [Urdu Prosody and Rhetoric, Chapter 5](https://franpritchett.com/00urduhindilinks/pybus/01chapter05.pdf?utm_source=chatgpt.com#page=3) — traditional qafiya terminology and defects.
- [Pritchett's discussion of Urdu prosody](https://www.columbia.edu/itc/mealac/pritchett/00fwp/srf/txt_urduprosody_2018.pdf?utm_source=chatgpt.com#page=4) — broader metrical considerations.

**My final position:** I can confidently help with most of the architecture's foundational prosodic rules. However, I would not present the unresolved questions as authoritative answers from an Ustad. The most important areas requiring actual specialist judgment are the unusual word weights, Hindi metre, metre frequency, individual broken-line scansions and detailed qafiya defect grading.
