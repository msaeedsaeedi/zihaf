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
| Lattice | Directed acyclic graph. Vertices are word boundaries, each paired with a small carry state for cross-word rules; every edge is one reading of one word. |
| Pattern | One fully expanded form of a metre (for example, with an extra final short), with its caesura positions. |
| Exact match | A path whose weights equal the pattern position by position (`x`{.wt} matches both) and that puts no word across a caesura. |
| Ranking | Among matching paths, the one with the lowest total cost: a shortest-path problem [@R10]. |
| Islah | Lowest path cost plus a weighted edit distance to the pattern (@sec-islah). |

## Pipeline

::: {#fig-pipeline}
```{=latex}
\input{figures/engine-pipeline}
```

Engine pipeline. Stages 1–7 run per line; stage 7 only for lines without an exact match; stage 8 combines the lines of a poem.
:::

## Rule families {#sec-rulefamilies}

Every behaviour belongs to a numbered rule in the rule specification (`docs/prosody/rules.md`; format in `App.~\ref{app:formats}`{=latex}).

| Family | Stage | Covers |
|----|------|--------------------------|
| R-NRM | Normalisation | letter-form mapping, mark handling, NFC |
| R-TOK | Tokenisation | separators, ZWNJ, numbers |
| R-LEX | Readings | source order, diacritic constraints, plural and variant derivation, compounds |
| R-WGT | Weights | syllable shapes, overlong syllables, noon ghunna, do-chashmi he, final vowel by language |
| R-G2P | Unknown words | model inference; legacy heuristics for parity |
| R-CRW | Cross-word | izafat, ataf, alif-wasl, Arabic article |
| R-MTR | Metres | variants, caesura, Hindi/zamzama substitution, rubai set |
| R-RNK | Ranking | licence costs, tie-breaks |
| R-ISL | Islah | edit operations and costs, thresholds, diagnosis |
| R-POEM | Poem | dominant metre, rubai mixing, free verse |

**Lifecycle.** A rule is *legacy-only* (extracted from code, unchecked), *confirmed* (agrees with sources and the expert), *disputed* (expert disagrees with legacy) or *decided* (dispute resolved, with a test). Launch requires no disputed rule.

**Profiles.** The `parity` profile reproduces legacy exactly and is used against the oracle. The `improved` profile applies decided fixes and learned costs. Both run the same code.

## Stages 1–2: normalisation and tokenisation {#sec-normalise}

Input is brought to a canonical form while keeping a map from every output position back to the input, so the UI can highlight the original text.

1. Apply Unicode NFC; map Arabic letter forms to Urdu forms (`App.~\ref{app:unicode}`{=latex}).
2. Remove tatweel, direction marks and honorific signs; keep ZWNJ as an in-word boundary.
3. Detach diacritics from letters and keep them as *constraints* on letter positions (FR-TAQ-05), not as part of the lookup key.
4. Split words on whitespace and punctuation; mark digits and Latin text as not scanned. A line longer than 120 words is reported, not scanned.

Normalisation is idempotent, never fails, and its position map is monotone (property tests).

## Stage 3: word readings {#sec-readings}

Each word gets a list of readings, in the same source order as legacy (R-LEX-001):

1. **Exception**: a fixed weight override replaces all other readings.
2. **Base entries**: every homograph of the word.
3. **Plural and variant derivation**: strip a known suffix (ات, اں, وں, یں, …), find the base, apply the derivation's weight rule.
4. **Compound split**: a word that splits into two known words, with a cost penalty.
5. **Model guess**: if nothing matched, up to five guessed readings with costs; the word is flagged as unknown (@sec-g2p).

**Diacritic constraints.** A reading survives only if every typed mark appears at the same letter in the entry's vowelled form. Entries without a vowelled form survive with a cost penalty. Constraints only ever remove readings.

**Weights are precomputed.** The legacy `assignCode` logic runs at build time; the lexicon stores each reading's final weight string. Parity with legacy is checked over all entries on every lexicon build (WP-ENG-03).

## Unknown words {#sec-g2p}

Predicting the weights of an unseen word is a grapheme-to-phoneme (G2P) problem. Legacy uses hand-written letter-count rules. Zihaf uses a joint-sequence model [@R9] trained on its own lexicon.

Model
: Joint units of letters and weights (*graphones*) aligned by EM; a smoothed n-gram over them, order chosen on validation data.

Output
: Beam search; the top five readings, each with cost $\lfloor 100 \cdot (-\ln p) \rceil$.

Training
: All base entries, split 80/10/10 *by lemma*, so inflected forms of a test word never appear in training.

Budget
: Model file ≤ 300 KB brotli [Target]{.badge}.

Acceptance
: Must beat the ported legacy heuristics on top-1 accuracy (BM-ACC-04, ADR-009). The parity profile keeps the legacy heuristics.

## Stage 4: lattice and cross-word rules {#sec-lattice}

Cross-word rules change two neighbouring words together, so independent per-word lists are not enough. Each word boundary carries a small state: *plain*, *consonant carried* (the previous word gave its final consonant to this one) or *vowel carried* (an izafat or ataf vowel becomes this word's first syllable).

| Rule | When | Effect |
|-------|---------|--------------------|
| R-CRW-010 Izafat, consonant-final | word ends in a closed syllable and carries izafat | last `=`{.wt} becomes `-`{.wt} followed by `x`{.wt}: دلِ `=`{.wt} → `-x`{.wt} |
| R-CRW-011 Izafat, vowel-final | word ends in a long vowel and carries izafat | an izafat syllable `x`{.wt} is appended: شوخیِ `==`{.wt} → `=-=`{.wt} |
| R-CRW-020 Ataf | next token is و | as R-CRW-010; the conjunction adds no syllable |
| R-CRW-030 Alif-wasl | word ends in a consonant; next word starts with a droppable alif | last `=`{.wt} becomes `-`{.wt}; the consonant opens the next word |
| R-CRW-040 Arabic article | next word begins with ال in an Arabic phrase | alif silent; ل joins the previous syllable or assimilates |

Each rule is optional: it adds edges and never removes the plain reading. Exact conditions are fixed in the rule specification; this table states intent.

::: {#fig-lattice}
```{=latex}
\input{figures/engine-lattice}
```

Lattice for دل اب. The plain path gives `==`{.wt}; the alif-wasl path gives `-=`{.wt}. Both stay in the lattice.
:::

## Stage 5: matching {#sec-matcher}

### Catalogue compilation (build time) {#sec-compile}

Each metre is expanded into its patterns: as written, with an extra final short, with a short at each caesura, and both (R-MTR-001..004). Patterns are numbered, and for every syllable position the build stores *bitsets*, one bit per pattern: which patterns have a short there, which have a long, which have a caesura after it, and which end there. The 152 legacy metres give about 600 patterns, so one bitset is 19 machine words; at 300 metres, 38. All masks together stay under 30 KB.

### Exact matching

All patterns are tested in one pass. Each lattice state holds the bitset of patterns still consistent with some path that reaches it.

::: {.steps title="Bit-parallel matching of all metres"}
1. Give the start state the full bitset: every pattern is alive.
2. Visit states in topological order; skip states whose bitset is empty.
3. For each reading leaving the state, take a copy of the bitset and, syllable by syllable, keep only patterns with that weight at that position; inside a word, also drop patterns with a caesura there. Stop early if the copy becomes empty.
4. Merge (bitwise OR) the surviving copy into the state where the reading ends.
5. At the end of the line, the patterns alive and ending at that length are the matches.
:::

**Why merging is exact.** A bit at a state means "some path to here fits this pattern so far". That property is closed under union over incoming paths, so OR-ing loses nothing, and no combination of readings is ever enumerated. Legacy's per-metre tree of combinations disappears.

**Cost.** At most (words × carry states × positions) states, each relaxing a few readings at one bitset operation per syllable: a few hundred thousand word operations for a ten-word line, far fewer in practice because empty bitsets are pruned. The kernel counts states, edges and word operations; CI gates on these counts (`\S\ref{sec:work-counters}`{=latex}).

**Feet and paths.** For each matched pattern, a backward pass over the same states recovers the cheapest path (@sec-ranking) and aligns the feet with its syllables.

### Hindi and zamzama metres

In these metres a long may be replaced by two shorts, so lengths vary and position masks do not apply. Each such metre is compiled to a Glushkov automaton (one state per pattern position) and simulated with state bitsets [@R6; @R7]; the same OR-merge argument holds. The 11 metres fit in 11 machine words and run as a second track in the same traversal.

## Stage 6: ranking {#sec-ranking}

A line often fits its metre through several readings; ranking chooses the most natural one.

Parity
: All costs zero; ties broken in legacy order.

Improved
: Each licence costs its negative log relative frequency in classical usage, learned from metre-labelled public-domain verse.

::: {.steps title="Learning licence costs (expectation–maximisation)"}
1. Start from lines with a known metre (Ghalib, labelled from Pritchett [@R2]; later the golden corpus) and equal costs.
2. For each line, keep only paths matching the known metre and weight them by current costs; count how often each licence is used.
3. Set each licence's cost from its smoothed relative frequency, rounded to an integer.
4. Repeat until costs stop changing; the result is a reviewed data file, like any other data change.
:::

Final tie-break: total cost, then lexicon order, then rule order. Costs learned from classical verse may disfavour modern usage (RSK-08); smoothing and a cost ceiling limit this.

## Stage 7: islah {#sec-islah}

Islah is a cascade, so the expensive step sees only a few candidates.

1. **Length filter.** Drop patterns whose length differs from every lattice path by more than the edit budget (default 3).
2. **Approximate pass.** The matcher is extended with one bitset layer per error count, in the style of Wu and Manber [@R5]: from layer $j$, a substitution, an extra syllable or a missing syllable moves to layer $j{+}1$. One traversal gives each pattern's minimum error count.
3. **Weighted alignment.** For each surviving pattern, a dynamic program finds the cheapest alignment with prosodic costs: a mismatch on a flexible syllable is cheap, one a licence could explain is cheaper than one nothing explains, insertions and deletions are expensive. Each operation records its word, syllable and rule IDs.
4. **Diagnosis.** Operations are grouped by word and turned into messages (@sec-explanations).

The parity profile uses legacy's unit-cost Levenshtein and thresholds instead, so oracle comparisons are like for like.

## Stage 8: the poem {#sec-poem-decoding}

1. For each line and each metre (or the whole rubai family), score 0 for an exact match, otherwise the capped islah cost.
2. The dominant metre minimises the total score; its margin over the runner-up is reported as confidence.
3. Lines that do not match it are diagnosed against it alone. "Nearest metres: A, B, C" becomes "line 7, word 3: one short syllable too many" (FR-ISL-04).
4. If no fixed-length metre dominates, test for free verse: all lines built from the same foot.

## Repair suggestions {#sec-repair}

The build also writes an index from weight strings to lexicon words, ordered by corpus frequency. When a diagnosis says a word should weigh `=-=`{.wt}, candidates come from one index lookup, and each candidate line is rescanned to confirm it fits in context. Suggestions are part of the islah result only; there is no separate word-search feature.

## Explanations {#sec-explanations}

Explanations are generated from rule IDs, never written per case. Each rule has a message template in Urdu and English with parameters for the word and the weights before and after. A diagnosis combines the edit ("a long syllable where the metre needs a short"), the word, and the messages of the rules on the edges involved. Templates are data files reviewed by the expert (QR-12).

## Determinism and errors {#sec-determinism}

- All costs are integers; no floating point reaches the output.
- Every output list has a documented sort key.
- The engine never throws on user input. Problems become diagnostics with stable codes (empty input, line too long, unknown word, non-Urdu text, number skipped, no match).
- The configuration (profile, islah budget, readings per word, metre groups) is a versioned object whose hash is part of every result.

## Performance budget

Per stage, one ten-word line in Bun. All values [Target]{.badge}; replaced by measured baselines after WP-QA-02.

| Stage | Median | Basis |
|--------------------------|----------:|---------------------------------------|
| Normalise and tokenise | 10 µs | linear in characters |
| Readings (known words) | 20 µs | trie lookup per word |
| Lattice | 15 µs | constant per word pair |
| Exact match, all metres | 100 µs | bit-parallel, pruned |
| Ranking | 30 µs | matched patterns only |
| Islah, one broken line | 1 ms | cascade |
| Engine start-up | 20 ms | typed-array views, no parsing |

## Future: generated catalogue {#sec-future-generative}

The catalogue starts as legacy's enumerated list. A later version may generate metres from families and zihafat; it replaces the list only after reproducing every enumerated pattern exactly and after expert review of the additions.
