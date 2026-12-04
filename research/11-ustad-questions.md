# Research phase 9: questions for an ustad (R6)

Status: draft, 2026-12-04. The questions an expert in Urdu prosody must settle before the architecture review. They come from the research notes (04, 06, 07, 09, 10). Each says why we ask and what the answer changes in the engine. The expert is not yet named (OQ-03).

**How to use this sheet.** Part 1 is needed before the architecture review (about an hour). Part 2 is for the qafiya work (D2, not v1) and can wait. Short answers are fine. Examples from your own reading are worth more than a yes or no. Where you disagree with the framing of a question, say so.

**Notation:** `=` long, `-` short, `x` can be read either way. Line IDs (C01, T04, B13…) refer to our test set, `data/r4-testset.json`.

---

## Part 1: needed before the architecture review

### A. Licences: how acceptable is each one?

The engine gives every licence a cost, and prefers the reading with the lowest total cost. These questions set the costs and the order.

**A1. Does the word's origin matter?**
Pritchett & Khaliq say a final ی/ے/ہ after a consonant is "almost always" flexible, more often in Indic verb forms than in Persian or Arabic words. Is that your experience? For each word, when its final vowel is read **short**, mark: *fine*, *tolerated (a weakness)*, or *a fault*.

| Word | Origin | Short final vowel is… |
|---|---|---|
| میرے، تیرے | Hindi | |
| کا، کی، کے، کو، سے | Hindi function words | |
| تھا، تھی، تھے | Hindi verb | |
| جانا، دیکھا | Hindi verb | |
| دنیا | Arabic | |
| تمنا | Arabic | |
| خدا | Persian | |
| صبا | Arabic | |
| دریا | Persian | |

*Changes:* whether licence costs depend on origin (04 §1.2, 09 §2). If they do, we label words by origin.

**A2. Rank the licences.** Order these from "always fine" to "avoid". Ties are allowed.
1. shortening a final long vowel in a function word (کا، کی، ہے);
2. shortening a final long vowel in a content word (دنیا، ستارا);
3. word-grafting (alif-wasl): دل اب → *di-lab*;
4. izafat on a consonant-final word: دلِ ناداں (*di-le*);
5. izafat on a vowel-final word: شوخیِ تحریر;
6. ataf و joining the previous word: سنگ و خشت;
7. the extra short at the end of a line;
8. the extra short at a caesura;
9. نون غنہ (ں) as weightless;
10. reading ایک as اک, میرا as مرا, وہاں as واں (spelling variants).

*Changes:* the starting costs before they are learned from data (ADR-008), and which licence an explanation names first.

**A3. Is there a "tolerated flaw" category?**
Our idea is three verdicts per line: *fits*, *fits, but uses a disliked licence*, *does not fit*. Would a learner understand the middle one? Which licences from A2 would put a line in it?

*Changes:* the result types (04 §2.5, 10 §4 point 4).

**A4. Word-grafting.** Pritchett says grafting happens "less than half the time". When is it *disliked*? For example: across a caesura, onto a proper name, or onto a Hindi word?

**A5. Izafat with no zer typed.** Most typed text omits the zer. If the input says دل ناداں تجھے ہوا کیا ہے (B13), should the engine:
- (a) assume the izafat between a noun and an adjective, at a small cost;
- (b) ask the user to add the zer;
- (c) scan it as typed? arooz.org scans B13 in ہزج مسدس اخرب مقبوض محذوف, a different metre from Ghalib's line.

**A6. Spelling variants.** Which of these may be *read* as the other form even when spelt in full?
- ایک as اک (B04: آہ کو چاہیے ایک عمر اثر ہونے تک). Rekhta accepts it; arooz.org rejects it.
- جہان as جہاں before a vowel (B06: ستاروں سے آگے جہان اور بھی ہیں).
- میرا as مرا, تیرا as ترا.
- وہاں as واں, یہاں as یاں.
- رکھا with or without tashdid, دکان/دکّان, شکر/شکّر.

