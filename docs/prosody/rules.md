# Zihaf rule specification

Status: skeleton v0.1, 6 December 2026. **Nothing here has been signed off by an expert.** Every rule is *legacy-only* or *proposed* until the prosody expert (OQ-03) reviews it.

This file is the normative source for engine behaviour (architecture document §6, "Rule families"). Every behaviour of the engine belongs to one rule here, and every rule has tests whose names contain its ID. If the engine and this file disagree, one of them is fixed in the same pull request.

## How to read and change this file

**Statuses.** These follow the lifecycle in architecture document §6:

| Status | Meaning | Who may set it |
|---|---|---|
| proposed | New in Zihaf (not in legacy), not yet reviewed | Any contributor, in a PR |
| legacy-only | Taken from the 2015 code and not yet checked against sources | Any contributor, with the legacy file and line |
| confirmed | Agrees with published sources and with the expert | Expert |
| disputed | The expert disagrees with legacy or with the proposal | Expert |
| decided | A dispute resolved, with a test that pins the decision | Expert and maintainer |

The public launch (MS-4) needs no rule *disputed*. Engine code may be built against *proposed* and *legacy-only* rules. Those rules are provisional: the code must not depend on them in a way that a status change cannot reverse.

**Entry format.** Each rule uses the fields of architecture document App. B, "Rule specification entry". The index tables below are the work list. A rule gets a full entry (like R-CRW-030 at the end) when WP-DAT-04 extracts it or when someone proposes it.

**Changing a rule.** You need a PR that changes the entry, its tests and its examples together. The behaviour diff lists every result that changes. Status changes need the expert. Model output is never a source (C-08).

**Notation.** `=` long, `-` short, `x` either. "Handbook" means Pritchett & Khaliq, *Urdu Meter: A Practical Handbook* (reference R1). Question IDs (A4, A9, …) refer to `docs/evidence/expert-questions.md`.

## Index

### R-NRM: normalisation

New in Zihaf: legacy does not normalise (LD-04). The full character table is in architecture document App. C.

| ID | Title | Status | Expert question |
|---|---|---|---|
| R-NRM-010 | Arabic yeh to Farsi yeh | proposed | – |
| R-NRM-011 | Alef maksura to Farsi yeh | proposed | – |
| R-NRM-012 | Arabic kaf to keheh | proposed | – |
| R-NRM-013 | Heh to heh goal (aspirate contexts open) | proposed | App. C [expert] |
| R-NRM-014 | Heh with yeh above to heh goal with hamza | proposed | – |
| R-NRM-015 | Teh marbuta | proposed | App. C [expert] |
| R-NRM-016 | Unify hamza on yeh | proposed | – |
| R-NRM-017 | Fold ۓ (U+06D3) to ئے for lookup | proposed | – |
| R-NRM-020 | Arabic-Indic to Urdu digits | proposed | – |
| R-NRM-030 | Remove tatweel | proposed | – |
| R-NRM-031 | Remove zero-width space, joiner, BOM | proposed | – |
| R-NRM-032 | Remove direction marks | proposed | – |
| R-NRM-033 | Remove honorific signs | proposed | – |
| R-NRM-034 | Skip honorific ligature tokens | proposed | – |
| R-NRM-040 | Diacritics become constraints at their letter | proposed | – |
| R-NRM-041 | Drop a mark that fits no reading, with a diagnostic | proposed | – |

### R-TOK: tokenisation

| ID | Title | Status | Expert question |
|---|---|---|---|
| R-TOK-010 | ZWNJ is an in-word boundary, removed from the key | proposed | – |
| R-TOK-020 | Urdu punctuation separates tokens | proposed | – |
| R-TOK-021 | ASCII punctuation, quotes and dashes separate tokens | proposed | – |
| R-TOK-030 | Digits and Latin text are not scanned (C-09) | proposed | – |
| R-TOK-031 | Drop stray non-syllabic tokens (lone ق, ھ, ں) | proposed | – |

### R-LEX: readings

| ID | Title | Status | Expert question |
|---|---|---|---|
| R-LEX-001 | Source order: exception, base, derivation, compound, noon ghunna, model | legacy-only (order); new sources proposed | – |
| R-LEX-010 | Diacritic constraints remove readings; unvowelled entries survive at a cost | proposed | – |
| R-LEX-020 | Plural and variant derivation by suffix | legacy-only | – |
| R-LEX-030 | Compound split, with a penalty | proposed | – |
| R-LEX-040 | Spelling variants as costed readings (ایک/اک, میرا/مرا, وہاں/واں) | proposed | A9 |
| R-LEX-050 | Closed lists: flexible, always long and always short monosyllables | legacy-only, handbook defaults | A6, A10 |

### R-WGT: weights

| ID | Title | Status | Expert question |
|---|---|---|---|
| R-WGT-010 | Syllable shapes to weights (`assignCode`) | legacy-only | – |
| R-WGT-020 | Final long vowel is flexible unless Arabic, or Persian ending in alif | legacy-only | A1 |
| R-WGT-030 | Final consonant cluster (دوست `=-`, never `==`) | legacy-only | – |
| R-WGT-040 | Overlong syllables | legacy-only | – |
| R-WGT-050 | Noon ghunna adds no weight; ں-final variant of a ن entry | proposed | – |
| R-WGT-060 | Do-chashmi he adds no weight | legacy-only | – |
| R-WGT-070 | Optional tashdid | proposed | – |
| R-WGT-080 | Glides (ہوئی `-x`) and silent و after خ | proposed | – |

