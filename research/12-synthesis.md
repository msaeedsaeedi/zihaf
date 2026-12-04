# Research phase 10: synthesis (R7)

Status: draft, 2026-12-04. This turns notes 04–11 into a list of changes to `docs/`, ready for the architecture review. It supersedes the "changes" lists at the ends of 04, 07 and 09, which stay as the evidence.

**Ground rules for this list:**
- **No new ADRs.** Everything here either amends an existing ADR, changes a requirement, or changes a chapter. The few real decisions are constraints (C-xx), not ADRs.
- **Every change has a status:**
  - *ready*: the evidence is enough to write it into the docs now;
  - *expert*: waits for an answer in note 11 (question number given);
  - *measure*: waits for a measurement (R5, or a benchmark).
- Nothing here is merged. The branch stays open until the research is complete; the doc changes are made after that, chapter by chapter.

## 1. What the research says, in five lines

1. **The design is mostly right.** Lattice, bit-parallel matching, learned costs, weighted islah and poem-level metre choice are what the best work elsewhere does (Tiryaki), or more.
2. **Metre naming on clean, common lines is solved** by every tool we tried (UPMVM ~94%; Rekhta, arooz.org and Aruuz-Nigar 21–23 of 25). Our gains are elsewhere.
3. **The biggest levers are the lexicon and choosing each word's reading.** In Ghalib, 76% of the lines Aruuz-Nigar can't scan contain a word missing from the lexicon (R5). Flat reading priors cost Tiryaki 49 points of full-line accuracy, more than any other change.
4. **The biggest failure of existing tools is accepting what is broken:** 3–10 of 15 broken lines and 1–4 of 5 non-verse inputs, mostly through rare metres, unnamed foot sequences or the Hindi family.
5. **Islah needs the target metre settled first** (from the poem, or pinned by the user). Measured against a metre guessed from one line, the diagnosis is usually wrong (arooz.org, R4c).

## 2. Constraints to add (chapter 4, §Constraints)

| ID | Constraint | From | Status |
|---|---|---|---|
| C-08 | No LLMs or other generative models in the engine or its data path. Learned statistics are allowed when compiled to fixed integer tables. No model output becomes shipped data, gold labels or a suggestion without a deterministic check and review. | D1 | ready |
| C-09 | Input is Urdu script. Latin tokens and digits produce diagnostics, never weights. (Devanagari stays FR-TAQ-11, Later.) | D4, R4 | ready |

Scope cuts go into ADR-023's list of what is out of scope, not into new ADRs: no Roman input (D4), no index of known or published lines (D5), no social features, challenges or gamification (D6).

## 3. Engine (chapter 6)

