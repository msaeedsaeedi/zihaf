# Engine design {#sec-engine}

The engine, `@zihaf/engine`, is the core of the system; the site, API, MCP server and CLI are thin shells around it.

## Design principles

Pure
: No I/O, globals, clocks or randomness. Data arrives as binary buffers; results leave as plain JSON-serialisable objects.

Deterministic
: Same input, artefacts and configuration give byte-identical output on every runtime (QR-07): integer costs, explicit sort keys.

Traceable
: Every weight, reading and edit carries the IDs of the rules that produced it.

One search
: Taqti, ranking, islah and the poem-level choice are one lattice search with different cost settings.

Precompute
: Everything independent of user input (syllable weights, metre masks, models) is built in CI and shipped as artefacts.

Kernel and shell
: A small, optimised kernel for hot paths; a readable shell for rules, explanations and the public API.

## Model {#sec-engine-model}

::: {.keybox title="Scansion as decoding"}
A line is a *lattice* of possible weight sequences. A metre is a set of fixed weight patterns. Taqti finds lattice paths that equal some pattern; ranking picks the cheapest such path; islah finds the cheapest path once edits are allowed. Every licence is a weighted edge with a rule ID.
:::

| Concept | Meaning |
|------|--------------------------------|
| Reading | One possible weight string of a word over {`-`{.wt}, `=`{.wt}, `x`{.wt}}, with an integer cost, a source and rule IDs. |
| Lattice | Directed acyclic graph. A vertex is a word boundary together with the number of syllables consumed so far and a small carry state for cross-word rules; every edge is one reading of one word. |
| Pattern | One fully expanded form of a metre (for example, with an extra final short), with its caesura positions. |
| Exact match | A path whose weights equal the pattern position by position (`x`{.wt} matches both) and that puts no word across a caesura. |
| Ranking | Among matching paths, the one with the lowest total cost: a shortest-path problem [@R10]. |
| Islah | Lowest path cost plus a weighted edit distance to the pattern (@sec-islah). |

**No reading exists to make a metre fit.** A reading enters the lattice only from the lexicon, the unknown-word model or a rule, and no rule depends on the target metre (property test). Costs rank readings; they never make an unlicensed reading valid. No generative model takes part (C-08).

## Pipeline