*Changes:* whether these are free variants, costed licences, or spelling errors to report.

**A7. The extra short at the end of a line.** Is it allowed in **every** metre? Abbas & Asif's list forbids it in ہزج مثمن سالم. Are there metres where it is wrong or ugly? And at a caesura: which metres allow the extra short there?

*Changes:* R-MTR-002 and the caesura rules.

**A8. Rubai.** Pritchett counts 24 rubai forms: 12 genuine, and 12 that differ only by the unscanned final short. Do you agree that the extra-final-short rule produces the other 12? *Closes OQ-04.*

**A9. Weights of awkward words.** Write the weight you'd use. Give both if both occur.

| Word | Our guess | Your weight |
|---|---|---|
| دوست، راست، گوشت (line-final) | `= -` (never `= =`) | |
| ہوئی، گئی | | |
| آئیے، جائیے، چاہیے | | |
| جائے، ہوئے، کیے / کئے | | |
| لیے / لئے | | |
| خواب، خود، خویش (silent و) | | |
| شروع، متاع (final ع) | | |
| آئینہ / آئنہ | | |
| ہوا (air) vs ہوا (became) | | |

**A10. Flexible monosyllables.** Pritchett's closed list of words that can be long or short: بھی، تو، تھا، تھے، تھی، جو، دو، سا، سے، سی، کا، کے، کی، کو، میں، نے، وہ، یہ، ہو، ہوں، ہی، ہے، ہیں، یوں. Always long: تا، گو، یا، واں، یاں. Always short: بہ، کہ، نہ. Anything to add, remove or move?

### B. Metres

**B1. Mir's Hindi metre.** Both lines below fail in every tool we tested:
- T04 پتا پتا بوٹا بوٹا حال ہمارا جانے ہے
- T05 الٹی ہو گئیں سب تدبیریں کچھ نہ دوا نے کام کیا

Please scan both. Is Pritchett's model a fair spec? It has eight feet, each long optionally replaced by two shorts (not the eighth), an optional caesura, and syncopation allowed. And the reverse: what must a line have **not** to count as Hindi metre? Rekhta accepts plain prose as بحرِ ہندی.

**B2. One pattern, two names.** `21212222121222` is called ہزج مثمن اشتر by one tool and مقتضب مثمن مطوی مقطوع by another (T02 سادگی و پرکاری، بے خودی و ہشیاری; T07). Which name should we show first? Should we show both?