### R-G2P: unknown words

| ID | Title | Status | Expert question |
|---|---|---|---|
| R-G2P-001 | Joint-sequence model, top five readings with costs (ADR-009) | proposed | – |
| R-G2P-900 | Legacy letter-count heuristics (parity profile only) | legacy-only | – |

### R-CRW: cross-word

| ID | Title | Status | Expert question |
|---|---|---|---|
| R-CRW-010 | Izafat after a consonant-final word | legacy-only | A4 |
| R-CRW-011 | Izafat after a vowel-final word | legacy-only | A4 |
| R-CRW-012 | Implied izafat (no zer typed), at a cost | proposed | A4, A5 |
| R-CRW-020 | Ataf | legacy-only | – |
| R-CRW-030 | Alif-wasl | legacy-only | – |
| R-CRW-040 | Arabic article | legacy-only | – |

### R-MTR: metres

| ID | Title | Status | Expert question |
|---|---|---|---|
| R-MTR-001 | Pattern as written | legacy-only | – |
| R-MTR-002 | Extra final short (per-metre flag) | legacy-only; per-metre flag proposed | OQ-04 |
| R-MTR-003 | Short at a caesura (per-metre flag) | legacy-only; per-metre flag proposed | – |
| R-MTR-004 | Both variants together | legacy-only | – |
| R-MTR-010 | No word across a caesura | legacy-only | – |
| R-MTR-020 | Hindi and zamzama: a long may be two shorts (not the eighth foot), shorts in pairs | proposed | Hindi boundary questions |
| R-MTR-030 | Rubai metre set | legacy-only | OQ-04 |
| R-MTR-040 | Catalogue sanity checks (no three shorts, no final short, …) | proposed | – |

### R-RNK: ranking

| ID | Title | Status | Expert question |
|---|---|---|---|
| R-RNK-001 | Parity: all costs zero, legacy tie order | legacy-only | – |
| R-RNK-010 | Licence costs, learned, with a floor and a ceiling | proposed | A1, A2 |
| R-RNK-020 | Reading priors | proposed | – |
| R-RNK-030 | Metre prior from frequency class | proposed | OQ-14 |
| R-RNK-040 | Result levels: fits, not sure, does not fit, not checked | proposed | – |
| R-RNK-050 | Final tie-break: cost, lexicon order, rule order | proposed | – |

### R-ISL: islah

| ID | Title | Status | Expert question |
|---|---|---|---|
| R-ISL-001 | Parity: unit-cost Levenshtein and legacy thresholds | legacy-only | OQ-05 |
| R-ISL-010 | Edit operations and prosodic costs | proposed | – |
| R-ISL-020 | Target from the poem or a pinned metre; hedge a lone line | proposed | – |
| R-ISL-030 | Report every tied minimal fix | proposed | – |
| R-ISL-040 | Typo or metre error | proposed | – |

### R-POEM: poem

| ID | Title | Status | Expert question |
|---|---|---|---|
| R-POEM-010 | Dominant metre with margin | proposed | – |
| R-POEM-020 | Rubai mixing within the family | proposed | OQ-04 |
| R-POEM-030 | Free verse: all lines from one foot | proposed | – |
| R-POEM-040 | Flexible syllables settled by column | proposed | – |

## Entries

### R-CRW-030 Alif-wasl

This is the model entry. The other entries follow its layout.

| Field | Content |
|---|---|
| Status | legacy-only |
| Profiles | both |
| Source | Legacy `taqtiWordGraft` (file and line to be cited in WP-DAT-04); handbook §2 on grafting (R1) |
| Statement | When a word ends in a consonant and the next word starts with an alif that can be dropped, the consonant may open the next word's first syllable. |
| Applies | Previous reading ends in a closed syllable; next token begins with ا that the lexicon marks droppable; not across a caesura. |
| Effect | The previous word's last `=` becomes `-`; the boundary carry state becomes *consonant carried*; the next word's first syllable starts with that consonant. The plain reading stays in the lattice. |
| Cost | Parity: 0. Improved: learned key `licence.alif_wasl`, with a floor above 0, so it never wins a tie for free. |
| Examples | دل اب: plain `= =`; grafted `- =` (both kept). Negative: no graft before a word starting with a consonant, or across a caesura. |
| Tests | To be written with WP-ENG-04; test names contain `R-CRW-030`. |

### R-MTR-010 No word across a caesura

| Field | Content |
|---|---|
| Status | legacy-only (inside a word); proposed (carried boundaries) |
| Profiles | both |
| Source | Legacy matching (four forms per metre, §3); architecture document §6 "Model"; the boundary condition below was fixed while building the reference matcher (WP-ENG-14), 6 December 2026 |
| Statement | A caesura after the first *c* syllables of a pattern needs a word boundary at syllable *c* whose carry state is plain. |
| Applies | Every pattern with caesuras. Patterns with substitutable longs (R-MTR-020) carry no caesura in the current kernel. |
| Effect | A path is rejected for that pattern if syllable *c* falls inside a reading, or at a boundary where a consonant or vowel is carried into the next word (alif-wasl, izafat, ataf), because the syllable then straddles the two words. |
| Cost | None: a hard constraint. |
| Examples | `== / =` with caesura after 2: matches when the first word is `==`; fails when the first word ends at syllable 1, or when it carries into the second (needs an expert: A4, A5). |
| Tests | `packages/engine/test/matcher.test.ts`, "R-MTR-010: no word across a caesura, and none at a carried boundary"; random cases in the ADR-007 property tests. |