| # | Change | Stage | Evidence | Status |
|---|---|---|---|---|
| E1 | **Normalisation additions:** split a joined word when its two halves are lexicon words (offered as a lattice option); tolerate a misplaced zer; treat ۓ (U+06D3) and ئے as the same spelling at lookup; drop stray marks such as the qit'a ق; Latin and digits → diagnostics (C-09). | 1–2 | R4: ہےکس and زیِر broke clean lines in all three tools; R5: 166 ۓ tokens missed the lexicon | ready |
| E2 | **Input limits and a work budget.** Cap words per line and lines per request; when the budget runs out, return a diagnostic, never an out-of-memory error. | 1, all | Aruuz-Nigar's blow-up crashed the machine (06 lesson 9) | ready |
| E3 | **Reading priors.** Each homograph reading and each guessed reading gets a learned cost, like a licence. | 3, 6 | Tiryaki: flat priors 77.6 → 28.4 (09 §1) | ready (folded into ADR-008) |
| E4 | **Closed lists as reviewed data:** flexible monosyllables, always-long and always-short words, the final-cluster rule (دوست `= -`), optional tashdid, spelling variants as costed readings (ایک/اک, میرا/مرا, وہاں/واں), glides (ہوئی، گئی، آئیے), silent و after خ, an exceptions table. | 3 | Pritchett [2.1–2.4, 4.1–4.2]; Abbas & Asif; UPMVM; tools disagree on variants (R4) | expert (A6, A9, A10) |
| E5 | **Implied izafat:** between a noun and a following adjective or noun, at a cost, when no zer is typed. Alif-wasl gets a non-zero cost. | 4 | B13 fails or changes metre in every tool; Pritchett: grafting "less than half the time" | expert (A4, A5) |
| E6 | **Metre families.** Identical or near-identical patterns (one pattern under two names, final-foot variants, free foot swaps, Pritchett's five pairs) form one family, shown with all names, most common first. Choosing within a family is never an error. | 5, catalogue | Kurt & Kara's only errors; UPMVM's sub-metre confusion; Rekhta vs. arooz names for `21212222121222` | ready (naming: expert B2, B3) |
| E7 | **Catalogue sanity checks at build time:** no three shorts in a row, lines end long, the Hindi pair rule, rubai first two and last syllables long. Also used to prune repairs. **The extra final short is a per-metre flag**, not global: forbidden in ہزج مثمن سالم; the caesura short only in 8 metres. | 5 | Pritchett [3.2, 6, 6.1, 7]; Abbas & Asif | ready (other exceptions: expert A7) |
| E8 | **Hindi metre spec:** Pritchett's eight-foot model as the automaton's specification, with positive tests (Mir) **and negative tests** (prose must not pass). A single line in Hindi metre gets a hedge ("one line proves little"). | 5 | All three R4 tools fail Mir; Rekhta passes prose as Hindi metre; urdubahr.com, built on Pritchett's model, matches 108/108 syllables of a Mir ghazal (13) | expert (B1) |
| E9 | **Metre prior.** Each metre carries a frequency class (common, occasional, rare) that enters the cost. A line that fits only a rare metre gets "not sure", not "fits". | 6, 8 | Rare metres absorb broken lines in every tool; arooz.org's hedge works (R4c) | ready (classes: expert B4) |
| E10 | **Conditioned licence costs:** by word origin, by position (line end, caesura, mid-line) and for function words. Keep the conditions few. | 6 | Tiryaki (per word class); Pritchett [2.2]; Abbas & Asif (origin changes pronunciation) | expert (A1) |
| E11 | **Learning protocol:** learn licence costs and reading priors only on lines that fit exactly; keep islah edit costs fixed and out of learning; minimum cost per licence; consider lexically scaled MaxEnt or the LP method instead of rounding EM. | 6 | Tiryaki's one-stage collapse; 07 §7 | ready (folded into ADR-008) |
| E12 | **Self-training** on public-domain diwans, with the four safeguards (clear dominant metre, drop near-tied lines, cost floors, a hand-checked set that includes broken lines), **and only on lines whose words all come from the lexicon**. Ghalib alone gives 526 such forced lines: enough for licence costs, not for per-word priors, so add more diwans first. | 6 | R5 (06) | ready (measured) |
| E13 | **Typo vs. metre error:** a channel cost over dot-group confusions, joined/split words and missing madd/hamza. Unknown word with a cheap neighbour that scans → "probably a typo of X". Rare valid word with a common neighbour → report both. Never auto-correct. | 7 | 07 §5; R4 noise lines | ready |
| E14 | **Checking mode** chosen by the user: *a classical text* (prefer the typo explanation) or *my own verse* (prefer the metre explanation). No line index (D5), so the user says which. | 7 | Pritchett [7] | expert (C2) |
| E15 | **Honest localisation:** report the set of minimal fixes and their places when several exist; never a single "broken word" when the choice is a tie. | 7 | 04 §2.2; Aruuz-Nigar's 2–8-way ties | ready |
| E16 | **Target metre first.** Islah diagnoses against the poem's metre (Stage 8) or the user's pinned metre. A single line with no context gets a hedged diagnosis. | 7, 8 | arooz.org: nearest metre wrong for 9 of 10 broken lines | ready |
| E17 | **Column voting** for flexible syllables after the poem's metre is chosen. Confidence depends on the number of lines (two lines may be ambiguous; eight are usually enough). | 8 | Pritchett [7] | ready |
| E18 | **Repairs beyond one-word swaps:** closed-class swaps (اک/ایک, پہ/پر, نہ/نہیں, مجھ/مجھے), block reordering in a small window, deterministic k-best. Synonym swaps wait for a synonym list we may ship. | repair | 04 §2.3, 07 §6; B04 and B14 | ready (which kinds to show: expert C3) |
| E19 | **Explanation order** follows the teacher's checklist: grafting, tashdid, izafat, irregular words, misspelling, ن/ں, و/ی/ے. | explanations | Pritchett [7] | expert (C1) |
| E20 | **Rhyme stage (Stage 9), after v1:** rime key per reading, radif by majority suffix, graded faults. | 9 | 07 §2–4 | expert (Part 2), D2 |

**Unchanged and confirmed:** the lattice; optional rules as alternative arcs, never whole-line copies; flexibles matched, never expanded (ADR-007); diacritics as constraints (FR-TAQ-05); weighted alignment instead of unit-cost edit distance.

## 4. Data (chapter 7)

| # | Change | Evidence | Status |
|---|---|---|---|
| DA1 | Lexicon rows gain an **origin** label, imported from the legacy `Language` column (about 70% of entries have one; the rest stay blank, not guessed). | lexicon stats (06) | ready |
| DA2 | Lexicon rows gain a **reading prior** (integer cost), written by the learning step. | E3 | ready |
| DA3 | Lexicon format **reserves a rime-key field** now, filled when the rhyme stage is built. Changing the format later costs more. | 07 §3 | ready |
| DA4 | Metre catalogue gains **frequency class**, **family ID** and **alternative names**. | E6, E9 | ready |
| DA5 | **Corpora:** Ghalib's diwan from Urdu Wikisource as a separate CC BY-SA data set with attribution per page. It serves as the self-training input and the R5 corpus. | 08 | ready |
| DA6 | **Test sets:** a trusted broken set = lines every engine rejects, plus a sample a person checked. The R4 set is corrected once the expert answers C4. **Gold by construction:** the 880 forced lines from clear Ghalib poems (526 with every word in the lexicon) become a full-line accuracy test set.  **Expert-made gold:** the 24 exercise ghazals of Pritchett & Khaliq with their answer key (226 lines; urdubahr.com fits 225), if Pritchett gives permission (OQ-08). | R4, R5, 13 | ready (broken set: expert C4) |
| DA7 | **Lexicon coverage pack:** the 1,133 spellings Ghalib's diwan sends to heuristics (mostly inflected verbs such as چاہیے، سمجھتے، رکھتا, and ں spellings such as خوں، جاں، امتحاں), generated as candidates and reviewed by a person. Plus a rule that accepts final ں for a lexicon word ending in ن, with the noon-ghunna weight. | R5: 76% of lines that fit no metre contain a guessed word | ready |

These are amendments to **ADR-006** (lexicon format: origin, prior, reserved rime key) and **ADR-008** (see §7).

## 5. Interfaces and the web app (chapter 8, WP-WEB)

| # | Change | Evidence | Status |
|---|---|---|---|
| U1 | **"What are you scanning":** form (ghazal, nazm, free verse), checking mode (E14), optional pinned metre; Auto by default. | 10 §4, E16 | ready |
| U2 | **Result levels:** fits / not sure (rare metre only, or close readings) / does not fit / not checked (with a reason). Show the margin and the close alternatives. | 04 §2.5, §3; arooz.org; E9 | ready (wording: expert E1) |
| U3 | **Taqti grid:** words over syllable cells, foot bands, dotted flexible cells, red breaks, empty cells for missing syllables. Each cell explains its weight on hover or tap, and a tap lets the user pick another reading (FR-TAQ-06). On the broken word: the rules behind its weight and the repairs that fit. | 10 §2, FR-ISL-03/05 | ready |
| U4 | "Where it breaks" as the default for poems; `= -` / `2 1` notation switch (which: expert E2). | 10 §4 | ready |
| U5 | A **diacritics bar** by the input (zer, izafat, tashdid, khari zabar…), and a hint on ambiguous words: "add a mark to choose". | Tiryaki +13 points from vowelled text; arooz.org | ready |
| U6 | Examples in the same metre on results and metre pages, only from corpora we may ship. | 10 §4 | ready |

## 6. Requirements and verification (chapters 4 and 11)

| # | Change | Status |
|---|---|---|
| R-a | FR-TAQ-01: "return every matching metre" becomes "return matching metres ranked by cost, with the metre prior and a confidence". | ready |
| R-b | FR-TAQ-09 (Hindi and zamzama): raise from *Should* to **Must** (D7). Every tool fails it, so it is where Zihaf can be clearly better. Acceptance gains negative tests: prose must not pass (E8). | ready (decided) |
| R-c | New FR-ISL-07 (*Should*): tell a probable typo from a metre error (E13). | ready |
| R-d | FR-ISL-05: suggestions also include closed-class swaps and reordering (E18). | ready |
| R-e | New benchmarks for **over-acceptance:** share of broken lines accepted, and of non-verse accepted. Baselines from R4: arooz.org 3/15 and 1/5, Rekhta 10/15 and 4/5, Aruuz-Nigar 7/15 and 2/5. Target: at or below arooz.org. | ready |
| R-f | New **noise benchmark:** the test lines with realistic web noise (joined words, Arabic letters, ZWNJ, misplaced marks). | ready |
| R-g | Score metre identification **by family** (E6), and split ranking data **by poet**. | ready |
| R-h | **Differential testing** against the legacy oracle and Aruuz-Nigar run locally as a black box (GPL-3.0: never imported). Web tools are not part of CI (C-07). | ready |

A note on C-07 ("no automated querying of proprietary services"): the R4 runs of Rekhta and arooz.org were a one-off research measurement, made after you checked their terms. C-07 stays as it is for the product and for CI.

## 7. ADRs: amend, don't add

| ADR | Amendment |
|---|---|
| ADR-006 (binary trie lexicon) | Rows carry origin and a reading prior; a reserved rime-key field (DA1–DA3). |
| ADR-007 (bit-parallel matcher) | No change. Confirmed by Abbas & Asif and by the Aruuz-Nigar blow-up. |
| ADR-008 (learned licence costs) | Widen from "licence costs" to **ranking costs**: licence costs, reading priors (E3) and a metre prior (E9), optionally conditioned on origin and position (E10). Add the learning protocol (E11) and, after R5, self-training (E12). The *Pending* condition stays (beat legacy on BM-ACC-03; expert reviews a sample). |
| ADR-009 (joint-sequence G2P) | No change. Guessed readings get a reading prior like any other (E3). |
| ADR-023 (focused v1) | Add D4–D6 to the list of what is out of scope. |

## 8. What is waiting

- **An expert** (OQ-03). Meanwhile, note 11 carries Pritchett & Khaliq's answers as provisional defaults (A7–A10, B1, B3, B4, C1, C2 in part); the rest is marked *needs an expert*.
- **The expert's questions:** questions A1, A4–A10, B1–B4, C1–C4 and E1–E2 in note 11 decide E4, E5, E8–E10, E14, E18, E19, DA6 and the wording in U2 and U4. Until then the ready items can go ahead; the expert items get default values marked *provisional*.
- ~~R5~~ done (06): self-training is feasible but small (E12); gold by construction gives 880 lines (DA6).
- **DSAL** permission for Platts, if we want rime keys and origins from it (08). Optional.
- **Open budget question:** a word-bigram table for ranking repairs is ~200–400 KB. Ship it as a lazy download, or not at all (07 §6)?

## 9. Considered and not adopted

- LLMs or neural models anywhere in the engine or data path, including as labelers or teachers (D1).
- Roman input, a published-line index, social features (D4–D6).
- Unit-cost Levenshtein for islah (the cause of the ties in Aruuz-Nigar and Chandojñānam).
- Expanding flexible syllables into all combinations (UPMVM, and the likely cause of Aruuz-Nigar's blow-up).
- Assembling metres from free foot sequences for a "fits" verdict (Rekhta's over-acceptance). Free verse stays a separate, explicit form (FR-TAQ-10).
- Evaluating islah by agreement with one ustad's correction (04 §6). Experts *rate* instead.
