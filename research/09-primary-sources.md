# Research phase 7: key primary sources, read in full (R3)

Status: 2026-12-04. Read: Tiryaki 2026 (whole HTML text), Pritchett & Khaliq *A Practical Handbook of Urdu Meter* (chapters 0–7), Chandojñānam (its public code; the PDF couldn't be parsed here).

**Not readable from here:** Kurt & Kara 2012, Abbas & Asif 2020 and UPMVM 2025. Their publishers refuse automated access (HTTP 403 or timeouts), and getting around that is off-limits. To read them, download the PDFs in your browser into `research/.work/papers/`. Reading PDFs here also needs `poppler-utils` installed.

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

## 4. Changes to the improvement list (04) and the design

1. **ADR-008:** learn licence costs only on lines that fit exactly. Keep edit costs fixed and out of learning, because of the collapse Tiryaki observed. Give alif-wasl a non-zero cost. Make costs origin-conditioned (Pritchett [2.2] supports it).
2. **Rule data:** a closed list of flexible monosyllables, the final-cluster rule, optional tashdid, spelling variants. Check the legacy rules for each, at porting time (WP-ENG).
3. **Filters:** no three shorts, line ends long, the Hindi pair rule. Use them as build-time catalogue checks and to prune repairs.
4. **Stage 8:** column voting for flexible syllables. Confidence depends on the number of lines.
5. **Stage 7 / explanations:** use Pritchett's checklist order, and a *mode* (known poem vs. own line) that decides typo-first vs. metre-error-first.
6. **Catalogue:** a strong metre prior, so the common 37 come first. Treat the metre pairs as one family. Close OQ-04 (rubai 24 = 12 + the extra final short) after expert confirmation.
7. **UI:** tell users that typing marks on ambiguous words helps. Tiryaki gains 13 points from vowelled text.

## Still to read (needs your browser)

- Kurt & Kara 2012: how it classifies flaws, and its fewest-flaws procedure. Tiryaki's numbers show it falls far behind on plain-letter text (26.8% full-line), so it is mainly a classification reference.
- Abbas & Asif 2020: its Punjabi pronunciation rules.
- UPMVM 2025: the only Urdu paper. Its datasets and failure cases.