**B3. Variants inside a family.** Should these be reported as one metre with a note, rather than as different metres?
- the pairs that differ only by the second-to-last long becoming two shorts (Pritchett's five pairs);
- فاعلاتن vs فعلاتن in the first foot of رمل مخبون;
- محذوف vs مقطوع vs مقصور endings (فعلن vs فعِلن vs فعلان).

**B4. Common and rare metres.** We will prefer common metres, so that a broken line isn't "accepted" in a rare one. Please mark, in the list of the legacy engine's 152 metres (sent with this sheet), the ones you'd call *common*, *occasional* and *practically unused in Urdu*. Which of طویل، کامل، وافر، مدید، بسیط are ever used in Urdu ghazal?

### C. Islah

**C1. Order of checks.** Pritchett's order for a line that doesn't fit is: grafting, tashdid, izafat, irregular words, misspelling (ایک/اک), ن/ں, and و/ی/ے as vowel or consonant. Is that how you check? Would you change the order?

*Changes:* the order in which our explanations try causes.

**C2. Typo or mistake?** In a classical poem, a line that doesn't fit is more likely a copying error than the poet's mistake. In a learner's own line, it's more likely a metre mistake. Agree?

*Changes:* whether we report "probably a typo of X" or "this word is one syllable long".

**C3. Which fixes may we suggest to a learner?** Mark each *suggest*, *suggest with care*, or *never*:
- swap one word for another of the right weight (with the same meaning);
- reorder the words of the line;
- change a function word (کا/کی/کے, ہے/تھا, میں/پر);
- add or drop a short word (بھی، ہی، تو);
- use a spelling variant (ایک → اک);
- add or remove an izafat.

**C4. Our broken test lines.** We broke 15 good lines on purpose. Tools accepted some of them, so some may not be broken at all. For each line, say whether it is broken and, if not, in which metre it fits.

| ID | Line | Broken? | If not, metre |
|---|---|---|---|
| B01 | ہزاروں خواہشیں ایسی کہ خواہش پہ دم نکلے | | |
| B02 | دلِ ناداں تجھے ہوا کیا ہوا ہے | | |
| B03 | کوئی امید پوری نہیں آتی | | |
| B04 | آہ کو چاہیے ایک عمر اثر ہونے تک | | |
| B05 | بس کہ ہر کام کا دشوار ہے آساں ہونا | | |
| B06 | ستاروں سے آگے جہان اور بھی ہیں | | |
| B07 | مدت ہوئی ہے یار کو مہماں کیے ہوئے ہیں | | |
| B08 | عشق مجھ کو نہیں ہے وحشت ہی سہی | | |
| B09 | یہ نہ تھی قسمت ہماری کہ وصالِ یار ہوتا | | |
| B10 | خودی کو کر اونچا اتنا کہ ہر تقدیر سے پہلے | | |
| B11 | نقش فریادی ہے کس کی شوخیِ تحریر | | |
| B12 | کاغذی ہے لباس ہر پیکرِ تصویر کا | | |
| B13 | دل ناداں تجھے ہوا کیا ہے | | |
| B14 | ہر ایک بات پر کہتے ہو تم کہ تو کیا ہے | | |
| B15 | سب کہاں کچھ لالہ و گل میں نمایاں ہو | | |

Also: are the expected metres of the 25 clean and tricky lines correct (`meter` field of the test set)?

**C5. Rating later.** Would you rate about 50 explanations and 50 repair suggestions as *acceptable* or *not*, with a one-line reason? This is a rating task, not a model answer to match (04 §6). It sets QR-12.

---

## Part 2: qafiya and radif (later, D2)

These set the rhyme rules. The engine will store each word's ending as sounds (a "rime key", 07 §3) and grade faults as *error*, *warning* or *OK*.

**D1. Letters that sound alike.** In Urdu practice, do these rhyme freely: س/ص/ث, ز/ذ/ض/ظ, ت/ط, ح/ہ?

**D2. Ma'ruf and majhul.** Do نور and شور rhyme? تیر and شیر? Error or warning?

**D3. Aspirates.** ہاتھ with بات: error?

**D4. Nasal ending.** Do ـاں and ـان rhyme (جہاں / جان)? Error, warning or fine?

**D5. The short vowel before the last letter.** دل rhymes with گل? With چل? arooz.org's rhyme dictionary lists چل as a rhyme for دل.

**D6. Faults, graded.** For each, mark *error*, *warning* or *fine in Urdu*: iqwa, ikfa, sinad-e-ridf, sinad-e-tawjih, sinad-e-ta'sis (کامل with دل), ita-e-jali, ita-e-khafi.

**D7. Radif.**
- If the radif is spelt differently in one sher (ہے/ھے, لیے/لئے, گئے/گۓ), is that just spelling? We'd treat it so.
- If one sher really has a different radif, is that an error, or does it depend on the poem?

**D8. Matla and husn-e-matla.** What must the engine check in the matla (both lines rhyme), and should it recognise a husn-e-matla?

---

## Part 3: words on the screen (short)

**E1. Verdicts in Urdu.** What would you call these four outcomes for a learner?
- fits the metre;
- not sure: fits only a rare metre;
- does not fit;
- could not be checked (e.g. digits or English in the line).

**E2. Notation.** Which do your students learn: `= -`, `2 1`, Urdu digits `۲ ۱`, or the feet names only?

**E3. Terms.** Should explanations use Arabic-Persian terms (زحاف، اشباع، اسقاط، وصل) with a plain gloss, or plain Urdu first?