::: {#fig-pipeline}
![](../figures/engine-pipeline.typ)

Engine pipeline. Stages 1–7 run per line; stage 7 only for lines without an exact match; stage 8 combines the lines of a poem.
:::

## Rule families {#sec-rulefamilies}

Every behaviour belongs to a numbered rule in the rule specification (`docs/prosody/rules.md`; format in [App. @sec-formats]). Every family has an index of its rules with a status; every rule the engine implements has a full entry, and the others get one when their work package starts.

| Family | Stage | Covers |
|----|------|--------------------------|
| R-NRM | Normalisation | letter-form mapping, mark handling, NFC |
| R-TOK | Tokenisation | separators, ZWNJ, numbers |
| R-LEX | Readings | source order, diacritic constraints, plural and variant derivation, compounds |
| R-WGT | Weights | syllable shapes, overlong syllables, noon ghunna, do-chashmi he, final vowel by language |
| R-G2P | Unknown words | model inference; legacy heuristics for parity |
| R-CRW | Cross-word | izafat, ataf, alif-wasl, Arabic article |
| R-MTR | Metres | variants, caesura, Hindi/zamzama substitution, rubai set |
| R-RNK | Ranking | licence costs, reading priors, metre prior, result levels, tie-breaks |
| R-ISL | Islah | edit operations and costs, thresholds, diagnosis |
| R-POEM | Poem | dominant metre, rubai mixing, free verse |

**Lifecycle.** A rule is *proposed* (new in Zihaf, unreviewed), *legacy-only* (extracted from code, unchecked), *confirmed* (a cited published source agrees, ADR-036), *disputed* (cited sources disagree with each other, with legacy or with the proposal) or *decided* (dispute resolved, with a test). Engine code may be built against proposed and legacy-only rules; launch requires no disputed rule, and *provisional* on each rule whose question has no published answer (ADR-036).

**Profiles.** The `parity` profile reproduces legacy exactly and is used against the oracle. The `improved` profile applies decided fixes and learned costs. Both run the same code.

## Stages 1–2: normalisation and tokenisation {#sec-normalise}

Input is brought to a canonical form while keeping a map from every output position back to the input, so the UI can highlight the original text.

1. Apply Unicode NFC; map Arabic letter forms to Urdu forms ([App. @sec-unicode]). Fold the composed letter ۓ (U+06D3) to ئے for lookup: 166 tokens of Ghalib's diwan on Wikisource use it ([§@sec-ev-ghalib]).
2. Remove tatweel, direction marks and honorific signs; keep ZWNJ as an in-word boundary. Drop stray tokens that carry no syllable: the qit'a mark ق standing alone, a lone ھ or ں, typographic quotes.
3. Detach diacritics from letters and keep them as *constraints* on letter positions (FR-TAQ-05), not as part of the lookup key. A mark that fits no reading of its word (a zer typed on the wrong letter) is dropped with a diagnostic instead of removing every reading.
4. Split words on whitespace and punctuation; mark digits and Latin text as not scanned (C-09). A line longer than 120 words is reported, not scanned.
5. Every request has a work budget (words per line, lines per request, lattice states visited). When it runs out, the engine returns a diagnostic, never an out-of-memory error.

Normalisation is idempotent, never fails, and its position map is monotone (property tests). It works one cluster at a time (a letter and the marks after it), so NFC never moves a mark to another letter. Hamza and madda can compose with their letter into a new one (ئ، آ، ۂ), which changes the lookup key; vowel marks never change it. The parity profile skips all of this and cleans the line exactly as legacy did (R-NRM-900). Its words agree with the oracle on every test line.

**Implementation.** `packages/engine/src/text/` (WP-ENG-01): `normalise`, `tokenise` and `tokeniseParity`. Each diagnostic names its rule.

## Stage 3: word readings {#sec-readings}

Each word gets a list of readings, in the same source order as legacy (R-LEX-001):

1. **Exception**: a fixed weight override replaces all other readings.
2. **Base entries**: every homograph of the word.
3. **Plural and variant derivation**: strip a known suffix (ات, اں, وں, یں, …), find the base, apply the derivation's weight rule.
4. **Compound split**: a token that splits into two known words, with a cost penalty. This also repairs two words typed without a space (ہےکس), a common cause of failure in the spot checks ([§@sec-ev-tools]).
5. **Noon-ghunna variant**: a token ending in ں whose ن form is in the lexicon (خوں، جاں، امتحاں) gets that entry with the noon-ghunna weight.
6. **Model guess**: if nothing matched, up to five guessed readings with costs; the word is flagged as unknown (@sec-g2p).

**Implementation.** Sources 1–3 are precomputed into the lexicon artefact (WP-ENG-02, [§@sec-lexbin]): each key's readings are stored in legacy order, with readings legacy never reaches (an earlier source has the key) kept and marked shadowed, and the extra reading of R-LEX-060 added. `packages/engine/src/lexicon/` reads the artefact in place. Derivation and the compound split run at lookup time. In the parity profile `lookupParity` (`packages/engine/src/lexicon/legacy-lookup.ts`) ports legacy's path for a word its dictionary does not find: suffix derivation, letter-count guesswork, the compound split, then `---` (R-LEX-020, R-G2P-900, R-LEX-030, R-G2P-910). It reads the artefact's readings that are not shadowed as legacy's dictionary. On 6,700 seeded words the oracle's dictionary lookup does not find, it gives legacy's readings when given legacy's own dictionary. The exceptions are four words where legacy throws on a one-letter stem's vowelled form, which the artefact does not keep. With the built lexicon, the remaining differences are the lookup-parity differences of R-LEX-001, such as duplicate legacy rows the migration dropped. In the improved profile, `lookupImproved` (`packages/engine/src/lexicon/improved-lookup.ts`, WP-ENG-15) takes the first source with readings. First come the key's rows in the artefact: all of them, shadowed ones included, and the ں variant at `lex.noon_variant`. Next is suffix derivation, which is legacy's own code run on the same view of the lexicon, at `lex.derived`, then, at the same cost, verb forms from the infinitive (ملے from ملنا; R-LEX-026, #235) and the forms in ے and ی of a word in ا or silent ہ (کرنے from کرنا; R-LEX-025, #234). Last is the compound split, at `lex.compound`: the first cut, ZWNJ boundaries first, where both parts have at least two letters and readings (the second part may derive). The unknown-word model's guesses are given beside the split's readings, unless a ZWNJ parts the word, and the metre decides: مشتاک, typed for مشتاق, is not مشت and اک (R-LEX-030, #231). A word with izafat written as a hamza on its last letter (بادۂ, شوخئ) has no row as spelt; it is looked up without the hamza, and the izafat rules then read it (R-NRM-014, R-NRM-016, R-CRW-011). Final ئ is read so only before another word. Each source after the lexicon's rows is a configuration switch (`lookupDerived`, `lookupCompound`, `lookupNoonVariant`), and the costs stay at the floor of 1: every reading of such a word pays the source's cost once, so it cannot be learned from which path wins (R-RNK-010); a word with both a split and guesses pays the same for either source. The engine keeps the answers for up to 2,000 words (`remembered.ts`, #202; about 1.4 MB more heap when full, measured on 1 January 2027), since verse repeats its common words and a line being written is scanned again at each change. An answer is kept under everything the lookup reads, so it is the one the lookup would give. When the store is full, or the configuration changes, it starts again. The median line takes about 300 µs on the development machine (`docs/evidence/benchmark.md`), above QR-04's target of 200 µs; what is left is #202. All three are on by default, accepted on these numbers, measured with `zihaf-dev bench --variant` (ADR-028):

| Improved, lookup sources | Ghalib *fits* | of checked lines | broken *fits* | of checked lines |
|---|--:|--:|--:|--:|
| lexicon only | 52.4% | 97.3% | 10.9% | 22.5% |
| with derivation | 67.9% | 97.4% | 16.6% | 24.6% |
| with the split | 61.5% | 95.5% | 15.4% | 24.6% |
| with both | 73.8% | 96.9% | 18.8% | 25.1% |

The sources mostly bring more lines into checking. Among checked lines, Ghalib's acceptance stays near 97% and the broken set's near 25%. With both sources on, a split at any cut, one-letter parts included, gave 76.5% of Ghalib against 73.8%, but fitted only 95.6% of its checked lines against 96.9%, so parts are at least two letters. These numbers are from before the unknown-word model (below), which reads what is left.

**Reading rules on the lexicon's rows** (WP-ENG-16, #110). The artefact keeps legacy's weights; `readingRules` (`packages/engine/src/lexicon/reading-rules.ts`) reprices a word's own rows at lookup time, in the improved profile only. The closed lists of monosyllables (R-LEX-050, switch `flexLists`) replace a listed word's readings: a flexible word stays `x`{.wt}, an always-short or always-long word gets its listed weight, and a reading a source allows at the margin is added at a cost (`wgt.short_listed_long`, `wgt.long_listed_short`); an unlisted two-letter word in a vowel letter is long, and short at `wgt.flex_unlisted`. The short final of a word legacy keeps long because it is Arabic or Persian (R-WGT-020, switch `loanFinalShort`) is added at `wgt.loan_final_short`. R-LEX-060's extra reading costs `lex.alif_final`. Each cost stays at the floor of 1 until the learner counts it (#33). The lists are on by default; the loanword short is off until its cost is learned (#33), decided by the maintainer on 20 Dec 2026. Measured (`zihaf-dev bench --variant`, ADR-028; Ghalib's labelled development lines, by family):

| Improved, reading rules | Ghalib *fits* | differential *fits* | broken *fits* | right family, first match |
|---|--:|--:|--:|--:|
| both off | 96.2% | 87.8% | 23.6% | 89.4% |
| lists only (default) | 96.2% | 87.8% | 23.5% | 91.3% |
| loanword short only | 96.6% | 88.5% | 26.0% | 89.7% |
| both on | 96.6% | 88.4% | 26.0% | 91.6% |

The lists mostly change ranking: the right family comes first on 1.9 points more of Ghalib's lines. The loanword short brings lines into fitting, and some broken ones too. The broken set is lines legacy rejects, and legacy's ban is what this rule lifts. About half of the broken lines it admits fit only Hindi, zamzama or kamil metres; the whole-ghazal metre is unchanged (98.8%). A word in final ں is left alone: its final is long by the nasal (R-WGT-050), not by the ban. A cost cannot change which lines fit, so costs of 3, 5 and 8 gave the same acceptance.

Two more rules work on the same rows, each behind a switch that is on by default. A row whose final cluster after a long vowel is marked with a jazm (دوسْت) ends `=-`{.wt} instead of legacy's `=--`{.wt} (R-WGT-030, switch `finalCluster`); the letters alone cannot show a cluster, since کاغذ has the same shape. ایک, میرا, تیرا and the inflected forms are also read as اک, مرا, ترا at `lex.spelt_full` (R-LEX-040, switch `spellingVariants`); where the best match reads a word as its short spelling, the diagnostic `lex.spell_short` names it. Measured on 20 Dec 2026, with the costlier open final short of R-MTR-002 (`licence.final_short_open`, below):

| Improved, part 2 | Ghalib *fits* | differential *fits* | broken *fits* | right family, first match |
|---|--:|--:|--:|--:|
| both off | 2,281 | 16,906 | 146 | 1,971 |
| final cluster only | 2,281 | 16,913 | 145 | 1,971 |
| spelling variants only | 2,281 | 16,925 | 149 | 1,973 |
| both on (default) | 2,281 | 16,932 | 148 | 1,973 |
| lines | 2,371 | 19,264 | 622 | 2,160 |

The gain in verse is small, and the spelling variants let in three more broken lines. The one-syllable نہیں of Thiesen §307 was tried and left out by the maintainer: it let in 27 more lines of verse and 10 broken ones, 9 of them in the broken set. Two lines of verse stop fitting (atish:6180:17, sauda:1244:3): both lack a typed izafat and fit once it is typed, so the `=--`{.wt} had hidden that.

**Text from an Arabic keyboard.** Such a keyboard has one letter, ه, for ہ and ھ, and the letter alone cannot tell them apart (R-NRM-013). The tokeniser marks each ه after a letter that forms an aspirate, and the lookup reads the word both ways (switch `hehAspirate`): the ھ spelling counts if the lexicon has it or it derives, at `lex.heh_aspirate` where the ہ spelling is a word too. A typed ہ is never read as ھ. The corpora hold almost no such text, so it is measured on the development lines retyped with ه (`docs/evidence/typed-heh.md`): 2,267 of Ghalib's 2,371 lines fit, against 1,793 without the rule and 2,281 with the right letters.

**Reading priors.** Every reading carries an integer prior cost, learned like a licence cost (@sec-ranking). Where the metre cannot choose between two readings, only the prior can; Tiryaki's ablation lost 49 points of full-line accuracy with flat priors [@R37].

**Closed lists are reviewed data:** flexible monosyllables (بھی، تو، کا، کی، ہے…), always-long words (تا، گو، یا، کیا) and always-short words (بہ، کہ، نہ), the final cluster rule (دوست `=-`{.wt}, never `==`{.wt}), optional tashdid, spelling variants as costed readings (ایک/اک, میرا/مرا, وہاں/واں), glides (ہوئی `-x`{.wt}), silent و after خ, and an exceptions table. Defaults follow the handbook [@R1]. Other published sources agree with it on the cluster rule, glides and silent و, and disagree on whether کہ may be long; the maintainer decided on short, with a costed long reading, built with R-LEX-050's lists (`docs/evidence/prosody-answers.md`, A9, A10); a spelling variant such as ایک for اک is read short at a cost (A6, R-LEX-040).

**Diacritic constraints** (R-LEX-010, switch `typedMarks`, `packages/engine/src/lexicon/typed-marks.ts`). A mark typed inside a word removes the lexicon rows that give the letter another vowel, or that do not double a letter typed with a shadda. A row that does not say survives, at `lex.unvowelled` where another row agrees with the mark. Constraints only ever remove readings; where they would remove all, the marks are ignored and the info diagnostic `lex.mark_unfit` says so (R-NRM-041). Rows are judged by the letters under each weight, which the artefact keeps (R-WGT-090), so it needs no vowelled form of its own. For a word the lexicon lacks, the marks choose among the model's guesses and the readings of a split, by which letters can end a syllable (`markedGuesses`, `packages/engine/src/g2p/guess.ts`). Marks never give a known word a weight that no row has.

**Weights are precomputed.** The legacy `assignCode` logic, ported line by line (`packages/engine/src/weights/`), runs at build time; the lexicon stores each reading's final weight string. A reading's weight depends on how legacy reached it: the word the reader typed, and the languages of the base rows read so far. The port agrees with the oracle on every lexicon reading in each such context and on seeded random inputs, including the inputs where the legacy code throws (`docs/evidence/weights-parity.md`, WP-ENG-03). Lint L-12 weighs the lexicon as it is now and warns where a reading no longer weighs as it did in legacy.

## Unknown words {#sec-g2p}

Predicting the weights of an unseen word is a grapheme-to-phoneme (G2P) problem. Legacy uses hand-written letter-count rules. Zihaf uses a joint-sequence model [@R9] trained on its own lexicon.

Model
: Joint units of a letter and the weights it adds (*graphones*), aligned by EM. The alignment counts how often a letter adds each weight and how many letters a weight usually ends a stretch of. A trigram over the graphones, with Witten–Bell smoothing; the order was chosen on validation words (ADR-009).

Output
: Beam search; up to five readings, each with cost `lex.model` + round(−log₂ *p*), in bits as the other costs are, at most 7 for the guess.

Training
: Every one-word key of the lexicon with its weights. For the measurement, split 80/10/10 *by lemma*, so other forms of a test word never appear in training. The shipped model learns from all of them.

Budget
: Model file ≤ 300 KB brotli; built: 65 KB.

Acceptance
: Must beat the ported legacy heuristics on top-1 accuracy (BM-ACC-04, ADR-009): 70.8% against 45.0%. The parity profile keeps the legacy heuristics.

**Built (WP-ENG-10).** `packages/data/src/g2p/` splits, aligns and counts; `packages/data/scripts/build-g2p.ts` writes the artefact, which holds counts only. `packages/engine/src/g2p/` reads it in place and computes the probabilities with the four arithmetic operations, so every runtime gives the same guesses. A typed shadda (R-WGT-070) and a quiet و (R-WGT-080) are conditions on single letters in the search. The artefact is optional: without it, or with `lookupModel` off, a line with an unknown word is not checked, as before. What a guess does to the line's level is R-RNK-040. Of Ghalib's 419 development lines with a guessed word (words that can be cut in two included, R-LEX-030), 93% are *fits* and 5% *not sure*; of the 125 such broken lines, 30% are *fits*, close to the broken set's share as a whole. Figures: `docs/evidence/unknown-words.md`.

## Stage 4: lattice and cross-word rules {#sec-lattice}

Cross-word rules change two neighbouring words together, so independent per-word lists are not enough. Each word boundary carries a small *carry state*: *plain*, *consonant carried* (the previous word gave its final consonant to this one) or *vowel carried* (an izafat or ataf vowel becomes this word's first syllable).

| Rule | When | Effect |
|-------|---------|--------------------|
| R-CRW-010 Izafat, consonant-final | word ends in a closed syllable and carries izafat | last `=`{.wt} becomes `-`{.wt} followed by `x`{.wt}: دلِ `=`{.wt} → `-x`{.wt} |
| R-CRW-011 Izafat, vowel-final | word ends in a long vowel and carries izafat | an izafat syllable `x`{.wt} is appended: شوخیِ `==`{.wt} → `=-=`{.wt} |
| R-CRW-020 Ataf | next token is و | as R-CRW-010; the conjunction adds no syllable |
| R-CRW-030 Alif-wasl | word ends in a consonant; next word starts with a droppable alif | last `=`{.wt} becomes `-`{.wt}; the consonant opens the next word |
| R-CRW-012 Implied izafat | no zer typed; two words of Persian or Arabic origin, neither a function word | as R-CRW-010/011, at a cost: دل ناداں is also read دلِ ناداں |
| R-CRW-040 Arabic article | next word begins with ال in an Arabic phrase | alif silent; ل joins the previous syllable or assimilates |

**Implementation.** `packages/engine/src/lattice/` (WP-ENG-04). The parity profile is built: `crossWordParity` ports legacy's four line rules in legacy order (article, izafat, ataf, alif-wasl), each over the whole line, replacing readings in place as legacy does; `parityLattice` turns the result into plain, zero-cost edges in legacy's tree order, and every edge keeps the IDs of the rules that made it (QR-02). The port agrees with the oracle (mode `crossword`, which runs only these rules on given readings) on 4,000 seeded random lines, including those where legacy throws. `improvedLattice` builds the improved profile: a typed izafat mark and the article after a typed vowel still replace the plain reading, because typed marks only remove readings (R-LEX-010); ataf and alif-wasl add edges and keep the plain one. Izafat and ataf boundaries are *vowel carried*, alif-wasl boundaries *consonant carried*, so no caesura falls there (R-MTR-010). The vowel izafat or ataf adds becomes two edges, short at no cost and long at the licence cost. Its weights are legacy's: on the oracle fixture they equal the parity port's wherever the profiles do not differ by design. Licence costs are learned (R-RNK-010, @sec-ranking). Implied izafat (R-CRW-012) goes by the words' origin and a list of function words, since the lexicon has no parts of speech (ADR-041).

In the improved profile, a rule the reader may or may not apply (ataf, alif-wasl) adds edges and never removes the plain reading; a rule the text asks for with a typed mark (izafat, the article) replaces it. Exact conditions are fixed in the rule specification; this table states intent. Every licence has a non-zero cost, so none wins a tie for free: the handbook notes that grafting happens "less than half the time" [@R1]. Implied izafat matters because most typed text omits the zer, and no tool tested scanned دل ناداں as Ghalib's metre ([§@sec-ev-tools]). The sources say that the reader supplies it and give no cost, so its cost stays provisional (A5).

**Syllable offset.** Readings of one word differ in length: plain دل is `=`{.wt}, one syllable; with izafat (R-CRW-010) it is `-x`{.wt}, two. Two paths that reach the same word boundary after a different number of syllables must be compared with different positions of every pattern. A lattice vertex is therefore the triple (word boundary, syllable offset, carry state), and paths merge only when all three agree. The offset is bounded by the longest pattern, so this adds no more than a factor of about 30 to the state count, and in practice far less: a boundary is reached at only a few offsets.

::: {#fig-lattice}
![](../figures/engine-lattice.typ)

Lattice for دل اب. The plain path gives `==`{.wt}; the alif-wasl path gives `-=`{.wt}. Both stay in the lattice; both reach the end at offset 2, so they meet in one vertex.
:::

## Stage 5: matching {#sec-matcher}

### Catalogue compilation (build time) {#sec-compile}

Each metre is expanded into its patterns: as written, with an extra final short, with a short at each caesura, and both (R-MTR-001..004). The extra short is a **per-metre flag**: the handbook allows it at the line end in every metre except ہزج مثمن سالم, and at a caesura only in eight metres [@R1; @R39]; Thiesen allows it in that metre too [@R53]. Patterns are numbered, and for every syllable position the build stores *bitsets*, one bit per pattern: which patterns have a short there, which have a long, which have a caesura after it, and which end there. The 152 legacy metres give about 600 patterns, so one bitset is 19 machine words; at 300 metres, 38. All masks together stay under 30 KB.

**Families.** Metres with identical or near-identical patterns form a family: one pattern under two names, ending variants (محذوف, مقطوع, مقصور), free foot swaps, and the handbook's five pairs that differ only by the next-to-last long becoming two shorts. A poem's metre is a family: its lines may be in any metre of it (R-POEM-010). A family is shown with all its names, the most common first. Choosing within a family is never an error, in the result or in benchmarks (Kurt and Kara's only metre errors were such a pair [@R38]).

**Frequency class.** Each metre is *common*, *occasional* or *rare*. The classes come from the handbook's list [@R1] (B4, `docs/evidence/prosody-answers.md`): its 37 metres are common, but for #6, which it marks very rare, and the metres it leaves out are "very rare indeed". So 43 regular metres, the rubai and Mir's metre are common, and 88 regular and the three zamzama metres are rare. No source gives a middle class, so *occasional* is unused. On one line of Ghalib's development part, the right family comes first on 89.5% of lines, against 84.6% with legacy's usage flag, which made 13 metres rare (`docs/evidence/benchmark.md`). The parity profile keeps that flag.

**Sanity checks.** The build rejects a pattern with three shorts in a row or a final short, a Hindi pattern that breaks the pairing rule, or a rubai pattern whose first two syllables or last are not long [@R1]. The same checks prune repairs.

### Exact matching

All patterns are tested in one pass. Each lattice state (word boundary, syllable offset, carry state; @sec-lattice) holds the bitset of patterns still consistent with some path that reaches it.

::: {.steps title="Bit-parallel matching of all metres"}
1. Give the start state the full bitset: every pattern is alive.
2. Visit states in topological order; skip states whose bitset is empty.
3. For each reading leaving the state, take a copy of the bitset and, syllable by syllable starting at the state's offset, keep only patterns with that weight at that position; inside a word, also drop patterns with a caesura there. Stop early if the copy becomes empty.
4. Merge (bitwise OR) the surviving copy into the state where the reading ends: the next boundary, the old offset plus the reading's length, and the reading's carry state.
5. At the end of the line, at each offset reached, the patterns alive and ending at that offset are the matches.
:::

**Why merging is exact.** A bit at a state means "some path to here fits this pattern on its first *k* syllables", where *k* is the state's offset. All paths into one state share *k*, so the property is closed under union over them; OR-ing loses nothing, and no combination of readings is ever enumerated. Legacy's per-metre tree of combinations disappears. Merging paths of different lengths would not be exact, which is why the offset is part of the state.

**Reference matcher.** The argument above is checked, not only stated. A deliberately simple matcher enumerates every path of the lattice and compares it with every pattern. Property tests generate random lattices (readings of different lengths, cross-word licences, caesuras, Hindi substitutions) and require the bit-parallel kernel, the backward pass and the islah layers to agree with it exactly, both on the set of matches and on the cheapest path for each. The reference matcher is written before the kernel (WP-ENG-14, `packages/engine/test/reference.ts`) and stays in the test suite. The prototype kernel agrees with it on 10,000 random lattices for matches and again for cheapest paths, and the tests fail when the offset key, the caesura checks, the substitutable long or the tie-break order are broken on purpose.

**Cost.** At most (words × offsets × carry states) states, each relaxing a few readings at one bitset operation per syllable: a few hundred thousand word operations for a ten-word line, far fewer in practice because empty bitsets are pruned. The kernel counts states, edges and word operations; CI gates on these counts ([§@sec-work-counters]).

**Feet and paths.** For each matched pattern, a backward pass over the states whose bitset still has that pattern's bit recovers the cheapest path (@sec-ranking) and aligns the feet with its syllables. Because each state fixes its offset, the pattern position of every syllable on the path is known.

### Hindi and zamzama metres

**Implementation.** `packages/engine/src/catalogue/` and `src/kernel/` (WP-ENG-05), parity profile. The catalogue artefact is the JSON form of `metres.tsv` and the feet the metres use from `feet.tsv` (format 3, with each metre's family), built by `packages/data/scripts/build-catalogue.ts` with a content-hashed name in `version.json`; the engine checks every field when it reads it. `parityCatalogue` expands the 141 regular and rubai metres into legacy's forms (R-MTR-001..004): 441 patterns, 14 machine words per bitset. Legacy checks each word against any form as it reads the line and the whole line against one form at the end, which gives three details a plain list of forms would miss: `x` does not fill the extra final short (token `S`, R-MTR-002); in a metre with a caesura a final `x` still fits when the last word also fits the caesura-short form (token `X`, a syllable only `x` fills, one pattern per possible start of the last word, R-MTR-003); and legacy's caesura check is the partial one (R-MTR-010, parity). A path whose first reading is empty never matches (R-MTR-001). On the oracle's `metre` mode, which runs the cross-word rules and legacy's matcher on given readings, the matcher gives the same metres in the same order on 4,000 seeded lines and on each of legacy's reading paths; turning off any one of these details makes it disagree. The kernel and the reference matcher agree on the new tokens under the property tests. Work counters now include machine-word operations; on the 3,952 fixture lines without a legacy exception (5.7 words on average) the median line takes 9 states, 16 edges and 826 operations, the largest 45, 89 and 5,446. The improved profile (`improvedCatalogue`, `matchImproved`) gives each metre only the extra shorts its entry allows, each at its licence cost (`licence.final_short`, `licence.caesura_short`; learned by WP-ENG-09, @sec-ranking), with the full caesura check; in the caesura-short form the caesura falls after the extra short. An extra final short that is an open vowel, not a one-letter syllable or hamza and a vowel, costs `licence.final_short_open` more (R-MTR-002); the lattice marks such readings of the last word, and the final-short forms take their cheapest path with that cost added, so which metres fit does not change. A pattern's cost adds to its match in the kernel, `cheapestPath` and the reference matcher alike. For each metre it reports the cheapest form and path, ordered by cost, then search order. Every match of a regular or rubai metre names its feet over the syllables, the extra shorts joining the foot they end (R-MTR-060). On every reading path of the oracle fixture it agrees with a separate string implementation of this definition, and each difference from legacy is one the rule entries name: a variant the catalogue does not allow, a word across the caesura, `x` in the extra final short, and legacy's partial caesura check. Hindi and zamzama metres follow.

The specification is the handbook's model of Mir's metre [@R1]. Its general rule fixes only a final long and shorts in pairs, with at most one long between the two shorts of a pair. Its recommended model, Russell's, is the pattern the catalogue writes: eight feet, the even longs but the eighth each replaceable by two shorts. The improved profile uses the catalogue patterns. Measured on its own lattices, the general rule accepts most broken lines and much prose, and syncopation multiplies the broken lines accepted by six (ADR-031). The sources call the freer forms rare; the maintainer decided to allow them only in a poem already in this metre, which is not built yet (B1, #208). Tests include Mir's lines and, as negative tests, prose and broken lines, which one tested tool accepted as Hindi metre ([§@sec-ev-tools]). A single line that fits only a Hindi metre gets a hedge: one line proves little. The hedge comes with the *not sure* level (WP-ENG-09, #33).

**Implementation, parity profile.** `matchHindiParity` (`packages/engine/src/catalogue/hindi.ts`, WP-ENG-06) runs legacy's original Hindi and zamzama machines over the parity lattice (R-MTR-020). It does not expand paths: at each word boundary it counts the path expansions in each combination of machine state, morae so far (at most 33) and last two syllables, so it also gives how often legacy lists each metre. `matchParity` adds the metres it finds after the fixed ones. On the oracle's `metre` fixture it finds each metre as often as legacy on every line (1,088 lines have a Hindi or zamzama match). The oracle's new `scan` mode (driver 6) runs legacy on a raw line, from line cleaning to `findMeter`. On 3,611 lines (3,561 of Mir, 50 of the spot-check set), the parity pipeline (line cleaning, `lookupParity`, the cross-word rules, the lattice, both matchers) gives legacy's metres, in legacy's order and with legacy's Hindi counts, except where a word goes through a row the migration held (5 lines with legacy's own dictionary) or a reading the built lexicon changed (R-LEX-001). Parity keeps legacy's weakness: the broken spot-check lines B02 and B07 still fit Hindi or zamzama metres, as does the prose line P03 a fixed metre.

**Implementation, improved profile.** `improvedCatalogue` reads each Hindi and zamzama pattern with `(=)` as token `L`, a long or two shorts in its place, and adds the final-short form where the entry lists it (R-MTR-020, ADR-031). Each long read as two shorts costs `licence.hindi_split` (1 in the learned costs), which the kernel's `cheapestPath` adds where a path goes halfway into an `L`, and the reference matcher adds per split as well. The patterns run on the automaton track below, in the same pass as the fixed metres. On every reading path of the oracle fixture, the matcher agrees with a string definition written from `metres.tsv`; 754 of those paths fit a Hindi or zamzama metre. Of the checked lines of Mir that legacy puts in such a metre, 185 of 231 fit one before WP-ENG-15 (lexicon rows and the ں variant), and 307 of 381 with derivation and the compound split on (WP-ENG-15). Mir's T04 fits with one split long. Of the r4 test set's prose and broken lines, three fit a short Hindi or zamzama metre (B10, P02, and the Urdu part of P03), and 13 of the broken set's 302 checked lines fit only one (30 of 467 with the lookup sources on). These are pinned in `packages/data/test/hindi-improved.test.ts`. When these metres were added, the improved profile gave *fits* to 10.9% of the broken set (8.8% without them); `docs/evidence/benchmark.md` has the current figure.


In these metres a long may be replaced by two shorts, so lengths vary and position masks do not apply. Each such metre is compiled to a Glushkov automaton (one state per pattern position) and simulated with state bitsets [@R6; @R7]. Here a bit already names a position in the pattern, so the OR-merge is exact even across offsets; the track still uses the same lattice states. A pattern of n tokens has 2n + 1 states: the start of each token, the middle of each `L`, and the end. They take as many 32-bit words as needed; a step shifts each word by one or two states and carries the top bits into the next word. The 22 forms of the 11 metres take 27 words. An automaton with no state left is not stepped again. The track runs beside the fixed one in the same traversal. The property tests include patterns of more than one word.

## Stage 6: ranking {#sec-ranking}

A line often fits its metre through several readings; ranking chooses the most natural one.

Parity
: All costs zero; ties broken in legacy order.

Improved
: Three kinds of cost, each a negative log relative frequency learned from metre-labelled public-domain verse: **licence costs**, **reading priors** (@sec-readings) and a **metre prior** from the frequency class. Licence costs may depend on word origin, position (line end, caesura, mid-line) and function words; the conditions stay few. Origin follows the handbook: Indic verb forms shorten more readily than Persian or Arabic words [@R1].

::: {.steps title="Learning ranking costs (expectation–maximisation)"}
1. Start from lines with a known metre (Ghalib, with Pritchett's metre for each ghazal, ADR-033; later the golden corpus) and equal costs.
2. For each line, keep only paths matching the known metre and weight them by current costs; count how often each licence and each reading is used, and how often each metre occurs.
3. Set each cost from its smoothed relative frequency, rounded to an integer.
4. Repeat until costs stop changing; the result is a reviewed data file, like any other data change.
:::

**Learning protocol.** Learn only on lines that fit their poem's metre exactly; keep islah edit costs fixed and out of learning, because learned together they absorb what licences should explain [@R37]; give every cost a floor. Self-training on public-domain diwans uses only poems with a clear dominant metre, drops near-tied lines, uses only lines whose words are all in the lexicon, and is checked on a hand-reviewed set that includes broken lines. For the research evaluation, costs are learned on development data and tested on held-out poems; a profile learned without the test poet shows how well costs carry to another poet (ADR-027). Ghalib alone gives about 526 usable lines ([§@sec-ev-ghalib]): enough for licence costs, not for per-word priors, so more diwans come first.

Final tie-break: total cost, then lexicon order, then rule order. Costs learned from classical verse may disfavour modern usage (RSK-08); smoothing and a cost ceiling limit this.

**Implementation.** WP-ENG-09 (#33). The costs are one configuration value, `costs` (`packages/engine/src/api/costs.ts`), so the configuration hash names the cost profile; `checkCosts` holds every licence between 1 and 8 and the metre prior between 0 and 8. `packages/data/scripts/learn-costs.ts` learns them by hard expectation–maximisation and writes `packages/engine/src/api/learned-costs.ts`, which is the default, and, with `--report`, `docs/evidence/cost-learning.md`. Training is self-training on the differential corpus, without any Ghalib line: the protocol's cross-poet profile. A poem's metre is the one most of its lines fit with floor costs and lexicon readings only, if it fits at least 60% of at least 5 checked lines. Its lines are those the metre fits at the lowest cost of any metre. Each iteration takes each line's cheapest path in that metre, counts each licence where the lattice offered it, and sets its cost; learning stops when the costs repeat (two iterations). The learned costs differ from the floor in three places: final short 2, caesura short 5, rare metres 7. On development Ghalib lines whose poem Pritchett gives a metre for, her metre is ranked first on 91.6% of the lines where it fits, against 87.6% with floor costs (`docs/evidence/cost-learning.md`). A line cannot rank two metres that read the same on it; most remaining misses are such ties, which the poem's dominant metre (WP-ENG-07) breaks. Not built yet (#33): learning from the Ghalib labels (ADR-033); reading priors (R-RNK-020); and dropping near-tied paths within a metre, since the kernel returns one cheapest path per metre.

**Result levels.** A line *fits* when its best match is in a common or occasional metre with a clear margin; it is *not sure* when it fits only a rare metre, or when two readings or metres are close; it *does not fit* when nothing matches; it is *not checked* when a diagnostic prevents scanning (digits, Latin text, budget). Close alternatives are listed, never hidden. The margin is shown in words (clear, close), not as a probability, until it is calibrated against cited labels.

## Stage 7: islah {#sec-islah}

Islah is a cascade, so the expensive step sees only a few candidates.

1. **Length filter.** Drop patterns whose length differs from every lattice path by more than the edit budget (default 3).
2. **Approximate pass.** The matcher is extended with one bitset layer per error count, in the style of Wu and Manber [@R5]: from layer $j$, a substitution, an extra syllable or a missing syllable moves to layer $j{+}1$. One traversal gives each pattern's minimum error count.
3. **Weighted alignment.** For each surviving pattern, a dynamic program finds the cheapest alignment. A flexible syllable fits either weight, and a licence is a path of the lattice, so neither needs an edit; an edit costs at least as much as any licence, and a second broken word costs more than a second edit in the first (R-ISL-010). Each operation records its word, syllable and rule IDs.
4. **Diagnosis.** Operations are grouped by word and turned into messages (@sec-explanations). When several minimal fixes tie, all of them and their places are reported; a tie is never reduced to one "broken word". A line not judged because a guessed word fits no metre (R-RNK-040) is diagnosed from the guesses, and still not called broken. Unit-cost edit distance produced 2–8-way ties in the spot checks ([§@sec-ev-tools]).

**Target first.** The pattern a line is diagnosed against comes from the poem (Stage 8) or from a metre the user pinned. A single line with no context gets a hedged diagnosis: a metre guessed from one broken line was usually wrong in the spot checks. Between the two is a sher with one broken line: the poem has no metre, and the line is held first to the metres its other line fits, still hedged (R-ISL-020, ADR-037).

**Typo or metre error** (FR-ISL-07, R-ISL-040). For a word the lexicon lacks, islah gives the close words (a letter with other dots, one of the same sound, a missing madd or hamza, a word typed in two) with which the line fits. A word that can be cut into two known words counts as one the lexicon lacks. It speaks whether or not the line fits as typed: the unknown-word model often guesses the weights of a mistyped word rightly, so a rule that waited for a misfit found few slips. It does not call the word a typo, because many such words are sound and only missing from the lexicon. Nothing is corrected automatically. A copying error is more likely than a line out of metre in a classical poem [@R1]; no published source was found for one's own verse (C2). Whether the user may say which it is, and so choose the explanation shown first, is decided with the islah view (#50). A rare word of the lexicon with a common neighbour is not questioned, since the lexicon has no frequencies (#229).

**A missing izafat mark.** Most typed text leaves the izafat zer out, and one is enough to put a line off its metre. The improved scan reads the izafat where the words' origin, or that of the words they are made from, permits it, at most three in a line (R-CRW-012), and the match names the words and their spelling with the mark. Islah takes such a match as the scan has it. For every other metre it reads the text as typed: an izafat in the place of an edit would hide the broken word. Hindi and zamzama metres and free verse are read as typed too.

The parity profile has no islah: legacy's unit-cost Levenshtein and thresholds (R-ISL-001, R-ISL-002) are put off (#228), and the oracle gives legacy's output.

**Implementation.** WP-ENG-08 (#32). The approximate pass is `packages/engine/src/kernel/errors.ts`: a state is keyed by the pattern position, because with edits it parts from the syllable offset, and the length filter falls out of it. The alignment is `kernel/align.ts`, and `api/islah.ts` runs the cascade: patterns in order of the least they can cost, until none left can enter the list. Both passes are tested against an enumerated definition of an edit on random lattices. Most patterns that are aligned do not make the list, so `alignmentCosts` first finds what each costs, in flat arrays and without its fixes, and only the metres listed are aligned in full (#202). On 383 broken Ghalib lines a line in its poem takes 0.6 ms (median; 95th percentile 2.5 ms) in Bun on the development machine, and a line alone 3.1 ms (6.2 ms), without the scan; before the cost pass it was 0.8 ms (3.6 ms) and 10.9 ms (23 ms). The close words are `api/close-words.ts`: each spelling is looked up in the lexicon, and the line scanned again with it. The poem's metre is the target when it is clear (R-ISL-020, WP-ENG-07): the pass then runs over its family alone.

## Stage 8: the poem {#sec-poem-decoding}

1. For each metre family (the rubai metres are one), count the checked lines that fit it, and add up their costs.
2. The dominant metre is the family that the most lines fit, then the one with the lowest total cost. It must fit at least two lines and more than half of them, and two lines alone must not be strained to fit it. Its margin over the runner-up is reported as clear or close (R-POEM-010, ADR-034).
3. Lines that do not match it are diagnosed against its family alone. "Nearest metres: A, B, C" becomes "line 7, word 3: one short syllable too many" (FR-ISL-04).
4. If four lines or more are outside every one metre, test for free verse: lines of one foot, each any number of times (R-POEM-030, ADR-035). It must fit four more lines than it misses, and four more than any one metre fits.
5. With the metre chosen, each flexible syllable is settled by its column: long if the other lines have long there, short if short. A two-line poem may stay ambiguous; eight lines are usually enough [@R1]. Confidence says so.

**Implementation.** WP-ENG-07 (#31), improved profile, steps 1 to 4. Steps 1 to 3 are `packages/engine/src/api/poem.ts`. It reads line results only, so `Engine.poemOf` chooses again from lines a caller has kept. On the 168 labelled development ghazals it names Pritchett's family for 165, one other for 1 and none for 2; the runs of two to eight lines are in `docs/evidence/benchmark.md` (BM-ACC-02). Step 4 is `packages/engine/src/catalogue/free-verse.ts`: a small automaton for each foot, run over the line's lattice, and a pass over the poem that lets a foot cross a line break. Every foot is first given its cost only, and is dropped at the line where it can no longer be chosen; the feet and paths of the lines are worked out for the chosen foot alone. It needs the lattices, which the results do not carry. The engine keeps each beside its result for as long as the result lives, and `Engine.poemOf` takes them from there, with the supplied izafats left out (R-CRW-012). It scans a line again only if the result is a copy, or was scanned under another configuration or with other fixed readings (#202). Of 46 nazms by two of the form's first poets, 30 are read as free verse and 12 in a fixed metre; none of 1,073 classical poems is read as free verse (`docs/evidence/free-verse.md`). Not built yet: islah held to the foot (step 3 in free verse, #179) and the columns (step 5, R-POEM-040, #174).

## Repair suggestions {#sec-repair}

After v1 (ADR-048): what follows is a first design, to be researched and agreed again before it is built.

The build also writes an index from weight strings to lexicon words, ordered by corpus frequency. When a diagnosis says a word should weigh `=-=`{.wt}, candidates come from one index lookup, and each candidate line is rescanned to confirm it fits in context. Suggestions are part of the islah result only; there is no separate word-search feature. Published rules for correcting a pupil (C3, `docs/evidence/prosody-answers.md`) say to change the words and not the thought, to give the reason for each change, and not to write the line for the pupil. Marks for each kind of fix are proposed there (#37).

Beyond one-word swaps: closed-class swaps (اک/ایک, پہ/پر, نہ/نہیں, مجھ/مجھے) and reordering of words within a small window, each rescanned, returned as a deterministic k-best list. Synonym swaps are not planned: they would need a synonym list Zihaf does not have.

## Explanations {#sec-explanations}

After v1 (WP-ENG-11, ADR-048).

Explanations are generated from rule IDs, never written per case. Each rule has a message template in Urdu and English with parameters for the word and the weights before and after. A diagnosis combines the edit ("a long syllable where the metre needs a short"), the word, and the messages of the rules on the edges involved. Templates are data files; each cites the source of its rule (QR-12, ADR-036).

Explanations try causes in the handbook's order for a line that doesn't fit: grafting, tashdid, izafat, irregular words, misspelling, ن/ں, و/ی/ے as vowel or consonant [@R1] (provisional until a second source confirms it). The same templates explain each syllable's weight in the taqti grid.

## Determinism and errors {#sec-determinism}

- All costs are integers; no floating point reaches the output.
- Every output list has a documented sort key.
- The engine never throws on user input. Problems become diagnostics with stable codes (empty input, line too long, unknown word, non-Urdu text, number skipped, no match).
- The configuration (profile, islah budget, readings per word, metre groups) is a versioned object whose hash is part of every result.

## Performance budget

Per stage, one ten-word line in Bun. All values are [Target]{.badge}. The measured times per line are in `docs/evidence/benchmark.md` (WP-QA-02); islah's are in [§@sec-islah].

| Stage | Median | Basis |
|--------------------------|----------:|---------------------------------------|
| Normalise and tokenise | 10 µs | linear in characters |
| Readings (known words) | 20 µs | trie lookup per word |
| Lattice | 15 µs | constant per word pair |
| Exact match, all metres | 100 µs | bit-parallel, pruned |
| Ranking | 30 µs | matched patterns only |
| Islah, one broken line in its poem | 2 ms | cascade over the metre's family |
| Islah, one broken line alone | 15 ms | cascade over all metres |
| Engine start-up | 20 ms | typed-array views, no parsing |

## Future: rhyme stage {#sec-future-rhyme}

After v1 (FR-ISL-06), a Stage 9 checks qafiya and radif: each reading gets a rime key (its ending as sounds, with vowel quality), the radif is the majority suffix, and faults are graded as error, warning or fine. The lexicon reserves the rime-key field now (@sec-lexicon-tsv). A rhyme list that ignores vowels pairs دل with چل, which is the error to avoid.

## Future: generated catalogue {#sec-future-generative}

The catalogue starts as legacy's enumerated list. A later version may generate metres from families and zihafat; it replaces the list only after reproducing every enumerated pattern exactly and after each addition is checked against a cited source.
