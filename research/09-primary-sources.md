# Research phase 7: key primary sources, read in full (R3)

Status: 2026-12-04. Read in full: Tiryaki 2026 (HTML text), Pritchett & Khaliq *A Practical Handbook of Urdu Meter* (chapters 0–7), Chandojñānam (its public code; the PDF couldn't be parsed here), Kurt & Kara 2012, Abbas & Asif 2020 and UPMVM 2025 (PDFs downloaded by hand into `.work/papers/`, not committed).

## 1. Tiryaki 2026: what we learn beyond phase 2

**Training details** (quoted from the paper):
- EM with add-λ smoothing (λ = 0.1), "until the likelihood per line stops improving". The initial values and the E/M formulas are not given.
- Emissions are tied by position kind: four distributions (long, short, free, insert) over ten labels. Each flaw rate is learned "separately for Turkish and for Arabic/Persian words".
- **Why one-stage training collapsed:** "With the skip transitions available from the start, skipping a position is cheaper than emitting K, so the kept-consonant label never gathers counts." Stage 1 learns emissions without insert/skip. Stage 2 freezes them and learns transitions, the metre prior and the insert emissions.

  → **Lesson for ADR-008:** never learn *edit* costs (islah insertions and deletions) together with *licence* costs. If edits are available during learning, they soak up what licences should explain. Learn licence costs on exact-fitting lines only, and keep edit costs fixed and high. Our Stage 7 already separates islah from ranking; this says to keep it that way during *learning* too.

**Results** (Table 2, test set):

| System | metre/poem | metre/line | full line | flaw F1 | syllable F1 |
|---|---|---|---|---|---|
| HMM + restorer | 99.9 | 98.2 | **77.6** | 89.6 | 98.0 |
| Claude Opus 5.5 | 99.9 | – | 63.6 | 83.9 | 95.1 |
| BiLSTM tagger | 97.8 | 92.0 | 55.0 | 80.4 | 96.0 |
| restorer + Kurt & Kara | 98.9 | 84.1 | 26.8 | 54.9 | 90.5 |
| Kurt & Kara, plain letters | 91.0 | 71.4 | 2.4 | 42.0 | 85.8 |

**Ablations** (full-line accuracy):

| Change | Full-line |
|---|---|
| full model | 77.6 |
| no HMM (rule aligner) | 33.4 |
| no EM | 59.4 |
| no overlong / kept-consonant labels | 35.2 |
| flat candidate probabilities | 28.4 |
| lexicon only, no restorer | 37.6 |
| on scholarly (vowelled) text | **90.6** |

Three things stand out:
1. Metre identification is easy: everyone is near 99% per poem. **The hard part is the reading of each word**: full-line accuracy.
2. The reading prior, the lattice labels and the restorer each matter about as much as the HMM itself.
3. Vowelled input adds 13 points. → Our diacritic constraint (Stage 3: typed marks filter readings) is worth a lot. The UI should tell users that adding marks to ambiguous words improves the result.

**Errors:** of 112 wrong lines, 63 got a vowel length wrong, 30 joined a word-final consonant to the next word when it shouldn't, 17 had a spelling error, and 2 were medd. Wrong vowel lengths are "the restorer's errors the meter could not overrule, because both readings fit a position". → Where the metre can't decide, only the reading prior can. This confirms 04 §1.1 as the biggest lever.

**Poem level:** the poem's metre maximises the metre prior plus the summed line likelihoods. "The model does not report that a poem fits no meter." → Ours must report it (04 §3.2).

**Noise:** web-copy noise costs 18% of fully correct lines and OCR noise 33%. Per-line metre accuracy stays at 91–95%. Their corrupted-input detector is weak: AUROC 0.71–0.79, recall 42–54% at 5% false alarms. → Telling typos from metre errors is genuinely hard. Our lexicon-and-channel approach (07 §5) is different, but we should expect modest numbers and measure them.

**Not stated in the paper:** speed, model size, initial values, how the metre prior is estimated.

## 2. Pritchett & Khaliq: rules to check our design against

Chapter references in brackets. The handbook is the most practical rule source in English. Checking our primer (ch. 2) and rule families against it:

### Rules our design should contain (check each against the legacy rules when porting)

| Rule | Handbook | Our design today |
|---|---|---|
| A syllable is one letter (short) or two (long); ھ and ں are invisible; short-vowel marks are not letters | [1.2], [1.5] | matches the weight model |
| Final cluster long vowel + s/sh + t (دوست، راست، گوشت) is `= -` word-finally, **never** `= =` | [4.2] | check the legacy `assignCode` |
| Flexible monosyllables are a **closed list** (بھی، تو، تھا، تھے، تھی، جو، دو، سا، سے، سی، کا، کے، کی، کو، میں، نے، وہ، یہ، ہو، ہوں، ہی، ہے، ہیں، یوں…). Always long: تا، گو، یا، واں، یاں. Always short: بہ، کہ، نہ. | [2.1] | becomes a reviewed data table. Also seeds the closed-class repair table (07 §6). |
| Word-final consonant + ی/ے/ہ is "almost always" flexible; + و/ا "often". **Indic verb forms more than Persian/Arabic.** | [2.2] | **This supports origin-conditioned costs (04 §1.2)** from an authority, not only from Tiryaki |
| Optional tashdid (رکھا، چکھا، دکان/دکّان، شکر/شکّر) and spelling-indicated variants (ایک/اک/یک، میرا/مرا، وہاں/واں، بیان/بیاں) | [2.4] | variant readings: check that the lexicon has them |
| Word-grafting (alif-wasl): only consonant-final + word starting with ا/آ, and it occurs "less than half the time" | [3.1] | matches R-CRW-030. → give it a **non-zero** cost, so it never wins a tie for free. |
| Izafat details: after a consonant it adds a flexible syllable; after alif the e-syllable is added and the final syllable stays long; after ی/ے it becomes consonantal ی | [3.2] | refine R-CRW-010/011. Arabic two-consonant words + izafat: treat as flexible. |
| Ataf و: joins a preceding consonant; is its own short syllable after alif | [3.3] | refine R-CRW-020 |
| ال: the preceding word fuses with it (بالکل → bil-kul) | [3.4] | matches R-CRW-040 |
| Final ع in شروع، متاع gives an extra short "which can almost never be heard" | [4.1] | check legacy |

### Constraints we can use as cheap filters

- **No three shorts in a row, ever** [3.2, 6, 7].
- **Every line ends long** [6, 7].
- Hindi metre: shorts come in pairs, with at most one long between the two shorts of a pair [6.2].
- Rubai: the first two syllables and the last are always long [6.3].

→ Use these to prune candidate patterns and repair suggestions early, and as **catalogue sanity checks** at build time (a pattern that violates them is a data error).

### Poem-level method: column voting

The handbook's method [7]: write the lines one under another and look at each syllable *column*.
- A column that is all long, or long mixed with flexible, is long.
- Short mixed with flexible is short.
- An all-flexible column needs more lines; "five or six flexibles usually indicates a short".
- "Eight lines are usually more than sufficient. Two lines are sometimes not enough."

→ This is a deterministic poem-level decoder for flexible syllables, and it fits Stage 8: after choosing the metre, resolve each flexible position by the column. It also gives a principled **confidence** for short poems: a two-line input gets a "may be ambiguous" note.

### Islah: the handbook's checklist

For a single line that doesn't fit, check in this order [7]:
1. word-grafting;
2. tashdid;
3. izafat;
4. irregular words;
5. misspelling (ایک/اک);
6. ن/ں;
7. whether و/ی/ے is a vowel or a consonant.

It also says: "It is much more likely that there's some such mistake in transmission, than that the poet wrote a line flagrantly out of meter."

→ Two design points:
- **Explanations should follow this order.** It is how a teacher reasons.
- **For classical text, prefer the typo hypothesis** (07 §5). For a learner's own line, prefer the metre-error hypothesis. That makes it a **mode** (checking a known poem vs. checking my own line), not a fixed rule.

### Catalogue facts

- 37 numbered metres cover "something like 95%" of what readers meet [6.1, 7]. Legacy has 152 metres and we plan ~300. → **This is why rare metres accept broken lines** (06, R4). A metre prior that strongly prefers the common 37 is essential. Showing results grouped as "common metres first, rare metres only if nothing common fits" may be the clearer UI.
- Five metre pairs differ only in replacing the next-to-last long with two shorts. Pritchett: separate in theory, treat as one in practice [6.1]. → Report them as one family with a variant note.
- **Rubai: 24 forms, of which 12 are genuine; the other 12 differ only by the unscanned final short** [6.3]. → **This answers OQ-04 (why legacy lists 12, not 24):** the other 12 come from the extra-final-short rule we already apply (R-MTR-002). Close OQ-04 after an expert confirms.
- Mir's Hindi metre: Pritchett recommends a model of eight feet, each long optionally replaced by two shorts (except the eighth), with an optional caesura and syncopation allowed [6.2]. It's a good spec for our Hindi automaton's test set.

## 3. Chandojñānam: what its fuzzy matching actually is

From its public code (AGPL-3.0, so read for ideas, no code copied):
- Fuzzy matching is **unit-cost Levenshtein** on the short/long string against each metre's signature. The code has parameters for separate insert/delete/replace costs, but they default to 1.
- Similarity = 1 − cost / length of the metre. Keep the top k. Give up beyond 10 edits.
- Verse mode combines line scores weighted by line length.
- The edit operations are shown as hints (insert/delete/replace a short or long at a syllable). **Hints are syllable edits, not words.**

→ Our design goes beyond it in three ways:
- prosodic costs instead of unit costs (Stage 7);
- word-level diagnosis;
- word suggestions from the weight index.

Unit costs are exactly what produced the 2–8-way ties we saw in Aruuz-Nigar (06).

## 4. Kurt & Kara 2012: flaw taxonomy for Ottoman

*An algorithm for the detection and analysis of arud meter in Diwan poetry*, Turk J Elec Eng & Comp Sci 20(6). Input is Latin transcription (LTA) typed by hand, so long vowels are marked. Rule-based, PHP + MySQL.

**Two kinds of deviation** [§4]:
- *Anomalies* are accepted variants and are **not** reported as faults: the last foot shortened (fâ'ilün → fa'lün, fâ'ilâtün → fâ'ilün); fâ'ilâtün and fe'ilâtün used interchangeably (the same for fâ'ilün/fe'ilün); the last syllable always counts as long. The verse gets its own *specific metre*, which may differ slightly from the poem's.
- *Flaws* are reported: zihaf (long read short), imâlah (short read long), med (an extra short inserted after a long closed syllable), wasl (a final consonant carried over to a vowel-initial next word, so the long becomes short; not after a double consonant). Syllable merging, dropping and metathesis are left out as rare.

**Algorithm** [§5]:
1. Syllabify each line into short/long.
2. Take only the catalogue metres whose length is the longest line's length or one more.
3. Choose the poem's metre as the one with the **fewest syllable mismatches summed over all lines**.
4. Per line: insert med where the line is too short, check final-foot shortening, settle fâ'ilâtün/fe'ilâtün swaps, then label every remaining mismatch as zihaf, wasl or imâlah.

Med placement is greedy: candidate positions are filtered by six conditions, ranked by how many flaws they remove (`flawReduction`), and ties are broken by a priority list of syllable types "produced by a small statistical study".

**Results** [§7]: 340 poems, 5,230 lines. Metre correct for 331; **all 9 errors are the fâ'ilâtün ×4 vs fe'ilâtün ×4 pair**, which the authors then call one metre. 0.03 s per poem. Flaws counted: imâlah 6,172 (1.2 per line), wasl 1,177, med 611, zihaf 532. The authors say many imâlah are artefacts of missing length marks in the transcription, and that a **missed med early in a line produces false zihaf later in it**.

No accuracy is given for the flaw labels or for line readings. Tiryaki's re-implementation (§1) gives 26.8% full-line accuracy with his restorer and 2.4% on plain letters.

**What it means for us:**
1. **Separate accepted variants from flaws.** This is the evidence base for 04 §2.5. A three-level output fits: *variant* (silent, or a note: final-foot shortening, foot swap inside a family), *licence used* (costed), *error*. Our catalogue should encode the variants as part of the metre family, as Pritchett does with his five pairs, not as licences.
2. **Metre families again.** Kurt & Kara's only metre errors are a pair that differs by a free foot swap. Pritchett says the same for Urdu. Report such pairs as one family, and never count a choice between them as an error in evaluation.
3. **Greedy, left-to-right diagnosis cascades.** One wrong early decision produces wrong labels later in the line. Our Stage 7 aligns the whole line at once with a DP, which avoids this. Keep it global, and test it on lines with two faults.
4. **Missing marks inflate fault counts.** Their imâlah count is mostly an artefact of unmarked long vowels. For Urdu, where short vowels are unwritten, a fault report must come only after the reading choice, and should say when a different reading of the same spelling would remove it.
5. **Poem-level choice by summed cost over all lines** is the same idea as our Stage 8. Their length pre-filter (longest line, or one more) is a cheap prune we don't need with the bit-parallel matcher, but it is a useful sanity check.
6. Med (Ottoman anaptyxis) has no direct Urdu equivalent. The closest are the extra final short and izafat's added syllable, which we already model as licences.

## 5. Abbas & Asif 2020: Punjabi (Gurmukhi) Arud

*Computing prosody to detect the Arud meter in Punjabi Ghazal*, Sādhanā 45:246. Rule-based. The knowledge base is taken from Pritchett & Khaliq ch. 1–7 and Pybus, so the rules are close to Urdu's even though the script is Gurmukhi.

**Pipeline:**
1. *Orthography* [§3.1]: drop punctuation; drop nasal marks (always for bindi; optional for tippi, giving two versions); double geminated letters (optional at word end); drop weightless vowels; drop ਹ when it only marks tone; optional word-grafting (consonant-final + vowel-initial word); insert the unwritten schwa by a cluster rule.
2. *Scansion* [§3.2]: consonant + long vowel is long inside a word and **flexible `x` at word end**; closed short syllables are long; open short syllables are short.
3. *Matching* [§3.3]: the optional steps (nasal, gemination, grafting) multiply the line into versions (16 in their worked example). Each version is matched against **37 metres written as regular expressions** where `x` matches either weight: `[=x]` for a long slot, `[-x]` for a short one, `-?` for the optional caesura short (in metres 2, 4, 7, 20, 21, 22, 25, 36) and for the extra final short ("cheat syllable", all metres except 26). They also build 8 finite-state machines that accept the same patterns. All matching metres are shown, **with no ranking**.

**Results** [§6]: Ghazals by 32 poets (the number of verses is not stated). Weighted accuracy **78.97%**. Five metres cover 83% of the test set. Failures:
- 6.6 points: 7 metres outside their list of 37 (e.g. ramal salim ×4 `=-== ×4`, mutadarik `=-= ×4`);
- the rest: schwa insertion (worse on three-letter words, and dependent on word origin), tone ਹ counted or not, glides in diphthongs (ਹੋਇਆ read `=-=` vs ਹੋਯਾ `==`), and words with a fixed weight by tradition (ਲਈ is one long).

Their own future work: rules by word origin, an exceptions lexicon, more versions for uncertain letters, more metres, Hindi metre.

**What it means for us:**
1. **Don't expand flexibles; match them.** Their regexes treat `x` as a character class, so only the optional rules multiply the versions, not the flexible syllables. UPMVM (§6) and, it seems, Aruuz-Nigar expand flexibles into all combinations, which is where the memory blow-up in R4 came from (06). Our bit-parallel matcher already matches `x` against both weights in one pass (ADR-007). This confirms the choice, and the lattice should carry the optional rules the same way, as alternative arcs rather than separate whole-line copies.
2. **Coverage vs. false acceptance.** A list of 37 metres loses 6.6 points to unseen metres. A list of ~300 accepts broken lines through rare metres (06). Both papers point to the same answer: a large catalogue **and** a strong metre prior, with "fits a rare metre only" shown as weaker evidence than "fits a common one".
3. **The same failure classes appear in Urdu:**
   - unwritten short vowels (their schwa problem) → our lexicon and the G2P for unknown words;
   - word origin changes pronunciation → origin-conditioned costs again (04 §1.2), now a third source;
   - glides (ہوا، ہوئی، گئی، آئیے, جائے) → check how the legacy lexicon weighs these, and add test lines;
   - fixed-weight exceptions → a reviewed exceptions table (Aruuz-Nigar has 838 rows).
4. **No ranking is not acceptable.** Their output can list several metres with no preference. Ours ranks by cost and says how sure it is (04 §3.1).
5. **Metre 26 without the extra final short** [Table 3]: their regex for hazaj musamman salim has no `-?`. This follows the handbook: the extra short is "permitted in all the meters except #26" [6.1], and their numbering is the handbook's. So our R-MTR-002 must not apply it everywhere: make it a property of the metre (11, A7).
6. Punjabi (Shahmukhi is written in the Urdu script) uses the same metres. Not in scope, but the engine's data model should not assume Urdu-only phonology where it doesn't have to.

## 6. UPMVM 2025: the only Urdu paper

Zaman et al., *Urdu Poetry Meter Verification Model*, IJIMAI 9(6). Rule-based.

**Data:**
- UD1: the metre catalogue, built as DFAs in JFLAP. The paper gives two counts: 290 metres and sub-metres (§III), and "192 Urdu meters" against Aruuz's ~143 (§V).
- UD2: the 80k Aruuz lexicon (Zeeshan). Words missing from it are added with their scansion.
- UD3: the test set. 500 verses taken from published books, labelled by experts, covering **9 frequent metres** (hazaj largest at 105 verses, wafir smallest at 20). Not released.

**Method:** input without diacritics. About seventeen steps:
- drop ھ and ں; double tashdid; kasra-e-izafat → ے; dagger alif → ا; silent و after خ; final ء silent; alif-madd grafting after a consonant; medial hamza → alif;
- the same length-based word scanners as Aruuz;
- **all 2^n combinations of the flexible syllables are expanded**, and each is traced through the stored DFAs;
- "No meter is matched" when none fits.

Single line only. No islah, no ranking, nothing learned.

**Results** (Table X, averages over the 9 metres):

| | Recall | Precision | F1 |
|---|---|---|---|
| UPMVM | 94.33 | 94.78 | 94.57 |
| Aruuz | 93.97 | 94.82 | 94.35 |

Per-metre precision 92–97% for UPMVM. Mismatches are concentrated in mutakarib (48 sub-metres in UD1), kamil and hazaj, which have many sub-metres. Causes given: diacritics added by poets for rhythm, and different feet with the same weights naming different metres.

**What it means for us:**
1. **The legacy engine is already at ~94% on common metres.** UPMVM's gain over Aruuz is within noise (0.2 F1 on 500 verses). So metre naming on clean, common lines is not where we can improve much. The gains are in the reading of each word (Tiryaki §1), rare and broken lines, ranking, and islah.
2. **Sub-metre confusion is a naming problem, not a scansion problem.** Several catalogue entries share a weight pattern, or differ only in a free variant. Our catalogue needs a rule for identical or near-identical patterns: one family, one name, the variants listed. Then "wrong sub-metre" stops counting as an error.
3. **Evaluation on 9 common metres says little.** Our test sets must include rare metres, Hindi metre, broken lines and non-verse (06 R4 found Aruuz-Nigar accepts non-verse). Keep the per-family breakdown they use, but add these classes.
4. **Their normalisation list is a checklist** for our Stage 1–2 rules: each item should map to a rule we have or a reason we don't. Two worth checking: silent و after خ (خواب، خود), and medial hamza → alif.
5. **2^n expansion again**: same risk as Aruuz-Nigar. Not for us (§5, point 1).
6. A **user feedback mechanism** for ambiguous results is mentioned as future work. For us that would be the corrections loop into the gold set (04 §4.5), reviewed by hand, never automatic (D1).

## 7. Changes to the improvement list (04) and the design

1. **ADR-008:** learn licence costs only on lines that fit exactly. Keep edit costs fixed and out of learning, because of the collapse Tiryaki observed. Give alif-wasl a non-zero cost. Make costs origin-conditioned (Pritchett [2.2] supports it).
2. **Rule data:** a closed list of flexible monosyllables, the final-cluster rule, optional tashdid, spelling variants. Check the legacy rules for each, at porting time (WP-ENG).
3. **Filters:** no three shorts, line ends long, the Hindi pair rule. Use them as build-time catalogue checks and to prune repairs.
4. **Stage 8:** column voting for flexible syllables. Confidence depends on the number of lines.
5. **Stage 7 / explanations:** use Pritchett's checklist order, and a *mode* (known poem vs. own line) that decides typo-first vs. metre-error-first.
6. **Catalogue:** a strong metre prior, so the common 37 come first. Treat the metre pairs as one family. Close OQ-04 (rubai 24 = 12 + the extra final short) after expert confirmation.
7. **UI:** tell users that typing marks on ambiguous words helps. Tiryaki gains 13 points from vowelled text.
8. **Catalogue (Kurt & Kara, UPMVM):** encode accepted variants (final-foot shortening, free foot swaps) as part of a metre family, not as licences. Patterns that are identical or differ only by a free variant get one family name; choosing between them is never an error in evaluation.
9. **Result schema (Kurt & Kara):** three levels per line: variant, licence used (costed), error. When a fault disappears under another reading of the same spelling, say so.
10. **Lattice (Abbas & Asif):** optional rules (grafting, nasal, tashdid) become alternative arcs, never whole-line copies; flexibles are matched, never expanded.
11. **Rules to check at porting time (UPMVM, Abbas & Asif):** glides (ہوئی، گئی، آئیے), silent و after خ, medial hamza, a reviewed exceptions table. The extra final short is forbidden in the handbook's metre 26, hazaj musamman salim [6.1]: make it a per-metre flag.
12. **Evaluation (UPMVM):** metre naming on clean common lines is already ~94% in the legacy engine; measure rare metres, Hindi metre, broken lines and non-verse separately, by family.
