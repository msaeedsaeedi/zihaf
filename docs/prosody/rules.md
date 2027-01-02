# Zihaf rule specification

Status: v0.8, 17 December 2026 (WP-DAT-04; WP-ENG-01, WP-DAT-03 and WP-ENG-03 tests linked). The first rules are settled from published sources (ADR-036, WP-QA-07); `docs/evidence/prosody-answers.md` has each citation. The questions of parts A to C are answered there (#183). Every other rule is *legacy-only* or *proposed* until a cited source settles it.

This file is the normative source for engine behaviour (architecture document §6, "Rule families"). Every behaviour of the engine belongs to one rule here, and every rule has tests whose names contain its ID. If the engine and this file disagree, one of them is fixed in the same pull request.

## How to read and change this file

**Statuses.** These follow the lifecycle in architecture document §6:

| Status | Meaning | Who may set it |
|---|---|---|
| proposed | New in Zihaf (not in legacy), not yet reviewed | Any contributor, in a PR |
| legacy-only | Taken from the 2015 code and not yet checked against sources | Any contributor, with the legacy file and line |
| confirmed | A cited published source agrees (ADR-036) | Maintainer, in a PR with the citation |
| disputed | Cited sources disagree with each other, with legacy or with the proposal | Maintainer, in a PR with the citations |
| decided | A dispute resolved, with the reason and a test that pins the decision | Maintainer |
| superseded | Another rule does its work now; the entry stays, as IDs are not reused | Maintainer |

The public launch (MS-4) needs no rule *disputed*. Engine code may be built against *proposed* and *legacy-only* rules. Those rules are provisional: the code must not depend on them in a way that a status change cannot reverse.

**Entry format.** Each rule uses the fields of architecture document App. B, "Rule specification entry". The index tables below are the work list. Every rule the engine implements in MS-1 or MS-2 (WP-ENG-01 to -06 and -12) has a full entry under [Entries](#entries). The other rules get one when their work package starts.

**Sources.** Legacy citations are `file:line` in `Aruuz.Website/Models/` at upstream commit `058fcd6`, the commit the oracle runs (`tools/oracle/`). A rule that is new in Zihaf cites the section of the architecture document or the ADR that introduced it, and the handbook where it applies. Model output is never a source (C-08).

**Examples.** Examples marked *(oracle)* were run through `bun run --cwd tools/oracle run fuzzy 8` (`aruuz@058fcd6+driver@2`) on 6 December 2026. That mode prints the reading chosen for the nearest metre, so a flexible `x` shows as the `=` or `-` it was resolved to. Other examples follow from the cited code.

**Changing a rule.** You need a PR that changes the entry, its tests and its examples together. The behaviour diff lists every result that changes. Status changes need a cited source.

**Notation.** `=` long, `-` short, `x` either. "Handbook" means Pritchett & Khaliq, *Urdu Meter: A Practical Handbook* (reference R1), "Faruqi" his chapters of *Dars-e-Balaghat* (R54), "Thiesen" his *Manual of Classical Persian Prosody* (R53). Question IDs (A4, B1, …) refer to `docs/evidence/expert-questions.md`; their answers are in `docs/evidence/prosody-answers.md`. "Parity" and "improved" are the two engine profiles (ADR-008).

## Index

### R-NRM: normalisation

Legacy cleans a few characters but does not unify letter forms. The full character table is in the Unicode appendix of the architecture document.

| ID | Title | Status | Source | Question |
|---|---|---|---|---|
| R-NRM-010 | Arabic yeh to Farsi yeh | proposed | Unicode appendix | – |
| R-NRM-011 | Alef maksura to Farsi yeh | proposed | Unicode appendix | – |
| R-NRM-012 | Arabic kaf to keheh | proposed | Unicode appendix | – |
| R-NRM-013 | Heh to heh goal (the letter alone cannot show aspiration) | confirmed; a typed ه also read as ھ (improved, switch `hehAspirate`) | Unicode appendix; handbook §1.2; Thiesen §274; Platts §1 | – |
| R-NRM-014 | Heh with yeh above to heh goal with hamza | proposed | Unicode appendix; legacy decomposes ۂ, `HelperClasses.cs:572` | – |
| R-NRM-015 | Teh marbuta, sounded ت | confirmed | Unicode appendix; Platts §1; handbook §4.4 | – |
| R-NRM-016 | Unify hamza on yeh | proposed | Unicode appendix; legacy rewrites final ئ, `HelperClasses.cs:564` | – |
| R-NRM-017 | Fold ۓ (U+06D3) to ئے for lookup | proposed | Unicode appendix | – |
| R-NRM-018 | Alif with madda to آ | legacy-only | `HelperClasses.cs:571` | – |
| R-NRM-020 | Arabic-Indic to Urdu digits | proposed | Unicode appendix | – |
| R-NRM-030 | Remove tatweel | proposed | Unicode appendix | – |
| R-NRM-031 | Remove zero-width space, joiner, BOM | legacy-only | `HelperClasses.cs:546` | – |
| R-NRM-032 | Remove direction marks | proposed | Unicode appendix | – |
| R-NRM-033 | Remove honorific signs | proposed | Unicode appendix; legacy removes some, `HelperClasses.cs:546` | – |
| R-NRM-034 | Skip honorific ligature tokens | legacy-only | `HelperClasses.cs:546`, `:556` | – |
| R-NRM-040 | Diacritics become constraints at their letter | proposed | §6 "Normaliser"; legacy strips 11 marks, `HelperClasses.cs:520–538` | – |
| R-NRM-041 | Drop a mark that fits no reading, with a diagnostic | built (improved) | §6 "Normaliser" | – |
| R-NRM-900 | Legacy line cleaning (parity profile) | legacy-only | `HelperClasses.cs:544–576` | – |

### R-TOK: tokenisation

| ID | Title | Status | Source | Question |
|---|---|---|---|---|
| R-TOK-010 | ZWNJ is an in-word boundary, removed from the key | proposed | Unicode appendix; legacy deletes it, `HelperClasses.cs:546` | – |
| R-TOK-020 | Urdu punctuation separates tokens | proposed | Unicode appendix; legacy deletes it, `HelperClasses.cs:546` | – |
| R-TOK-021 | ASCII punctuation, quotes and dashes separate tokens | proposed | Unicode appendix; legacy deletes most and splits on `,` and space, `HelperClasses.cs:546–551` | – |
| R-TOK-030 | Digits and Latin text are not scanned (C-09) | proposed | §4 C-09 | – |
| R-TOK-031 | Drop stray non-syllabic tokens (lone ق, ھ, ں) | proposed | §6 "Tokeniser"; legacy drops only empty tokens, `HelperClasses.cs:555–557` | – |
| R-TOK-040 | Line budget: more than 120 words is reported, not scanned | proposed | §6 "Stages 1–2", step 4 | – |

### R-LEX: readings

| ID | Title | Status | Source | Question |
|---|---|---|---|---|
| R-LEX-001 | Source order: exception, base, derivation, compound, noon ghunna, model | legacy-only (order); new sources proposed | `Scansion.cs:1663–1837`, `:1839–3146`, `:3619–3735` | – |
| R-LEX-010 | Diacritic constraints remove readings; unvowelled entries survive at a cost | built (improved, switch `typedMarks`) | §6 "Readings"; legacy ignores diacritics in lookup, `Scansion.cs:1671` | – |
| R-LEX-020 | Plural and variant derivation by suffix | legacy-only (parity); costed in improved, cost proposed | `Scansion.cs:1517–1662`, `:1871–3146`, `:3165–3182` | – |
| R-LEX-025 | Inflected forms in ـے and ـی, from the base in ـا or silent ـہ | proposed; built (improved) | Platts §39, §45, §161 [@R55] | – |
| R-LEX-026 | Verb forms from the root of an infinitive in ـنا | proposed; built (improved) | Platts §165–166, §174–178, §183–184 [@R55] | – |
| R-LEX-030 | Compound split, with a penalty | legacy-only (split); built in improved, penalty proposed | `Scansion.cs:3183–3260`, called `:3690–3692` | – |
| R-LEX-040 | Spelling variants as costed readings (ایک/اک, میرا/مرا) | decided; built (improved, switch `spellingVariants`) | Handbook §2.4, §7; Thiesen §312, §317; §6 "Readings" | A6 |
| R-LEX-050 | Closed lists: flexible, always long and always short monosyllables | legacy-only (parity); lists decided and built (improved, switch `flexLists`) | `Scansion.cs:682–697`; handbook §2.1; Thiesen §293, §295 | A10 |
| R-LEX-060 | Three-letter words in final alif get an extra reading | legacy-only | `Scansion.cs:1846–1870` | A9 |
| R-LEX-070 | A weight the user gives a word | proposed; built (improved) | FR-TAQ-06; #142 | – |

### R-WGT: weights

| ID | Title | Status | Source | Question |
|---|---|---|---|---|
| R-WGT-010 | Syllable shapes to weights (`assignCode`) | legacy-only | `Scansion.cs:409–456`, `:668–1516` | – |
| R-WGT-020 | Final long vowel is flexible unless Arabic, or Persian ending in alif | legacy-only (parity); decided (improved): a cost by origin, not a ban; built (switch `loanFinalShort`, off by default, #33) | `Scansion.cs:457–518`, `:3677–3687`; Thiesen §298–301; handbook §2.2; Faruqi 6.18.1.3 | A1 |
| R-WGT-030 | Final consonant cluster (دوست `=-`, never `==`) | confirmed (legacy has no general rule); built where the lexicon marks the cluster (improved, switch `finalCluster`) | Handbook §4.2; Thiesen §39; Faruqi 6.18.2.5 | A9 |
| R-WGT-040 | Overlong syllables | legacy-only | `Scansion.cs:444–451`, `:698–1516` | A9 |
| R-WGT-050 | Noon ghunna adds no weight; ں-final variant of a ن entry | legacy-only (ں, and ن with jazm); variant proposed; misread نْ corrected (improved), confirmed | `Scansion.cs:413–414`, `:521–667`, `:1884–1920`; handbook §1.2 | – |
| R-WGT-060 | Do-chashmi he adds no weight | legacy-only | `Scansion.cs:413–414`, `:3647` | – |
| R-WGT-070 | Optional tashdid | legacy-only (always doubled, unknown words); optional confirmed; built (improved) | `Scansion.cs:3261–3305`, `:3647`; handbook §2.4, §7 | A6, C1 |
| R-WGT-080 | Glides (ہوئی `-x`) and silent و after خ | confirmed; built for guessed words | Handbook §4.2–4.3; Faruqi 6.18.2.3; Thiesen §305 | A9 |
| R-WGT-090 | The letters under each weight | proposed; built | The lexicon's `syllables` column; R-WGT-010 | – |
| R-WGT-091 | Letters shared out by the weights alone, marked as such | proposed; built | R-WGT-090's letter counts; the maintainer's decision, 17 Dec 2026 | – |

### R-G2P: unknown words

| ID | Title | Status | Source | Question |
|---|---|---|---|---|
| R-G2P-001 | Joint-sequence model, top five readings with costs | proposed; built | ADR-009 | – |
| R-G2P-900 | Legacy letter-count heuristics (parity profile only) | legacy-only | `Scansion.cs:3641–3689`, `:668–1516` | – |
| R-G2P-910 | Last resort `---` (parity profile only) | legacy-only | `Scansion.cs:3690–3724` | – |

### R-CRW: cross-word

| ID | Title | Status | Source | Question |
|---|---|---|---|---|
| R-CRW-010 | Izafat after a consonant-final word | legacy-only (parity); improved conditions proposed | `Scansion.cs:253–264`, `:3822–3890` | – |
| R-CRW-011 | Izafat after a vowel-final word | legacy-only (parity); improved conditions proposed | `Scansion.cs:3840–3862` | – |
| R-CRW-012 | Implied izafat (no zer typed), at a cost | confirmed; built (improved, switch `impliedIzafat`); cost and limits provisional | §6 "Cross-word"; handbook §3.2, §7; Faruqi ch. 10; Platts §§37, 43, 155, 244–247 | A5 |
| R-CRW-013 | A doubled last consonant before izafat and و | confirmed; built (improved) | Thiesen §110; Platts pp. 63, 110, 1007; handbook §3.2 | – |
| R-CRW-020 | Ataf | legacy-only (parity); improved conditions proposed | `Scansion.cs:266–284`, `:3894–3967` | – |
| R-CRW-030 | Alif-wasl | confirmed; cost provisional (A4) | `Scansion.cs:3971–4002`, `:370–399`; handbook §3.1; Faruqi 6.18.1.5; Thiesen §287 | A4 |
| R-CRW-040 | Arabic article | legacy-only (parity); improved conditions proposed | `Scansion.cs:3749–3817` | – |

### R-MTR: metres

| ID | Title | Status | Source | Question |
|---|---|---|---|---|
| R-MTR-001 | Pattern as written | legacy-only | `codeTree.cs:279–316`, `:524–531` | – |
| R-MTR-002 | Extra final short (per-metre flag) | confirmed; decided for ہزج مثمن سالم, which has none | `codeTree.cs:270`, `:317–355`; Faruqi 6.18.2.6; handbook §6.1; Thiesen §41, §187 | A7 |
| R-MTR-003 | Short at a caesura (per-metre flag) | confirmed | `codeTree.cs:272`, `:395–433`; handbook §6.1; Thiesen §187 | A7 |
| R-MTR-004 | Both variants together | legacy-only | `codeTree.cs:271`, `:356–394` | – |
| R-MTR-010 | No word across a caesura | legacy-only (partial); proposed (full); decided for a carried izafat: at a cost, not built (#205) | `codeTree.cs:533–550`; Hasrat Mohani §25 | A3, A4 |
| R-MTR-020 | Hindi and zamzama: a long may be two shorts | legacy-only (state machines); catalogue patterns confirmed (improved) | `StateMachine.cs:9–23`, `patternTree.cs:18–454`, `codeTree.cs:140–183`; handbook §6.2; Thiesen §323 | B1 |
| R-MTR-030 | Rubai metre set | confirmed | `Meters.cs:12`, `:419`, `:512`; Faruqi 6.21; handbook §6.3; Thiesen §256 | A8 |
| R-MTR-040 | Catalogue sanity checks (no three shorts, no final short, …) | proposed | §7 "Catalogue" | B2 |
| R-MTR-050 | Common metres first; rare metres marked | legacy-only (the usage flag, parity); decided (the handbook's classes, improved) | `codeTree.cs:70–86`, `Meters.cs:21`, `Scansion.cs:4283–4297`; handbook §6.1 | B4, OQ-14 |
| R-MTR-060 | Feet over the syllables of a match | proposed; built (regular, rubai) | `data/catalogue/feet.tsv`, `metres.tsv`; FR-TAQ-03 | – |
| R-MTR-070 | The weights each word gives in a match | proposed; built | FR-TAQ-02; App. A | – |

### R-RNK: ranking

| ID | Title | Status | Source | Question |
|---|---|---|---|---|
| R-RNK-001 | Parity: all costs zero, legacy result order | legacy-only | `Scansion.cs:4232–4725`, `codeTree.cs:24–64`, `:812–915` | – |
| R-RNK-010 | Licence costs, learned, with a floor and a ceiling | proposed; built (cross-poet costs) | ADR-008; §6 "Ranking" | A1, A2 |
| R-RNK-020 | Reading priors | proposed, not built (#33) | §6 "Ranking" | – |
| R-RNK-030 | Metre prior from frequency class | proposed; built | §6 "Ranking" | B4, OQ-14 |
| R-RNK-040 | Result levels: fits, not sure, does not fit, not checked | proposed | §6 "Ranking"; App. A | E1 |
| R-RNK-050 | Final tie-break: cost, lexicon order, rule order | proposed | §6 "Model"; `packages/engine/src/kernel/model.ts` | – |
| R-RNK-060 | A pinned metre: each line checked against its family | proposed; built | FR-ISL-04; App. C | – |
| R-RNK-061 | A bahr the user gives, as feet | proposed; built (improved) | FR-ISL-04; #142 | – |

### R-ISL: islah

| ID | Title | Status | Source | Question |
|---|---|---|---|---|
| R-ISL-001 | Parity: unit-cost Levenshtein and legacy thresholds | legacy-only, not built (#228) | `codeTree.cs:475–523`, `:916–963`; `Scansion.cs:18`; `CreateController.cs:272–280` | OQ-05 |
| R-ISL-002 | Parity: second pass against the poem's best metre | legacy-only, not built (#228) | `Scansion.cs:4136–4231`, `:4956–4976` | – |
| R-ISL-010 | Edit operations and costs | proposed; built | §6 "Islah" | C3 |
| R-ISL-020 | Target from the poem or a pinned metre; hedge a lone line | proposed; built | §6 "Islah" | – |
| R-ISL-030 | Report every tied minimal fix | proposed; built | §6 "Islah" | – |
| R-ISL-040 | Words close to one the lexicon lacks | proposed; built | §6 "Islah"; [@R61], [@R62] | C2 |
| R-ISL-050 | A missing izafat mark, as a hint | superseded by R-CRW-012 | handbook §3.2; §6 "Islah" | – |

### R-POEM: poem

| ID | Title | Status | Source | Question |
|---|---|---|---|---|
| R-POEM-001 | Parity: list every metre that some line matches | legacy-only | `Scansion.cs:4238–4725` | – |
| R-POEM-010 | Dominant metre with margin | proposed; built | §6 "Stage 8"; ADR-034 | – |
| R-POEM-020 | Rubai mixing within the family | proposed; built | §6 "Stage 8"; ADR-034 | A8 |
| R-POEM-030 | Free verse: lines of one foot | proposed; built | ADR-035; [@R1]; legacy-only foot scoring: `Scansion.cs:4008–4135`, `:4727–4839`, `codeTree.cs:1026–1184` | – |
| R-POEM-040 | Flexible syllables settled by column | proposed, not built (#174) | §6 "Stage 8" | – |

## Entries

Each entry follows App. B. Where a rule exists in both profiles, *Effect* describes the parity behaviour first.

### Normalisation

#### R-NRM-010 Arabic yeh to Farsi yeh

| Field | Content |
|---|---|
| Status | proposed |
| Profiles | both |
| Source | Unicode appendix, letter-form table. Legacy has no such mapping. |
| Statement | ي (U+064A) becomes ی (U+06CC) after NFC. |
| Applies | Every occurrence, in lookup keys and in the displayed text. |
| Effect | None on weights; the lookup finds the Urdu entry. |
| Cost | None. |
| Examples | علي → علی. Negative: ی and ے are not touched. |
| Tests | `packages/engine/test/normalise.test.ts`; names contain `R-NRM-010`. |

#### R-NRM-011 Alef maksura to Farsi yeh

| Field | Content |
|---|---|
| Status | proposed |
| Profiles | both |
| Source | Unicode appendix, letter-form table. |
| Statement | ى (U+0649) becomes ی (U+06CC). |
| Applies | Every occurrence. Quranic spellings such as عیسیٰ keep their superscript alif (R-NRM-040). |
| Effect | None on weights. |
| Cost | None. |
| Examples | مصطفى → مصطفی. |
| Tests | `packages/engine/test/normalise.test.ts`; names contain `R-NRM-011`. |

#### R-NRM-012 Arabic kaf to keheh

| Field | Content |
|---|---|
| Status | proposed |
| Profiles | both |
| Source | Unicode appendix, letter-form table. |
| Statement | ك (U+0643) becomes ک (U+06A9). |
| Applies | Every occurrence. |
| Effect | None on weights. |
| Cost | None. |
| Examples | كيا → کیا (with R-NRM-010). |
| Tests | `packages/engine/test/normalise.test.ts`; names contain `R-NRM-012`. |

#### R-NRM-013 Heh to heh goal

| Field | Content |
|---|---|
| Status | confirmed |
| Profiles | both |
| Source | Unicode appendix, letter-form table. Older Urdu texts often write ہ for both letters (handbook §1.2), and Platts §1 says the distinction is not generally kept; in modern spelling ھ marks aspiration and ہ a separate consonant (Thiesen §274). So the letter alone cannot tell. |
| Statement | ه (U+0647) becomes ہ (U+06C1) by default. |
| Applies | Every occurrence. After one of the 15 consonants that form an aspirate (ب پ ت ٹ ج چ د ڈ ر ڑ ک گ ل م ن) the right letter may be ھ (U+06BE), which only the word can show; the normaliser writes ہ there and gives a diagnostic. The sources read name all of them but ر, which is provisional. Improved: the lookup reads such a word with ہ and with ھ, each ه by itself, if the lexicon has the spelling or it derives (switch `hehAspirate`; decided 20 Dec 2026). Only for a typed ه, never for a typed ہ: بہتے "they flow" is not بھتے. A word with more than four such ه is read with ہ alone. |
| Effect | None on weights by itself. Choosing ھ would remove a syllable (R-WGT-060), so the aspirate decision matters. Improved: where the ہ spelling is a word, both readings are kept, ہ first; where it only derives, both are kept too; where it is only a compound or unknown, the ھ spelling takes its place. The cross-word rules and the letters shown follow the spelling read; the word's key stays in ہ. |
| Cost | Parity: none. Improved: `lex.heh_aspirate` for the ھ spelling where the ہ spelling is in the lexicon too; the floor of 1 until learned (#33). |
| Examples | كه → کہ. Improved: هاته is ہاتھ `=-`; پهر is پہر `-=`, and پھر `=` at `lex.heh_aspirate`; دهوكه is دھوکہ. |
| Tests | `packages/engine/test/normalise.test.ts`, `packages/data/test/typed-heh.test.ts`; names contain `R-NRM-013`. Measured in `docs/evidence/typed-heh.md`. |

#### R-NRM-014 Heh with yeh above to heh goal with hamza

| Field | Content |
|---|---|
| Status | proposed |
| Profiles | both (parity: see R-NRM-900) |
| Source | Unicode appendix. Legacy rewrites ۂ (U+06C2) as ہ + U+0654 in words of two or more characters, `HelperClasses.cs:572`, which then reads as izafat (R-CRW-010). |
| Statement | ۀ (U+06C0) becomes ۂ (U+06C2). ۂ marks izafat after a final ہ. |
| Applies | Every occurrence. |
| Effect | None by itself; the izafat rules read the mark (R-CRW-010/011). Improved lookup: a word in final ۂ that has no reading of its own gets those of the word in final ہ, at no cost. |
| Cost | None. |
| Examples | خانۀ دل → خانۂ دل, with خانۂ looked up as خانہ. |
| Tests | `packages/engine/test/normalise.test.ts`; lookup: `packages/data/test/izafat-hamza.test.ts`; names contain `R-NRM-014`. |

#### R-NRM-015 Teh marbuta

| Field | Content |
|---|---|
| Status | confirmed |
| Profiles | both |
| Source | Unicode appendix. Platts §1: ة "is then sounded like ت". Handbook §4.4: words in ۃً end in *tan*. |
| Statement | ة (U+0629) becomes ۃ (U+06C3). |
| Applies | Every occurrence. ۃ scans as ت, a counted consonant. |
| Effect | Lookup. The lexicon syllables that hold ۃ count it as a consonant (R-WGT-010). |
| Cost | None. |
| Examples | صلوة → صلوۃ. |
| Tests | `packages/engine/test/normalise.test.ts`; names contain `R-NRM-015`. |

#### R-NRM-016 Unify hamza on yeh

| Field | Content |
|---|---|
| Status | proposed |
| Profiles | both (parity: see R-NRM-900) |
| Source | Unicode appendix. Legacy instead rewrites a *final* ئ as ی + U+0654, `HelperClasses.cs:564–568`, so that it reads as izafat (R-CRW-011). |
| Statement | ی + U+0654 becomes ئ (U+0626), the form the lexicon uses. |
| Applies | Inside a word. A word-final ئ before another word may also be izafat (شوخئ تحریر); the improved profile treats it as R-CRW-011 when the word in final ی has a reading. Not at the line end, and not where the lexicon has the word in ئی: there ئ is that word misspelt (کئ for کئی), and the word stays unknown. |
| Effect | None by itself. Improved lookup: a word read as izafat gets the readings of the word in final ی, at no cost. |
| Cost | None. |
| Examples | آئیے spelt with U+06CC U+0654 → آئیے with U+0626. |
| Tests | `packages/engine/test/normalise.test.ts`; lookup: `packages/data/test/izafat-hamza.test.ts`; names contain `R-NRM-016`. |

#### R-NRM-017 Fold ۓ to ئے for lookup

| Field | Content |
|---|---|
| Status | proposed |
| Profiles | both |
| Source | Unicode appendix. |
| Statement | ۓ (U+06D3, NFC of ے + hamza) and ئے spell the same ending; lookup uses ئے. |
| Applies | Lookup keys only; display keeps the input. |
| Effect | None on weights. |
| Cost | None. |
| Examples | جاۓ and جائے find the same entry. |
| Tests | `packages/engine/test/tokenise.test.ts`; names contain `R-NRM-017`. |

#### R-NRM-018 Alif with madda to آ

| Field | Content |
|---|---|
| Status | legacy-only |
| Profiles | both |
| Source | `HelperClasses.cs:571` (regex ا + U+0653 → آ, words of two or more characters). |
| Statement | ا followed by the combining madda (U+0653) becomes آ (U+0622). |
| Applies | Every occurrence. NFC already composes this pair, so this rule only documents that the result is the same as in legacy, including one-letter words, where legacy skips it. |
| Effect | آ starts with a long syllable (R-WGT-010). |
| Cost | None. |
| Examples | آج spelt ا + U+0653 + ج → آج. |
| Tests | `packages/engine/test/normalise.test.ts`; names contain `R-NRM-018`. |

#### R-NRM-020 Arabic-Indic to Urdu digits

| Field | Content |
|---|---|
| Status | proposed |
| Profiles | both |
| Source | Unicode appendix. |
| Statement | U+0660–0669 become U+06F0–06F9. |
| Applies | Every occurrence. Digits are not scanned (R-TOK-030). |
| Effect | None. |
| Cost | None. |
| Examples | ٣ → ۳. |
| Tests | `packages/engine/test/normalise.test.ts`; names contain `R-NRM-020`. |

#### R-NRM-030 Remove tatweel

| Field | Content |
|---|---|
| Status | proposed |
| Profiles | both |
| Source | Unicode appendix. Legacy keeps tatweel, so a word with tatweel is not found in the lexicon. |
| Statement | U+0640 is removed. |
| Applies | Every occurrence. |
| Effect | None on weights. |
| Cost | None. |
| Examples | دلـــ → دل. |
| Tests | `packages/engine/test/normalise.test.ts`; names contain `R-NRM-030`. |

#### R-NRM-031 Remove zero-width space, joiner, BOM

| Field | Content |
|---|---|
| Status | legacy-only |
| Profiles | both |
| Source | `HelperClasses.cs:546` removes U+200B, U+200C, U+200D and U+FEFF. Zihaf keeps U+200C as a boundary marker instead (R-TOK-010). |
| Statement | U+200B, U+200D and U+FEFF are removed. |
| Applies | Every occurrence. |
| Effect | None on weights. |
| Cost | None. |
| Examples | دل + U+200B + نشیں → دلنشیں as one token, as in legacy. |
| Tests | `packages/engine/test/normalise.test.ts`; names contain `R-NRM-031`. |

#### R-NRM-032 Remove direction marks

| Field | Content |
|---|---|
| Status | proposed |
| Profiles | both |
| Source | Unicode appendix. Legacy keeps them, so the word is not found. |
| Statement | U+200E, U+200F and U+061C are removed. |
| Applies | Every occurrence. |
| Effect | None on weights. |
| Cost | None. |
| Examples | Text pasted from a word processor with U+200F after each word scans like the plain text. |
| Tests | `packages/engine/test/normalise.test.ts`; names contain `R-NRM-032`. |

#### R-NRM-033 Remove honorific signs

| Field | Content |
|---|---|
| Status | proposed |
| Profiles | both |
| Source | Unicode appendix. Legacy removes the takhallus sign ؔ (U+0614) and the signs ؒ ؑ ؓ (U+0612, U+0611, U+0613), `HelperClasses.cs:546`, but not U+0610. |
| Statement | U+0610–U+0614 are removed. |
| Applies | Every occurrence. |
| Effect | None on weights. |
| Cost | None. |
| Examples | غالبؔ → غالب. |
| Tests | `packages/engine/test/normalise.test.ts`; names contain `R-NRM-033`. |

#### R-NRM-034 Skip honorific ligature tokens

| Field | Content |
|---|---|
| Status | legacy-only |
| Profiles | both |
| Source | `HelperClasses.cs:546` removes U+FDFA and U+FDFD; `:556` then drops the empty token. |
| Statement | A token made only of U+FDFA or U+FDFD is skipped. |
| Applies | Such tokens only. The ligature inside a longer token is removed as well. |
| Effect | The token contributes no syllables. |
| Cost | None. |
| Examples | "محمد ﷺ" scans as محمد. |
| Tests | `packages/engine/test/normalise.test.ts` and `tokenise.test.ts`; names contain `R-NRM-034`. |

#### R-NRM-040 Diacritics become constraints at their letter

| Field | Content |
|---|---|
| Status | proposed |
| Profiles | improved (parity: R-NRM-900) |
| Source | §6 "Normaliser"; Unicode appendix, "Kept with special meaning". Legacy strips 11 marks before lookup, `HelperClasses.cs:520–538`, and misses U+0657 and U+064C. |
| Statement | Each mark in U+064B–U+065F and U+0670 is separated from its base letter and kept as a constraint at that letter's position. |
| Applies | Every mark left after NFC. Hamza above or below and madda may first compose with their letter (ئ، آ، ۂ، ؤ، إ) and so change the key; vowel marks never do (property test). A mark at the start of a token is reported (`nrm.orphan_mark`); other combining marks, such as Quranic annotation signs, are ignored and reported (`nrm.mark_ignored`). |
| Effect | None by itself; R-LEX-010 uses the constraints to remove readings. |
| Cost | None. |
| Examples | دِل has the constraint "zer at letter 1"; the key is دل. |
| Tests | `packages/engine/test/tokenise.test.ts`; names contain `R-NRM-040`. |

#### R-NRM-041 Drop a mark that fits no reading

| Field | Content |
|---|---|
| Status | built |
| Profiles | improved |
| Source | §6 "Normaliser". |
| Statement | If no reading of the word agrees with the marks typed inside it, the marks are ignored and the result carries a diagnostic naming the word. |
| Applies | After R-LEX-010 removes every reading. |
| Effect | The word keeps all its readings, as if no mark were typed. |
| Cost | None; the info diagnostic `lex.mark_unfit`. The site does not show it: on Ghalib's development lines and the ten other poets the marks were most often right and the lexicon short of a row (it has اِسے and not اُسے). |
| Examples | بَنَجر: the lexicon has only بَنْجَر, so it stays `==`, with the diagnostic. Marks do not give a word of the lexicon a weight no row has (maintainer, 27 December 2026; `docs/evidence/prosody-answers.md`, "R-NRM-041"): a pronunciation the lexicon lacks is added as a row with its source, and a writer may set a weight themself (R-LEX-070). |
| Tests | `packages/data/test/typed-marks.test.ts`; names contain `R-NRM-041`. |

#### R-NRM-900 Legacy line cleaning (parity profile)

| Field | Content |
|---|---|
| Status | legacy-only |
| Profiles | parity |
| Source | `HelperClasses.cs:544–576` (`Lines` constructor and `Replace`). |
| Statement | The parity profile cleans a line exactly as legacy did. |
| Applies | Every line in the parity profile. |
| Effect | (1) Delete `, " * ' - ۔ ، ? ! ؔ ؟ ‘ ( ) ؛ ; . ؒ ؎ = ؑ ؓ : ’`, U+200B–U+200D, U+FEFF, U+FDFD, U+FDFA (`:546`). (2) Split on `,` and space (`:549–551`). (3) Per token: a final ئ becomes ی + U+0654 (`:564–568`); in tokens of two or more characters, ا + U+0653 becomes آ and ۂ becomes ہ + U+0654 (`:569–573`). (4) Drop a token with no letters after removing the 11 legacy marks (`:555–557`). |
| Cost | None. |
| Examples | "دل، جان!" → tokens دل, جان. شوخئ → شوخیٔ, which then reads as izafat (R-CRW-011). |
| Tests | `packages/engine/test/parity.test.ts`; names contain `R-NRM-900`. Agrees with the oracle on 143 lines (`test/fixtures/parity-oracle.json`), including one per deleted character, .NET white-space character and diacritic. |

### Tokenisation

#### R-TOK-010 ZWNJ is an in-word boundary

| Field | Content |
|---|---|
| Status | proposed |
| Profiles | improved (parity deletes it, R-NRM-900) |
| Source | Unicode appendix. |
| Statement | U+200C does not split a token. It marks a boundary inside the word and is removed from the lookup key. The cross-word rules (R-CRW-*), which read a word's last letter and mark, read the word without it, and so does implied izafat (R-CRW-012). |
| Applies | Every occurrence. |
| Effect | The compound splitter (R-LEX-030) tries this boundary first. At the end of a word it does not change the reading. |
| Cost | None. |
| Examples | دل‌نشیں is one token; the split دل + نشیں is tried first. |
| Tests | `packages/engine/test/tokenise.test.ts`; `packages/data/test/zwnj.test.ts` and `packages/data/test/implied-izafat.test.ts` (through the engine, #211); names contain `R-TOK-010`. |

#### R-TOK-020 Urdu punctuation separates tokens

| Field | Content |
|---|---|
| Status | proposed |
| Profiles | improved (parity deletes it without splitting, R-NRM-900) |
| Source | Unicode appendix. |
| Statement | ، ؛ ؟ ۔ (U+060C, U+061B, U+061F, U+06D4) end a token and are not scanned. |
| Applies | Every occurrence. |
| Effect | None on weights. A word boundary is never lost when the user omits the space after punctuation. |
| Cost | None. |
| Examples | دل،جان → دل, جان. In legacy the same input is one token, دلجان. |
| Tests | `packages/engine/test/tokenise.test.ts`; names contain `R-TOK-020`. |

#### R-TOK-021 ASCII punctuation, quotes and dashes separate tokens

| Field | Content |
|---|---|
| Status | proposed |
| Profiles | improved (parity: R-NRM-900) |
| Source | Unicode appendix. |
| Statement | ASCII punctuation, typographic quotes and dashes end a token and are not scanned. |
| Applies | Every occurrence. |
| Effect | None on weights. |
| Cost | None. |
| Examples | "دل-جان" → دل, جان. Legacy deletes `-` and gets دلجان. |
| Tests | `packages/engine/test/tokenise.test.ts`; names contain `R-TOK-021`. |

#### R-TOK-030 Digits and Latin text are not scanned

| Field | Content |
|---|---|
| Status | proposed |
| Profiles | both |
| Source | Requirement C-09 (§4). |
| Statement | A token of digits or Latin letters is kept in the display and skipped by the scanner, with a diagnostic. |
| Applies | Tokens with no Arabic-script letter. |
| Effect | The token contributes no syllables. |
| Cost | None. |
| Examples | "۲ دل" scans as دل and reports the digit. |
| Tests | `packages/engine/test/tokenise.test.ts`; names contain `R-TOK-030`. |

#### R-TOK-031 Drop stray non-syllabic tokens

| Field | Content |
|---|---|
| Status | proposed |
| Profiles | improved |
| Source | §6 "Tokeniser". Legacy drops only tokens with no letters (`HelperClasses.cs:555–557`) and scans a lone ھ or ں as a word. |
| Statement | A token that is a lone ھ, ں or ق left over from a typing slip is dropped, with a diagnostic. |
| Applies | One-letter tokens of these letters. |
| Effect | No syllables. |
| Cost | None. |
| Examples | "دل ں" scans as دل. |
| Tests | `packages/engine/test/tokenise.test.ts`; names contain `R-TOK-031`. |

#### R-TOK-040 Line budget

| Field | Content |
|---|---|
| Status | proposed |
| Profiles | improved |
| Source | §6 "Stages 1–2", step 4 (work budget). Legacy has no limit, and its reading tree grows exponentially with line length. |
| Statement | A line with more than 120 scannable words is reported and not scanned. |
| Applies | After tokenisation; digits and Latin tokens do not count. |
| Effect | The line gets no readings; the diagnostic `tok.line_too_long` covers the whole line. |
| Cost | None. |
| Examples | 120 words scan; 121 do not. |
| Tests | `packages/engine/test/tokenise.test.ts`; names contain `R-TOK-040`. |

### Readings

#### R-LEX-001 Source order

| Field | Content |
|---|---|
| Status | legacy-only (order of the legacy sources); the noon-ghunna variant and the model are proposed |
| Profiles | both |
| Source | `Scansion.cs:1663–1837` (`findWord`), `:1839–3146` (`wordCode`), `:3619–3735` (`Scan`). |
| Statement | A word's readings come from the first source that has any: exception, base entry, derivation, compound split, unknown-word model. In the improved profile the model's readings are given beside a compound split's (R-LEX-030), and a verb form's beside the word's own rows. |
| Applies | Every token. |
| Effect | Legacy order: (1) `exceptions` table, all three codes (`:1673–1707`); otherwise (2) `mastertable`, the word itself or one of its numbered homographs "word 1" … "word 12" (`:1715–1730`), each row weighed by `assignCode` (R-WGT-010), in table-ID order; if the first of these rows is marked varied, the `variations` rows for its id are added after them (`:1752–1781`); otherwise (3) `Plurals` (`:1782–1806`); otherwise (4) `Variations` (`:1807–1836`); otherwise (5) suffix derivation (R-LEX-020); otherwise (6) letter-count heuristics (R-G2P-900), compound split (R-LEX-030) and `---` (R-G2P-910). The improved profile keeps this order, with three changes: the verb forms of R-LEX-026 come before (5), which then does not run for them; a word that has rows is also read as a verb form where its rows together lack one of the form's weights, after them and at `lex.derived`, since a row for one word says nothing about another spelt alike (ملو: *mallo* in the lexicon, *milo* from ملنا). A flexible `x` is both `=` and `-`, so a row with `=x` has the `==` of a form, and rows with `=` and `-` (لو) have its `x`, but a row with `==` has not its `=x`: کرتا is the shirt کُرتا `==`, its end fixed (R-WGT-020), and also کَرتا of کرنا, `=x` (#343); and the compound split and the model (R-G2P-001) are in place of (6). |
| Cost | Parity: 0 for all. Improved: each source after (4) adds a learned cost (`lex.derived`, `lex.compound`, `lex.model`). |
| Examples | A word in `exceptions` never reaches `mastertable`. ززززززز reaches step (6) and gets `---` *(oracle)*. |
| Tests | `packages/data/test/lexicon-build.test.ts`; names contain `R-LEX-001`. Steps (1)–(4) are built into the lexicon artefact (WP-ENG-02), with readings of later sources kept and marked shadowed; every lexicon key is compared with the oracle (`words`) through `data/lexicon/migration/legacy-readings.tsv`. Steps (5) and (6) run at lookup time (`lookupParity`, issue #86), tested with R-LEX-020. Improved: `lookupImproved` (`packages/engine/src/lexicon/improved-lookup.ts`, WP-ENG-15) takes the lexicon's rows (all, shadowed included), then the verb forms (R-LEX-026) or, where there is none, derivation at `lex.derived`, then the compound split at `lex.compound`, each a configuration switch, tested in `packages/data/test/improved-lookup.test.ts` and then the model's guesses at `lex.model` (R-G2P-001), which also go beside a split's readings (`packages/data/test/split-and-guess.test.ts`). The verb forms of R-LEX-026 and the inflected forms of R-LEX-025 come after derivation and share its cost and switch. Rows added after the migration (`n:`), base rows or plurals with a parent (ADR-049), are read after the legacy sources and always shadowed: legacy's dictionary does not have them, so the parity profile weighs such words as legacy does. Rows added from published sources after the coverage pack (`n:97` on) are held against the weights the sources print in `packages/data/test/sourced-weights.test.ts`, the plurals from `n:140` on in `packages/data/test/superseded.test.ts` (#280's, word by word, in `docs/evidence/plural-rows.md`; #305's singulars, `n:210` to `n:218`, in `docs/evidence/singular-rows.md`). A 2015 row that a published source contradicts is listed in `data/lexicon/superseded.tsv` (ADR-049): the parity profile reads it as legacy does, and the improved profile, its derivation, verb forms, izafat and the model's training words leave it out (`improvedLexicon`); the parity profile on real data is held by the oracle comparison of every key (`packages/data/test/lexicon-build.test.ts`), which reads the lexicon with the table; `packages/data/test/superseded.test.ts` tests the build, the artefact bit, the ں variant and the R-LEX-060 reading of a listed row, and L-13. |

#### R-LEX-010 Diacritic constraints remove readings

| Field | Content |
|---|---|
| Status | built |
| Profiles | improved |
| Source | §6 "Readings". Legacy ignores marks in lookup (`Scansion.cs:1671`) and uses them only in the letter-count heuristics. |
| Statement | A reading whose vowelling disagrees with a typed mark is removed. An entry that does not say which vowel the letter has survives, at a cost where another reading agrees with the mark. |
| Applies | Words of the lexicon with a zabar, zer, pesh, jazm or shadda typed on a letter before the last (R-NRM-040). A mark on the last letter is not of the word: a zer or hamza there is izafat (R-CRW-010), a zabar or pesh joins it to an article (R-CRW-040). Verb forms read beside a word's rows (R-LEX-001) are checked by the row of their infinitive: چُھٹی is of چھُٹنا, not چھَٹنا. Words the lexicon lacks: the guesses (R-G2P-001) and both parts of a split (R-LEX-030). Other derived words are read as without the mark (#303). |
| Effect | Fewer readings, never one more (FR-TAQ-05); if none is left, R-NRM-041. A row is judged by its letters under each weight (R-WGT-090), before rows of one weight are merged, so the result names only the word typed (عالِم, not عالَم). It disagrees where it gives the letter another vowel; where it has a jazm, or the letter closes a syllable (بَن-جَر), and a vowel is typed; where an ا follows in the syllable and the mark is not zabar; and where a shadda is typed on a letter it does not double. An aspirate and its ھ are one letter, whichever carries the mark. A guess has no row to judge, only the letter that ends each syllable: a letter with a zabar, zer or pesh begins one, so the letter before it has ended its own and it does not end a long one itself; a letter with a jazm ends a long syllable or is one more consonant after it (دوسْت). A split's parts are judged by their own marks, and a first part that ends long cannot have a vowel on its last letter; the marks do not move the cut. Where only the guesses or only the split agree, the other is left out. Only the guesses kept (at most five, R-G2P-001) are judged: a sixth that agrees is not brought in, since that would add a reading (#302). |
| Cost | Improved: `lex.unvowelled` for a surviving entry silent on the mark, beside one that agrees; the floor of 1 until learned (#33). The likeliest guess left costs what the likeliest cost without the marks. |
| Examples | مِلک with zer keeps the reading of *milk* (property) and removes *mulk* (country) and *malik* (king). خرقم, no word, is `==`, `--=` and more; خَرَقم is `--=`. کیا: a zer typed on ک (کِیا, *kiyā*) chooses the verb, "did", `-x` (Platts p. 887). The exception row, `=` and `-=`, names no vowels, so it stays, at a cost. |
| Tests | `packages/data/test/typed-marks.test.ts`, and the check with wrong marks in `packages/data/test/metamorphic.test.ts`; names contain `R-LEX-010`. Words the lexicon lacks: `packages/data/test/marked-guesses.test.ts`. Of 4,349 vowelled spellings of words the model was not trained on, its first guess is right for 79.6% with their marks and 73.2% without; the marks remove the right guess from 53 of the 4,142 that have it. |

#### R-LEX-020 Plural and variant derivation by suffix

| Field | Content |
|---|---|
| Status | legacy-only in the parity profile; the improved profile runs it at `lex.derived`, whose cost is proposed (provisional 1, WP-ENG-15) |
| Profiles | both |
| Source | `Scansion.cs:1871–3146` (suffix regions), helpers `:1517–1662` and `:3165–3182`. |
| Statement | A word not in the lexicon is tried as a known stem plus a suffix, and gets the stem's readings with the suffix's syllables. |
| Applies | Words not found by steps (1)–(4) of R-LEX-001; in the improved profile, not a verb form that R-LEX-026 reads. Suffixes, in legacy order: ں (as ن, `:1884`), ئے (`:1921`), تا تے تی تیں (`:1978`), نا نے نی (`:2188`), ئیں (`:2348`), ا ے ی و ہ ؤ (`:2404`), ات یات ئیات (`:2516`), وں اں یں (`:2639`), ؤں (`:2741`), postfix نا (`:2844`), postfix ان (`:2904`), ئے تے تی تا نے ئی (`:2954`), ال (`:3052`). |
| Effect | The derived word is marked modified, which turns off the Arabic and Persian final-long exception (R-WGT-020): a final `=` after ا ی ے و ہ ؤ becomes `x` (`:3080–3122`). Its length becomes 0 (R-CRW-010 reads it). Parity port: `lookupParity` (`packages/engine/src/lexicon/legacy-lookup.ts`). Legacy also cuts the stem's vowelled form (`muarrab`), which no weight depends on; on a stem whose vowelled form is a single letter (و، م، ت after ال) the cut throws. The lexicon artefact has no vowelled forms, so the port derives a reading there. |
| Cost | Parity: 0. Improved: `lex.derived`. |
| Examples | دلوں from دل + وں. |
| Tests | `packages/data/test/lookup-time.test.ts` (oracle fixture `packages/data/test/fixtures/lookup-time.jsonl`, `words` mode); names contain `R-LEX-020`. Not in the lexicon artefact (WP-ENG-02): they run at lookup time. Improved: `lookupImproved` runs the same derivation on every row the improved profile reads, shadowed ones included, at `lex.derived` (provisional 1), behind the switch `lookupDerived`; of the 3,236 fixture words the parity port derives, R-LEX-026 reads 535 first; of the other 2,701 it gives legacy's readings for 2,672, adds a reading from a shadowed or sourced row for 22, and reads the other seven with a corrected weight in place of legacy's: two of جھنجھلا (`n:112`), one each of جہدوں (`n:144`), عوضوں (`n:194`) and ڈانٹھ (`n:217`), all sourced rows (ADR-049), and one each of گرینڈ and خاوند, by R-WGT-050 (`packages/data/test/improved-lookup.test.ts`). Where legacy's code would throw, the improved profile derives nothing. The ں suffix has an improved-profile counterpart in the artefact (R-WGT-050, source `noon-ghunna`). Short forms in ے and ی: R-LEX-025. |

#### R-LEX-025 Inflected forms in ـے and ـی

| Field | Content |
|---|---|
| Status | proposed; built (#234). Cost provisional 1 |
| Profiles | improved |
| Source | Platts [@R55]: nouns ending in ا or silent ہ change it to ے (گھوڑا, گھوڑے; غصہ, غصے), but those in ا that are Persian or Arabic do not (§39, §41, p. 39); "Adjectives (not Persian or Arabic)" in ا do the same and make the feminine in ی (§45, p. 44); the infinitive "is declined like masculine nouns ending in" ا (§161, p. 131), and participles like adjectives (§168, pp. 133–134). ارے is among his interjections (§248, pp. 201–202). Two weights of one singular: the handbook's glossary has نشہ as *na-shah* `-x` and *nash-'ah* `=x`; §4.2 has پیالہ `-=x`, rarely `=x`; §2.4 has پکا with and without its tashdid. |
| Statement | A word in ے or ی that the lexicon lacks, but whose base in ا or silent ہ it has, gets the weights of the base. A plural in ے that the lexicon has gets the second weights of its singular too. |
| Applies | A word of at least three letters with no reading from the lexicon or R-LEX-020; its readings are also kept beside those of R-LEX-026 where the weight differs. For ے the base in ا is tried first, then the one in ہ; for ی only the one in ا. Not from a base in ا whose recorded origins, a plural's or a variant's being its own base's, are all Persian, Arabic or a language whose words came through them; not from a ہ after ا, و or ی, or one whose reading does not end flexible, since that ہ is sounded; not from کیا read as one syllable, "what", whose form is کاہے (§144, p. 121); not ارے. A plural with a row of its own (#239): the 2015 exceptions of its singular, where the plural only changes the last ا or ہ to ے, the weight ends flexible, and the plural's rows do not already allow it. Built into the lexicon artefact (`singularWeights`), hidden from the parity profile. |
| Effect | The base's readings, a final long made flexible. Source `derived`. R-LEX-020 has suffixes for some of these forms, but only in words of more than four letters, because legacy weighs shorter ones by letter count (R-G2P-900), which the improved profile does not. The form has no row of its own, so no izafat is implied on it (R-CRW-012), and the second part of a compound split is not read by this rule (R-LEX-030; #237). Dropping that limit was tried and is worse: it reads جاوے as `-x`. |
| Cost | `lex.derived`. |
| Examples | نشے `-x` and `=x`, پیالے `-=x` and `=x`, as نشہ and پیالہ; also پکے and ہندسے. Not کلے from *kulah* `-=`, whose ہ is sounded. کرنے from کرنا, والے from والا: `=x`. ملے has none from this rule, since the lexicon has ملا as Arabic only; it comes from ملنا (R-LEX-026). ملیے, a polite imperative, is read by both rules: the reading from ملیا is wrong, and stays beside the right ones. |
| Tests | `packages/data/test/inflected.test.ts`, `packages/data/test/plural-weights.test.ts`; names contain `R-LEX-025`. For the forms the lexicon also lists, the rule's weight agrees with the lexicon's own for over 98% of those in ے and over 93% of those in ی. |

#### R-LEX-026 Verb forms from the infinitive

| Field | Content |
|---|---|
| Status | proposed; built (#235), the short polite forms after a vowel in #245. Cost provisional 1 |
| Profiles | improved |
| Source | Platts [@R55]. The imperfect participle, root and تا (§163, p. 131), inflected as adjectives are (§168). Participles in ا (§165, pp. 131–132), with ی between after ا or و (کھایا), and a second short vowel dropped (نکل, نکلا); ے and ی as for adjectives (§168). The irregular کیا, دیا, لیا, موا, گیا, ہوا (§166, p. 132). The bare root, and و (§174–175, p. 135). Polite یے and یو (§176, p. 136), written also یئے, یئو, ئے, ئو, and after ا with the ending's i dropped, فرمائیے *farmā'iye* or فرمایے *farmāye* (§178, Rem. b, p. 138); with ج after ی or ے and for ہونا, مرنا and کرنا: دیجیے, دیجے, ہوجیے, کیجیے, کیجے (§177–178, pp. 137–138). وں, ے, یں, with و or a hamza between after a vowel: جاوے, جاؤں; دوں, دیں from دینا (§183–184, p. 140). |
| Statement | A word that the lexicon lacks, but that is a root and a verb ending, gets the weights of the infinitive (root and نا) without its نا, or of the root's own rows where Effect says so, and the ending's. |
| Applies | A word with no reading from the lexicon, and one whose rows together lack one of the form's weights, a flexible syllable being both (R-LEX-001; کرتا and آیا, #343), unless one of them is from a published source (ADR-049): دوتا, doubled, is no form of دونا; there the rows come first, and a root with no ending is not read as a form (کہ, بن). Where the lexicon has no reading the form's come first, and R-LEX-020 does not read such a word: it matches endings by spelling only, and cut پہچانے as پہچا and نے. Those of R-LEX-025 with another weight are kept beside them. The root has at least two letters, or is آ. A root in ی or ے is read only in the forms of the irregular list. Not ارے (R-LEX-025). A variant spelling in ـنا of a word that is no infinitive is still taken for one: ادا is read as of ادنا, which is ادنیٰ (#344). |
| Effect | After a root in a consonant, the ending takes the root's last consonant: مل `=` gives ملے `-x`. After ا or و the root keeps its weight: جاوے `=x`. The participle's تا, تے, تی and تیں are a syllable of their own, so the root keeps its weight there too: الجھتا `-=x`. An infinitive's row may count a ن that is only nasal (R-WGT-050), so a root in a consonant that holds a ن and has rows of its own is weighed by them: کھینچ is `=-` and کھینچا `=x`. Other roots are not, since a row spelt like the root may be another word (کِہ, that, beside کہنا). Endings weigh `x`, the polite ones `-x`. The irregular forms are a list in the code. A polite form after a consonant has a second, shorter weight, کہیے `--x` or `=x`; Platts does not give it. The rule extends it to all such forms from the lexicon's rows for کہیے, کیجیے and کیجئے, which have both. A polite form after ا or و has a shorter weight too: جائیے `=-x` or `=x`. Platts gives it for ا and writes it یے; the rule extends it to و and to the other spellings (ئیے, یئے, and the forms in یو). A root in ū keeps its long vowel, چھوؤں `=x`: Platts prints *chhū'iye* (§178, note, p. 137), and no source seen gives a short one (#245). The participles of ہونا and مرنا start short, as the lexicon has ہوئے. Source `derived`, with the ids of the infinitive. |
| Cost | `lex.derived`. |
| Examples | ملے from ملنا and لگے from لگنا: `-x`; گزریں from گزرنا: `=x`; پہچانے from پہچاننا: `==x`; بولو and جاوے: `=x`; چاہیے and دیکھیے: `=-x`; لائیے: `=-x` or `=x`; بتائیے: `-=-x` or `-=x`; بیٹھ: `=-`; کئے: `-x`. |
| Tests | `packages/data/test/verb-forms.test.ts`; names contain `R-LEX-026`. For 2,474 words with a row that look like such forms, the rule agrees with the row for 2,251 (91%). Many of the others are nouns or other words (بچھو, مٹی, ترقی), which keep their row and have the form's weight only as a second reading, at its cost. A noun without a row that looks like a verb form is read as the form: of the words the rule reads in the development lines, مکھی, a fly, is the one everyday noun seen with a wrong reading, `-x` beside its own `=x` from R-LEX-025. |

#### R-LEX-030 Compound split

| Field | Content |
|---|---|
| Status | legacy-only (split); built in the improved profile (WP-ENG-15) with the penalty `lex.compound`, whose cost is proposed (provisional 1) |
| Profiles | both |
| Source | `Scansion.cs:3183–3260`, called from `:3690–3692`. |
| Statement | A long unknown word is split into two known words and gets their joined readings. In the improved profile it is weighed from its letters too (R-G2P-001), since the two words may not be what was meant, and the metre decides. |
| Applies | Parity: words of more than four letters that the heuristics could not weigh. Improved: any word that neither the lexicon nor derivation reads, trying ZWNJ boundaries first (R-TOK-010), then cuts from the left; each part at least two letters. |
| Effect | Readings of the parts, concatenated. Improved: the first cut where the first part has lexicon readings and the second has lexicon readings or derives (at `lex.derived` too); no part is weighed by letter count. A one-letter part found in the lexicon split words into junk (پ + ہنے); measured with derivation on, cuts with one-letter parts fitted 95.6% of Ghalib's checked lines, against 96.9% with parts of two letters or more. The model's guesses are added, one reading per weight: the cheaper, the split's on a tie. With a ZWNJ in the word the split stands alone, since the typist has said where the words part. The word counts as guessed (`lex.guessed_word`), but a match through a split's reading is not *not sure* (R-RNK-040). Measured on Ghalib's labelled development lines with the guesser on, split alone against both: the right metre first for 85.2% and 89.2% of lines with two words typed as one, 67.4% and 88.5% with a wrong dot that leaves a word with a cut, 53.1% and 78.1% with a letter of the same sound that does (`docs/evidence/generated-corpora.md`, "Words that can be cut in two"); 29.1% and 29.6% of the broken lines are accepted (BM-ACC-07). The guesses alone read words typed as one worse than the split. Parity: the first split, from the left, where the first part is in the dictionary and the second is in it or derives (R-LEX-020), or where one part is in the dictionary and the other has at most two letters (weighed by R-LEX-050). The ids are the first part's. The word comes back as its two parts without marks, and with length 0. |
| Cost | Parity: 0. Improved: `lex.compound`; a guess, `lex.model` and its own cost. |
| Examples | تلستان gets `=-=-` *(oracle)*. Improved: مشتاک, typed for مشتاق, is `=-=` or `-==` as مشت and اک, and `==-` by its letters; ہم ہیں مشتاک اور وہ بیزار fits khafif by the last. |
| Tests | `packages/data/test/lookup-time.test.ts` (oracle fixture `packages/data/test/fixtures/lookup-time.jsonl`, `words` mode); names contain `R-LEX-030`. Not in the lexicon artefact (WP-ENG-02): they run at lookup time. Improved: `lookupImproved`, at `lex.compound` (provisional 1), behind the switch `lookupCompound`; `packages/data/test/improved-lookup.test.ts`, and with the model `packages/data/test/split-and-guess.test.ts`. |

#### R-LEX-040 Spelling variants

| Field | Content |
|---|---|
| Status | decided (A6, 17 Dec 2026; the inflected forms, and no one-syllable نہیں, 20 Dec 2026); built |
| Profiles | improved (parity: legacy's readings, which have ایک as `=` free from a variation row) |
| Source | Thiesen §317: ایک, میرا and تیرا "occasionally" stand in the script where the metre requires the short form; §312 has an example by Iqbal with میری. Handbook §7 calls ایک for اک a misspelling. Pages in `docs/evidence/prosody-answers.md`, A6. |
| Statement | A word spelt in full may be read as its short spelling, at a cost, and the writer is told to spell it short. |
| Applies | ایک (اک), میرا، میری، میرے (مرا، مری، مرے), تیرا، تیری، تیرے (ترا، تری، ترے). Not وہاں, یہاں: no source reads the spelling with ہ as one syllable. Not نہیں: Thiesen §307 and §310 allow it as one long, "whether written" نئیں or نہیں, but the maintainer decided against it on 20 Dec 2026. With the other rules on, it let in 27 more lines of verse (2 of Ghalib, 25 differential) and 10 broken ones (9 of the broken set, and B08 of the spot-check). |
| Effect | One more reading: `=` for ایک, `-x` for the six. When the best match reads a word as its short spelling, the info diagnostic `lex.spell_short` names that spelling. ایک gets no note at the end of a line whose metre takes an extra final short (R-MTR-002): read in full it fits as well. The site does not show the note yet (#219). |
| Cost | `lex.spelt_full`; the floor of 1 until learned (#33). |
| Examples | ایک کوے نے کی تقلید تدرو (Mir): ایک as `=`, with the note. نہ ہووے گا سادات میں مرد ایک (Mir): no note. |
| Tests | `packages/data/test/reading-rules.test.ts`; names contain `R-LEX-040`. |

#### R-LEX-050 Closed lists of monosyllables

| Field | Content |
|---|---|
| Status | legacy-only (the two-letter rule, parity); the lists are decided (A10, 17 Dec 2026) and built in the improved profile |
| Profiles | both |
| Source | `Scansion.cs:682–697`, which cites handbook §2.1: "by treating ALL one-syllable words of the forms given above as potentially flexible one never makes errors in ascertaining the meter". Thiesen §293, §295 and §298; Faruqi 6.18.1.3. |
| Statement | A two-letter word ending in ا ی ے و ہ is flexible (`x`). A two-letter word starting with آ is `=-`; any other is `=`. |
| Applies | Parity: two-letter words weighed by the heuristics or by `assignCode` (`:419–422`). Improved: the closed lists of handbook §2.1 (flexible: بھی، تو، تھا، کا، …; always long; always short: بہ، کہ، نہ). The sources disagree on کہ: the handbook has it always short in modern usage, with long readings in Mir; Thiesen §295 has it generally short but allows it long. Decided: short, with the long reading as an extra one at a cost, and the same for نہ. چھ and پہ are to be added: always short in Thiesen §293; the handbook has پہ flexible. |
| Effect | Code as above. ھ and ں are removed before letters are counted. |
| Cost | Parity: 0. Improved: none for listed words read as listed; `wgt.flex_unlisted` for an unlisted word read short; `wgt.short_listed_long` for کہ، نہ or پہ read long; `wgt.long_listed_short` for گو، یا، واں or یاں read short. The last two keep the readings a source allows at the margin: the handbook's glossary has پہ flexible and rare short readings of گو and یا, and §2.1 has واں and یاں short "once in a while" in older poetry. Without them, 33 development lines by Dagh, Zauq, Nazir, Momin, Sauda and Dard with پہ long or یا، یاں short stopped fitting (behaviour diff); decided by the maintainer, 20 Dec 2026. No source gives تا short or بہ, چھ long. |
| Examples | کی `x`, ہے `x` *(oracle: resolved to `-` and `=`)*; دل `=`; آج `=-` *(oracle)*. Improved: کہ `-`, and `=` at `wgt.short_listed_long`; یا `=`, and `-` at `wgt.long_listed_short`; تا `=` only; جا `=`, and `-` at `wgt.flex_unlisted`; بہہ (flow) as جا, its second ہ being no letter of its own. |
| Tests | WP-ENG-03; names contain `R-LEX-050`. Improved: `packages/engine/src/lexicon/reading-rules.ts`, switch `flexLists`; `packages/data/test/reading-rules.test.ts`. The lists apply to a word's own lexicon rows, and to each part of a compound (R-LEX-030), which is read as the word alone; a list-made reading cites every row of the word: a listed word's readings are replaced, an unlisted two-letter word in ا ی ے و ہ has its `x` split into `=` and a costed `-`. |

#### R-LEX-060 Three-letter words in final alif

| Field | Content |
|---|---|
| Status | legacy-only |
| Profiles | both |
| Source | `Scansion.cs:1846–1870`. A9: ہوا "air" and words like it are long at the end, rarely short (Thiesen §301). |
| Statement | A known three-letter word ending in ا also gets the reading `-=` (or `==` if it starts with آ), unless its first reading is already that or ends in `x` instead. |
| Applies | Words found in the lexicon, three letters after removing marks, ھ and ں. |
| Effect | One extra reading. |
| Cost | Parity: 0. Improved: `lex.alif_final` (A9), unless another row of the word gives the same weight. |
| Examples | دوا: `-=` *(oracle)*. Negative: ہوا keeps `-x` and gets no extra reading, because its first reading ends in `x` *(oracle)*. |
| Tests | `packages/data/test/lexicon-build.test.ts`; names contain `R-LEX-060`. The extra reading is stored in the lexicon artefact. Improved: its cost `lex.alif_final`, `packages/data/test/reading-rules.test.ts`; a cost, not a switch, so a cost variant measures it. |

#### R-LEX-070 A weight the user gives a word

| Field | Content |
|---|---|
| Status | proposed; built (#142) |
| Profiles | improved; the parity profile refuses it (`inp.own_weights_parity`) |
| Source | FR-TAQ-06; the maintainer's decision, 24 Dec 2026 (#142): the lexicon can be wrong (#242), and a poet must be able to say so. Not a claim about the word: it enters no lexicon (C-08). |
| Statement | A weight the user gives a word is the word's only reading in the scan. |
| Applies | One word of one line (`fixed`), or every word of the poem with that lexicon key (`ownWords`). The line's comes first. The word need not be in the lexicon. |
| Effect | The word's own reading that has the weight is kept. If none has, one more is added after them, of source `user`, at no cost. In it a final long vowel is flexible (R-WGT-020), since another line may need it short. The rules between words apply as to any reading (R-CRW-010 to R-CRW-040), but no rule puts a set weight in its place: دلِ, always `xx` by R-CRW-010, follows the weight given, as a two-letter word does before و (R-CRW-020) and the article (R-CRW-040). The word is no guess (R-RNK-040), and is offered no other spelling (R-ISL-040). A weight is 1 to 12 of `-`, `=` and `x`; another is an input error. |
| Cost | None. |
| Examples | ہم غریبوں کی آن بان میں کیا, with غریبوں given `-==`: *fits* khafif. An unknown word given `-=` in the place of تجھے: the line is checked, and fits what the known line fits. |
| Tests | `packages/data/test/own-weights.test.ts`, `apps/web/test/engine-host.test.ts`; names contain `R-LEX-070`. |

### Weights

#### R-WGT-010 Syllable shapes to weights

| Field | Content |
|---|---|
| Status | legacy-only |
| Profiles | both |
| Source | `Scansion.cs:409–456` (`assignCode`); letter-count scans `:668–1516`. |
| Statement | A lexicon entry's syllabification (`taqti`, syllables joined by `+` or space) is weighed syllable by syllable. |
| Applies | Every lexicon reading. |
| Effect | After removing marks, ھ and ں: a one-letter syllable is `-` (`=` if آ); a two-letter syllable is `=` (`=-` if it starts with آ); three, four and five letters use `lengthThreeScan` … `lengthFiveScan` (`:698`, `:811`, `:1003`). A word of one or two letters skips the split and uses R-LEX-050. Then R-WGT-020 adjusts the last syllable. A syllable of zero or more than five letters adds nothing (L-09 rejects it in the lexicon). Legacy quirks the port keeps: the length test and the final letter read the word the reader typed, not the row, so a variation reached through its parent is weighed with the parent's word, and a two-letter parent ignores the variation's syllables; where the legacy code indexes past the end of a string it throws, and the port throws the same exception. |
| Cost | None. |
| Examples | دشمن (دش+من) `==` *(oracle)*; باندھ `=-` *(oracle)*. |
| Tests | WP-ENG-03; names contain `R-WGT-010`. Port: `packages/engine/src/weights/legacy.ts`; parity: `docs/evidence/weights-parity.md`. |

#### R-WGT-020 Final long vowel is flexible

| Field | Content |
|---|---|
| Status | legacy-only (parity); decided for the improved profile (A1, 17 Dec 2026) and built there behind `loanFinalShort`, off by default until its cost is learned (#33; decided 20 Dec 2026) |
| Profiles | both |
| Source | `Scansion.cs:457–518` (lexicon words), `:3677–3687` (heuristic words). Against the exception: Thiesen §298 and §301, handbook §2.2, Faruqi 6.18.1.3. |
| Statement | A word-final `=` or `x` after ا ی ے و ہ ؤ becomes `x`. It stays `=` if the word is Arabic and ends in ا or ی, or Persian and ends in ا, and was not derived (R-LEX-020). |
| Applies | Every reading ending in a long vowel letter. In a row added from a source (ADR-049) a final ہ that is part of an aspirate is none: مینہ, split مِنھ, is `=` (Platts p. 1081, *miṅh*; #239). The language is that of any `mastertable` row found for the word so far (`Scansion.cs:1742`); plural and variation rows have none of their own. Thiesen lets every final long vowel be short; the handbook keeps a few loanwords always long (رہا "released"). Both find it rarer in Persian and Arabic loanwords than in native words; they differ on loanwords in ی (rare in Thiesen, almost always possible in the handbook). Decided for the improved profile, because the sources describe a tendency: no ban, and a higher cost for these loanwords. Parity keeps legacy's ban. |
| Effect | Last weight `x` or `=`. |
| Cost | Parity: 0. Improved, with `loanFinalShort` on (off by default, so the default keeps legacy's ban): the exception becomes a cost instead of a ban (A1): a reading the ban kept long also gets its final short at `wgt.loan_final_short`. A native word's final stays `x` at no cost, since the sources find shortening as common as not there (Thiesen §301). |
| Examples | راجا `=x`; دنیا (Arabic) `==` *(oracle: both shown as `==`)*. Negative: دل is not affected. |
| Tests | WP-ENG-03; names contain `R-WGT-020`. Improved: `packages/engine/src/lexicon/reading-rules.ts`, switch `loanFinalShort`, off by default until its cost is learned (#33); `packages/data/test/reading-rules.test.ts`. In the artefact a reading the ban kept is one of three letters or more ending in `=` after ا or ی; rows from legacy's exceptions table and R-LEX-060's extra reading are left alone. |

#### R-WGT-030 Final consonant cluster

| Field | Content |
|---|---|
| Status | confirmed (legacy has no general rule) |
| Profiles | improved (parity: legacy's readings, see Effect) |
| Source | Handbook §4.2; Thiesen §39; Faruqi 6.18.2.5; *Bahr-ul-Fasahat* (1927) p. 171, with دوست and زیست as its examples. Legacy: oracle runs (modes `assign`, `words` and `guess`, 11 Dec 2026) and its `exceptions` table. |
| Statement | Two consonants after a long vowel at word end form an overlong syllable `=-`, not `==`. |
| Applies | Words ending in vowel letter + two consonants with no vowel between them. The letters alone do not show that: کاغذ, عاجز and آتش have the same shape and are rightly `==`. Improved: a lexicon row of the word whose cluster is marked with a jazm (دوسْت); 161 rows. A row without the mark is read as its syllables say. Only the end of a word: inside one the first consonant keeps its short (دوستی `=-x`, انداختہ `==-x`), so derivation uses the row as it is. |
| Effect | `=-`; the final short may be dropped at line end (R-MTR-002). Legacy reads such a word `=-` only when its `exceptions` table lists it (دوست, گوشت). Otherwise `assignCode` weighs the lexicon syllables `==` (دوست), or `=--` with a jazm (دوسْت), and the letter-count guesswork gives an unknown word `==` (کارد). An earlier version of this entry called the rule legacy-only; the oracle shows it is not. |
| Cost | None. |
| Examples | دوست `=-` *(oracle, from the exceptions table; read `==` before و by R-CRW-020)*; کارد `==` *(oracle, guesswork)*. Improved: پوست, دریافت and کارڈ `=-`, `==-` and `=-`, where the rows as legacy weighs them give `=--` and `==--`; دوست only `=-`, split دوسْ, ت. |
| Tests | Legacy behaviour: `packages/engine/test/weights.test.ts`; names contain `R-WGT-030`. Improved: `closedCluster` in `packages/engine/src/lexicon/reading-rules.ts`; `packages/engine/test/reading-rules.test.ts`, `packages/data/test/reading-rules.test.ts`. |

#### R-WGT-040 Overlong syllables

| Field | Content |
|---|---|
| Status | legacy-only |
| Profiles | both |
| Source | `Scansion.cs:444–451` (two-letter syllables starting with آ), `:698–1516`. |
| Statement | A long vowel followed by a consonant in one syllable scans `=-`. |
| Applies | Syllables such as کار، یار، آج. |
| Effect | `=-`. Before a vowel-initial word the short can join it (R-CRW-030). |
| Cost | None. |
| Examples | کار `=-`, یار `=-`, آپ `=-` *(oracle)*. |
| Tests | WP-ENG-03; names contain `R-WGT-040`. |

#### R-WGT-050 Noon ghunna adds no weight

| Field | Content |
|---|---|
| Status | legacy-only (ں, and ن with jazm in the letter-count scans); the ں-final variant of a ن entry is proposed, and built into the lexicon artefact for the improved profile (WP-DAT-07); a misread نْ is confirmed (handbook §1.2) and corrected for the improved profile (#305) |
| Profiles | both |
| Source | `Scansion.cs:413–414` (ں removed before weighing), `:521–667` (`NoonGhunna`, called from `:807`, `:999`, `:1513`), `:1884–1920` (ں looked up as ن). Improved, for نْ: handbook §1.2, "in general" the nasal ن "can occur only after long vowels", but for "a group of mostly Indic words in which [it] occurs in the first syllable"; its glossary has افرنگ `==-`. |
| Statement | ں never counts as a letter. ن with a typed jazm after a vowel letter is read as nasal and loses its syllable. Improved: after a short vowel in any syllable but the first, ن is a full letter; after a long vowel it adds nothing, however long the syllable. |
| Applies | ں everywhere. The ن case only for three- to five-letter words weighed by the letter-count scans, with jazm typed on that ن. Improved: a 2015 reading whose lexicon split has نْ before the last consonant of a unit, where legacy (a) takes a consonant و, ہ or ی before a short vowel for a vowel, in a unit after the first, or (b) has no case for the nasal, in a five-letter unit with a long vowel. Rows from published sources are read as written. |
| Effect | Examples from the code: ہنس `=`, ہنسا `-=`, باندھ اونٹ `=-`. Improved: (a) `=` becomes `=-`; (b) `-==` becomes `-=-`. The 2015 reading stays for the parity profile alone (ADR-049). |
| Cost | Parity: 0. Improved: the ں-final variant of a ن entry costs `lex.noon_variant`. |
| Examples | Improved: خاوند, فرہنگ, سرونٹ `==-` (parity `==`); چھلانگ `-=-` (parity `-==`); ہنسلی `=x`, its first syllable nasal, stays. جہاں = جہا for weighing. اونٹ `=-` *(oracle)*. Variant: خون `=-` gives خوں `=`; a reading that does not end in a short keeps its weight (تراسن `-==`, تراسں `-==` *(oracle)*). |
| Tests | WP-ENG-03; the misread نْ: `packages/data/test/noon-cluster.test.ts` (61 readings corrected; the parity profile held to the oracle's lookups); `packages/data/test/lexicon-build.test.ts` for the variant; names contain `R-WGT-050`. The variant is built for every ن key without a ں twin from the readings legacy can see and from its sourced `n:` rows (رمضاں `--=` beside `==`; ممنوں `==`, whose ن word has only such a row, no longer goes on to R-LEX-020; #268), and stored shadowed (source `noon-ghunna`): legacy reaches a ں word only through R-LEX-020 at lookup time, for words of more than three letters, and marks it modified, so a final long can become flexible (زمیں `-x` *(oracle)*, variant `-=`). The parity profile keeps that path (issue #86). Improved: the lookup reads the variant at `lex.noon_variant` (provisional 1), behind the switch `lookupNoonVariant`; with it off, such a word goes on to derivation (`packages/data/test/improved-lookup.test.ts`). |

#### R-WGT-060 Do-chashmi he adds no weight

| Field | Content |
|---|---|
| Status | legacy-only |
| Profiles | both |
| Source | `Scansion.cs:413–414`, `:3647`, and every letter-count scan. |
| Statement | ھ (U+06BE) is removed before letters are counted. |
| Applies | Everywhere. |
| Effect | بھائی weighs as بائی. |
| Cost | None. |
| Examples | بھائی `=x` *(oracle)*, باندھ `=-` *(oracle)*. |
| Tests | WP-ENG-03; names contain `R-WGT-060`. |

#### R-WGT-070 Tashdid

| Field | Content |
|---|---|
| Status | legacy-only (always doubled, unknown words only); optional doubling confirmed (A6); built (improved) |
| Profiles | both |
| Source | `Scansion.cs:3261–3305` (`removeTashdid`), called from `:3647`. Handbook §2.4: the mark is often not written and must still be assumed (رکھا, دکان, شکر); §7 has it among the things to try. Thiesen §312: elsewhere, doubling for the metre is "very rare". |
| Statement | A letter with typed shadda is doubled: the first copy closes the syllable (jazm), the second opens the next (zabar). |
| Applies | Parity: unknown words weighed by the letter-count scans. Improved, a word of the lexicon: its rows say whether a letter is doubled. A word that verse uses both ways has a row for each (رکھا, دکان, شکر), so no mark is needed for the doubled one; a typed shadda removes the rows that show its letter undoubled, keeps those that do not say (R-LEX-010), and adds no reading (FR-TAQ-05). Improved, a guessed word: the letter is doubled, and the undoubled reading stays at a cost. |
| Effect | One more closed syllable. |
| Cost | Parity: 0. Improved: `licence.tashdid_dropped` for the undoubled reading of a guessed word; none for a word of the lexicon. |
| Examples | محبّت with shadda: مح-بت. Improved: محبت is `-==` with the shadda typed or not; دکان is `-=-` or `==-`. |
| Tests | Names contain `R-WGT-070`. Parity: `packages/engine/test/weights.test.ts`. Words of the lexicon: `packages/data/test/typed-marks.test.ts`. Guessed words (WP-ENG-10): the model reads the letter twice, the first copy ending a long syllable, and the readings without the doubling are added at `licence.tashdid_dropped`; `packages/data/test/g2p.test.ts`. No undoubled reading is added to a word of the lexicon: the sources let an unwritten shadda be read, not a written one be left out (maintainer, 26 December 2026). |

#### R-WGT-080 Glides and silent و

| Field | Content |
|---|---|
| Status | confirmed |
| Profiles | improved |
| Source | Glide: handbook §4.3; Thiesen §305, who also reads ہوئی as one long in early verse. Silent و: handbook §4.2; Faruqi 6.18.2.3; Platts §1. §6 "Weights". Legacy has these only where the lexicon lists them. |
| Statement | ئ between vowels is a glide (ہوئی `-x`). و after خ before ا or ی is silent (خواب `=-`, خود `=`). |
| Applies | Unknown words, and derived forms where a suffix rule weighs letters. In the improved profile derivation takes the stem's lexicon reading and legacy's suffix codes, so only unknown words are left (see Tests). |
| Effect | Silent و: neither خ nor و adds a weight of its own; خ opens the syllable of the vowel after them. Glide, with و before the ئ: the letter before the و is a short syllable and the و adds nothing, which is what `-x` for ہوئی means. A letter typed with a shadda keeps R-WGT-070's reading instead. |
| Cost | The guess's own (R-G2P-001); the rule adds none. Earlier drafts named a cost for each half, but the model already prices the reading from words like it. |
| Examples | ہوئی `-x` (the proposed rule, for an unknown or derived word). The و is not always silent (خواتین `-==`), so the rule offers a reading and removes none. Legacy differs: lookup gives `-x` and `=x`, from its exceptions table; guesswork gives `=x` *(oracle, `words` and `guess`)*. |
| Tests | `packages/data/test/g2p.test.ts`; names contain `R-WGT-080`. Built in `packages/engine/src/g2p/guess.ts` (WP-ENG-10): where the letters allow it, the best reading with the و quiet is always among the guesses and names the rule, even if the model alone ranks it below the fifth. Derived forms (R-LEX-020) take their weights from the stem's lexicon reading and its suffix rules, not from letter counts (ہوائے `-=x`, فرمائیں `==x`; the split کمخواب `==-` from خواب `=-`), so only guessed words need the rule. |

#### R-WGT-090 The letters under each weight

| Field | Content |
|---|---|
| Status | proposed; built |
| Profiles | both |
| Source | The lexicon's `syllables` column (L-04), cut by the weights of R-WGT-010; serves the taqti grid (§8 "Web app views"). |
| Statement | A lexicon reading gives the letters of each of its weights. A short has one letter and a long has two. |
| Applies | Readings from base, plural and variation rows, and the ں variant of a ن entry (R-WGT-050). Exception rows and the extra reading of R-LEX-060 have no split of their own; derived, compound and guessed readings have none. For these see R-WGT-091. |
| Effect | The lexicon's units may hold several weights (مُکا `-=`), so each unit is cut by the weight its own scan gives it. آ is a long by itself; ھ, ں and a nasal ن (with jazm after a vowel, R-WGT-050) stay with the letter before them. There is no split where the units do not spell the key (a variation read through its parent is another spelling), do not weigh what the reading does, or do not have the letters the weights need. نہ and مہ may stand for نھ and مھ, one letter as in R-WGT-091 (انہوں: اُ, نھوں). In the improved profile rows of one weight share a reading, and a row without a split takes that of another: باندھ `=-` is an exception, and its base row gives بانْ, دھ. A syllable the rows spell with different marks is given without marks (گِلا, گَلا: گ, لا), and there is no split if the letters differ. In the parity profile a reading changed by a cross-word rule has none. No weight, match or cost depends on it. |
| Cost | None. |
| Examples | کتاب `-=-`: کِ, تا, ب. باندھ `=-`: بانْ, دھ. زمیں `-=`: زَ, مِیں. None: دوست `=-`, an exception whose base row weighs `=--`. |
| Tests | `packages/data/test/syllables.test.ts`: every split in the built lexicon put together is its row's column. Names contain `R-WGT-090`. |

#### R-WGT-091 Letters shared out by the weights alone

| Field | Content |
|---|---|
| Status | proposed; built |
| Profiles | both |
| Source | The letter counts of R-WGT-090. The maintainer decided on 17 December 2026 that the split may be shown if it always says that it comes from a rule, and on 24 December 2026 that a word read short must not stand whole in one cell. The readings of a spelling have no published source; the lexicon's own splits are what they are checked against. |
| Statement | Where no lexicon row splits a reading, its letters are shared out by its weights, if there is only one way: a short takes one letter, a long two, and آ is a long by itself. A hamza with its vowel at the end may be a short (جائے `=-`). Where this does not use every letter once, one spelling may be read otherwise, if only one such reading does: a و or ی after a first short is silent (میری `-x`); a ن between a long vowel and a consonant is nasal and stays with the vowel (باندھتے); مہ or نہ before a vowel is one letter (تمہیں). ؤ at the end is a long by itself (جاؤں). |
| Applies | Readings of two weights or more without a split by R-WGT-090: exceptions, derived, compound and guessed readings. Not a reading that a cross-word rule changed in the parity profile. |
| Effect | `ruleSyllables` on the reading, beside `syllables`, which stays null: the two are never mixed. It is not a source (C-08): it is never written to the lexicon, no weight, match or cost depends on it, and the taqti view shows these letters in another colour and says that they come from a rule and may be wrong. It gives no vowel marks. ھ and ں stay with the letter before them. There is none where a letter is left over or missing (any other silent letter, or a doubled one), under a typed shadda, for a word with للہ (its long vowel is not written), or where ے would be a short by itself. A silent and a doubled letter in one word can cancel out, and the split is then wrong (دوپٹہ `-=x`). With a guessed weight that is wrong, so is the split. |
| Cost | None. |
| Examples | میرا `=x`: می, را. آئے `==`: آ, ئے. میری `-x`: م, ری. جائے `=-`: جا, ئے. باندھتے `=-x`: بان, دھ, تے. None: دوست `=-`, شبیر `==-`. |
| Tests | `packages/engine/test/letters.test.ts`, by hand; `packages/data/test/syllables.test.ts`: of the lexicon's own splits of two weights or more the rule gives over 80%, and fewer than one in a thousand of those break elsewhere; `apps/web/test/taqti-model.test.ts`: on Ghalib's development lines the grid cells without letters fall from 16.5% to 0.9% (2.3% before the other spellings were read), and 16.1% are marked as by rule. Names contain `R-WGT-091`. |

### Unknown words

#### R-G2P-001 Guessed readings

| Field | Content |
|---|---|
| Status | proposed; built (WP-ENG-10) |
| Profiles | improved |
| Source | ADR-009; §6 "Unknown words". The method is a joint-sequence model. The guesses are statistics of the lexicon's own rows, not a source for a fact about a word (C-08). |
| Statement | A word that no other source reads, or that is read only as two known words put together, gets up to five readings guessed from its letters, the likeliest first. |
| Applies | Words with no reading from R-LEX-001's other sources, or only from a compound split with no ZWNJ (R-LEX-030), of at most 20 letters (a letter typed with a shadda counts twice in its doubled readings), all of which the lexicon's words use. Not a word in final ئ before another word where the lexicon has it in ئی (R-NRM-016). A hamza of izafat is taken off first (R-NRM-014, R-NRM-016). |
| Effect | Each reading has source `g2p`, and the word confidence `model` and the diagnostic `lex.guessed_word`. The line's level follows R-RNK-040. |
| Cost | `lex.model` plus −log2 of the reading's probability among the word's, to the nearest whole bit, at most 7. |
| Examples | اڑنے `=x`, بتاؤ `-=x`, میخانے `==x`: the first guesses for words of Ghalib's that the lexicon does not have. |
| Tests | `packages/data/test/g2p.test.ts`; names contain `R-G2P-001`. Accuracy (BM-ACC-04) and the effect on lines: `docs/evidence/unknown-words.md`. |

#### R-G2P-900 Legacy letter-count heuristics

| Field | Content |
|---|---|
| Status | legacy-only |
| Profiles | parity |
| Source | `Scansion.cs:3641–3689`; scans `:668–1516`. |
| Statement | An unknown word of one to five letters is weighed by letter count and typed marks. Letters are counted with ھ and ں kept and marks (shadda included) left out; the scan then runs on the word with ھ and ں removed and shadda doubled (R-WGT-070). |
| Applies | Words with no reading from R-LEX-001 steps (1)–(5). |
| Effect | One letter: `-` (`=` for آ). Two: R-LEX-050. Three to five: `lengthThreeScan` … `lengthFiveScan`, with R-WGT-050. A final `=` after ا ی ے و ہ ؤ becomes `x` (`:3679–3686`). No code when the word has more than five letters, or when a scan sets none (some five-letter shapes with typed marks). |
| Cost | Parity: 0. |
| Examples | *(oracle `guess`)* محبّت `-=-`; کھلا `-x`; ابھرتا and پھولوں have six letters with ھ and ں counted, so no code (then `---`); ببیَبب has five, but its scan sets no code. |
| Tests | WP-ENG-03 (`guessCode`); in lookup order, `packages/data/test/lookup-time.test.ts` (oracle fixture `packages/data/test/fixtures/lookup-time.jsonl`, `words` mode); names contain `R-G2P-900`. |

#### R-G2P-910 Last resort `---`

| Field | Content |
|---|---|
| Status | legacy-only |
| Profiles | parity |
| Source | `Scansion.cs:3690–3724`. Legacy also writes the word to the `unassigned` table (`:3696–3718`); Zihaf logs nothing (C-05). |
| Statement | A word that still has no reading gets `---`. |
| Applies | Words of more than four letters with no heuristic code and no compound split, and any other word with an empty code. |
| Effect | Code `---`. When the compound split was tried (more than four letters), legacy keeps the split's new, empty `Words` (`:3185`, `:3258`), so the word's length is 0 (R-CRW-010 reads it); otherwise its letter count. |
| Cost | Parity: 0. |
| Examples | ززززززز `---` *(oracle)*. |
| Tests | `packages/data/test/lookup-time.test.ts` (oracle fixture `packages/data/test/fixtures/lookup-time.jsonl`, `words` mode); names contain `R-G2P-910`. |

### Cross-word

The legacy order is: Arabic article, izafat, ataf, alif-wasl (`Scansion.cs:3749–4002`). Izafat and ataf *replace* the previous word's codes; alif-wasl *adds* readings. In the improved profile ataf and alif-wasl keep the plain reading, while a typed izafat mark and the article after a typed vowel still replace it (§6, "Stage 4"), so it differs from legacy here by design.

#### R-CRW-010 Izafat after a consonant-final word

| Field | Content |
|---|---|
| Status | legacy-only (parity); improved-profile conditions proposed |
| Profiles | both |
| Source | `isIzafat` `Scansion.cs:253–264`; `:3822–3890`. |
| Statement | A word ending in zer (U+0650), hamza (U+0654) or ۂ is in izafat: its last syllable gains a flexible vowel. |
| Applies | The mark must be typed (implied izafat is R-CRW-012). Legacy applies it to the last word of a line too *(oracle)*; the improved profile does not. |
| Effect | Known two-letter word: `xx` (`:3834–3837`); "two-letter" is legacy `Words.length`, which derivation can set to another value (R-LEX-020). Otherwise a final `-` becomes `x`; a final `=` or `x` becomes `-x` (`:3857–3866`). A word without lexicon IDs (only readings given from outside; guesswork adds ID −1) takes the same changes without the two-letter case (`:3870–3886`). Legacy replaces the plain code. Improved: the same weights, from the letter count; the plain reading is replaced too, because a typed mark only removes readings (R-LEX-010); the boundary after the word is *vowel carried* (R-MTR-010), and the final `x` becomes two edges, short and long. |
| Cost | Parity: 0. Improved: `licence.izafat_long` when the `x` is read long. |
| Examples | غمِ دل: غمِ `xx` *(oracle)*, read `-=` in a metre; شبِ وصل: شبِ `xx` *(oracle)*, read `-=`. |
| Tests | `packages/engine/test/lattice.test.ts` (parity) and `lattice-improved.test.ts` (improved); names contain `R-CRW-010`. Oracle mode `crossword`: fixture `packages/engine/test/fixtures/crossword.jsonl`. |

#### R-CRW-011 Izafat after a vowel-final word

| Field | Content |
|---|---|
| Status | legacy-only (parity); improved: the consonant و confirmed, its cost provisional; other conditions proposed |
| Profiles | both |
| Source | `Scansion.cs:3840–3862`. Handbook §3.2: on و, usually a syllable of its own (کوئے *kū-e*), but sometimes و is a consonant, which "usually happens" when it has the sound *au*, "as indicated by a zabar" (جو, *ja-ve*); Platts p. 242, پرتو: *partau*, "partav (when followed by iẓāfat)"; on ی, usually ī becomes a consonant (شوخیِ *sho-xi-ye* `=-x`), and "in these rather rare cases" stays long (ساقیِ ازل *saa-qii-e* `==-`). On silent ہ, its exercise notes (ghazal 17, verse 5) scan صدمۂ یک as *sad-ma-he yak*, `=-x`. |
| Statement | After a long vowel, izafat adds a flexible syllable. |
| Applies | Known words ending in ا or و with final `=`/`x`: the last weight becomes `=x`. Ending in ی: the last weight becomes `-x`, and the old code with `x` appended is added after the word's other readings. Ending in ے, ہ or ۂ: `-x`. |
| Effect | As stated. Improved: as R-CRW-010; and a word ending in و, but not one of two letters (`xx` already), may also end `-x`, the و read as a consonant. That is the usual reading where every lexicon row of that weight has a zabar before the و in its split (پرتو, رہرو), and the vowel the rare one. |
| Cost | Parity: 0. Improved: as R-CRW-010, and `licence.izafat_long` once more for the consonant و, or after a zabar for the و read as a vowel. |
| Examples | شوخئ تحریر (R-NRM-900 turns شوخئ into شوخیٔ): looked up as `=x`, شوخیٔ gets `=-x` and `=xx` *(oracle, `words`)*. زندگیِ دل: زندگیِ `=--x` and `=-xx` *(oracle, `words`)*, read `=-=-` in a metre. |
| Tests | `packages/engine/test/lattice.test.ts` (parity) and `lattice-improved.test.ts` (improved); on looked-up words `packages/data/test/izafat-hamza.test.ts`; names contain `R-CRW-011`. Oracle mode `crossword`: fixture `packages/engine/test/fixtures/crossword.jsonl`. |

#### R-CRW-012 Implied izafat

| Field | Content |
|---|---|
| Status | confirmed (A5); built, switch `impliedIzafat`. The cost and the limits below are provisional |
| Profiles | improved |
| Source | §6 "Cross-word"; handbook §3.2 for the weights, and for what izafat joins: it is "borrowed from Persian", stands "between two nouns" or "between a noun and an adjective", and is "commonly used both with Persian nouns and names and with Arabic ones as well"; §7: an izafat may be present "even if it is not written". Faruqi ch. 10 (p. 164): taqti' goes by the letters heard, not the letters written. The function words: Platts' grammar [R55] §37 (p. 37), §43 (p. 43), §155 (p. 127), §§244–245 (p. 199), §247 (pp. 200–201). That origin stands in for the part of speech, and the limits, are Zihaf's own (ADR-041). |
| Statement | Between two words where izafat is likely but no mark is typed, the izafat reading is added at a cost, and the result says so. |
| Applies | A word that is not the line's last, whose last letter is typed bare and is not ا, آ, ے, ۓ, ں, ؤ, ئ or ۂ. A final و takes one only where every lexicon row of one of its weights has a zabar before it, and then as a consonant, `-x` (رہروِ منزل; handbook §3.2, R-CRW-011): after a long vowel the izafat is a letter of its own (آہوئے), and پہلو, *pahlū* or *pahlav*, is not settled. Both it and the next word are in the lexicon with a Persian or Arabic origin, one that came through them (Turkish, Greek, Hebrew, Pahlavi, Avestan), or no origin but *unknown*. A plural or a variant has its base's origin (رموز, of رمز). A word derived by its ending (R-LEX-020) passes when every word it is made from does (رسوائی, of رسوا). A plural or derived word made the Urdu way, in وں, یں, یاں, ؤں, ئیں or ے (علموں, افسانے), does not; a variant is another spelling, so its ending says nothing (فزوں). A word in ں is also its ن word where the lexicon has one (R-WGT-050), and has that word's origin even if its own spelling is an Urdu plural or a verb form: جنوں is جنون, madness, and not only a plural of جن. Nothing but space stands between the two. The و that joins two words is neither. **Function words:** postpositions of case (کا, کے, کی, کو, سے, میں), prepositions and conjunctions stand on neither side; ہر, چند, بعض, بے and من take no izafat but may follow one, بے (جذبۂ بے اختیار) whatever origin the lexicon gives it. Left off, because they are nouns or names too: در, پر, علی, نے. The list is in `packages/engine/src/api/implied-izafat.ts`. A next word typed with its own hamza is the word without it: حسرت جلوۂ دیدار has حسرتِ, as with جلوہ. |
| Limits | A match may supply at most three, enough for a line such as Ghalib's حبابِ موجۂ رفتار ہے نقشِ قدم میرا; a metre whose cheapest reading supplies more is read as typed. Hindi and zamzama metres are always read as typed: they take so many patterns that the extra syllable lets in prose and broken lines. Free verse (R-POEM-030) is read as typed. In islah a metre the scan fits with an izafat supplied is as the scan has it, and every other metre is read as typed, since an izafat that takes the place of an edit hides the broken word. |
| Effect | Same weights as R-CRW-010/011; the plain reading stays. A match that uses it has `impliedIzafat`: the words with the mark they lack, and the line with the marks in. The mark is a hamza on a silent ہ (قطرۂ), else a zer (راہِ). A ہ is silent when the reading ends flexible, the word has more than two letters and no ا stands before it. A ZWNJ typed at the word's end is left out of the spelling. The text changes only if the writer asks. The user can refuse the izafat after a word (FR-TAQ-06): none is supplied there, in the scan, the poem and islah, and one that is typed stays. On the site each has a yes and a no under the sign of its misra and in the panel of its words ([§@sec-web-views]). |
| Cost | `licence.izafat_implied`, 1, provisional: no source gives one (A5), and learning it is #33. |
| Examples | دل ناداں (B13): دلِ `-x` added, and the line fits khafif. حجاب رخ لیلا: حجابِ رخِ لیلا. |
| Known errors | Some broken lines fit with an izafat that makes no sense. A verb spelt like a noun in ں may be given one, آئیں as آئین, دیں as دین: the lexicon cannot tell which is meant, and the plain reading, which costs less, comes first where it fits (#289). Persian and Arabic words outside Platts' lists that seldom take izafat (یعنی, ورنہ, شاید) can be given one. A word of another origin, or none the lexicon has, is not given one (#267). A Persian or Arabic word whose only rows are of an Indic word spelt alike counts as Indic, until it has a sourced row of its own, as جام, a cup, and بلا, affliction, now have (#285), and لنگی, lameness (#290). |
| Tests | `packages/engine/test/implied-izafat.test.ts`, `packages/data/test/implied-izafat.test.ts`, `packages/data/test/refuse-izafat.test.ts`, `apps/web/test/izafat-choice.test.tsx`, `apps/web/test/taqti-model.test.ts`, `apps/cli/test/cli.test.ts`; names contain `R-CRW-012`. How often it is right and wrong: `docs/evidence/generated-corpora.md`, "Izafat with no mark typed". |

#### R-CRW-013 A doubled last consonant before izafat and و

| Field | Content |
|---|---|
| Status | confirmed (#239); built |
| Profiles | improved |
| Source | Thiesen §110 (p. 56): doubled consonants are very common in Arabic words, and the poets "let such words have single or double consonants as the metre requires". Platts prints the doubled letter where a vowel follows: *ahamm-ĕ-umūr* (p. 110), *aqall-i-darja* and *aqall-o-aks̤ar* (p. 63); and *muḥibb*, "vulg. *muḥib*" (p. 1007). Handbook §3.2 has it for Arabic words of two letters (فن, *fa-ne* or *fan-ne*), "sometimes, though not so often" before و too, and says that a longer word never does it. Platts and the verse are against that last point: Ghalib's مُحبِّ چار یار is printed with the shadda, and Mir's مستحق لعنت and Nasikh's محل جام fit their poems only with it. |
| Statement | An Arabic word that ends in a doubled consonant may have both letters before the vowel of izafat or و: the first closes the word's last syllable, the second opens the next. |
| Applies | A word with a lexicon row whose split ends in a shadda (مُ, حِبّ), and any word with a shadda typed on its last consonant. Not a last letter ا, و, ی, ے or ہ. A two-letter word is `xx` already (R-CRW-010, R-CRW-020), which holds both. |
| Effect | A final `=` becomes `=x`, beside `-x`. A typed shadda leaves `=x` alone: محبِّ `-=x`, خطِّ `=x`. The zer and the shadda may be typed in either order. Without a vowel after it the letter is single. |
| Cost | None of its own: the sources let the metre decide. As R-CRW-010 and R-CRW-020 for the vowel. |
| Examples | محبِ `--x` or `-=x`; مستحقِ لعنت `=-=-`; محلِ جام `-=-`. Negative: نظرِ is `--x` only (handbook §3.2). |
| Tests | `packages/engine/test/lattice-improved.test.ts`, `packages/data/test/joined-finals.test.ts`; names contain `R-CRW-013`. |

#### R-CRW-020 Ataf

| Field | Content |
|---|---|
| Status | legacy-only (parity); improved: after a long vowel confirmed, its cost provisional |
| Profiles | both |
| Source | `Scansion.cs:3894–3967`; `isConsonantPlusConsonant` `:266–284`. Improved: handbook §3.3 (و after ا, ی, ے, و and ہ); Thiesen §54 (the conjunction is short, very often long). |
| Statement | The conjunction و joins the previous word: it adds a short vowel to that word's last syllable and loses its own syllable. |
| Applies | The token is exactly و and is not the first word. Improved: not after a word in izafat (R-CRW-010/011), which already gives that boundary its vowel. |
| Effect | Previous word ends in ا or ی: nothing changes and و keeps its code. Ends in ے, و, ہ or a consonant: final `=`/`x` becomes `-x`, final `-` becomes `x`, and و's code is emptied. A two-letter word of two consonants becomes `xx`. Improved: the same weights as an extra reading, the plain one stays; the boundary after the word is *vowel carried* (R-MTR-010), و then has an empty edge, and the final `x` becomes two edges, short and long. Two readings legacy has not: a final ی may join و too, ending `-x` (شادی و as *shā-di-yo*, which the handbook finds only sometimes); and a و that stays apart after a word ending in a vowel (ا ی ے و ہ ؤ) is `x`, not `-`. After a consonant, and after another و, a separate و stays `-`. |
| Cost | Parity: 0. Improved: `licence.ataf_long` when the `x` is read long, and once more for joining a final ی, so that join costs one short and two long. Cost learning does not count the join. |
| Examples | دوست و دشمن: دوست `=x`, و empty *(oracle, `words`)*, read `==`; مے و مینا: مے `-x` *(oracle)*, read `-=`. Improved: صوفی و ملا read `=--==` (Iqbal, رہ گئے صوفی و ملا کے غلام اے ساقی, ramal). |
| Tests | `packages/engine/test/lattice.test.ts` (parity) and `lattice-improved.test.ts` (improved); names contain `R-CRW-020`; through the lexicon, `packages/data/test/ataf.test.ts`. Oracle mode `crossword`: fixture `packages/engine/test/fixtures/crossword.jsonl`. |

#### R-CRW-030 Alif-wasl

| Field | Content |
|---|---|
| Status | confirmed; its cost is provisional, since no source says when grafting is disliked (A4) |
| Profiles | both |
| Source | `Scansion.cs:3971–4002` (`taqtiWordGraft`); the extra readings join the word's readings in `findMeter`, `:370–399`. Handbook §3.1; Faruqi 6.18.1.5 and ch. 10, "الف موصولہ"; Thiesen §287 (rarer in Urdu than leaving the words apart). Faruqi also allows it after a final vowel other than ا; the handbook calls that "very rare" (§3.1), so the rule leaves it out; building it is not planned. |
| Statement | When a word ends in a consonant and the next word starts with ا or آ, the consonant may open the next word's first syllable. |
| Applies | Previous word's last letter is not ا ی ے و ہ ؤ; next word starts with ا or آ. Legacy does not check the caesura (R-MTR-010) or whether the alif may be dropped. |
| Effect | Parity: a final `=` becomes `-`, a final `-` is dropped, a final `x` gives nothing; each result is added as an extra reading after all the word's readings; the next word is unchanged. The rule runs last, so it also applies to a word R-CRW-040 has just changed, before an article word *(oracle: دارُ السلام adds `=-`)*. A reading equal to the word's first one is not added to the lattice (`findMeter`, `:337–399`). Improved: the same weights as an extra reading, the plain one stays, and the boundary becomes *consonant carried* (R-MTR-010); not after a word R-CRW-040 changed, whose article has no alif left to drop. |
| Cost | Parity: 0. Improved: learned key `licence.alif_wasl`, with a floor above 0, so it never wins a tie for free. |
| Examples | دل اب: دل `-`, اب `=` *(oracle)*. دل آیا: دل `-`, آیا `==` *(oracle)*. Negative: کوئی اب, no graft after a vowel *(oracle)*. |
| Tests | `packages/engine/test/lattice.test.ts` (parity) and `lattice-improved.test.ts` (improved); names contain `R-CRW-030`. Oracle mode `crossword`: fixture `packages/engine/test/fixtures/crossword.jsonl`. |

#### R-CRW-040 Arabic article

| Field | Content |
|---|---|
| Status | legacy-only (parity); improved-profile conditions proposed |
| Profiles | both |
| Source | `Scansion.cs:3749–3817`. |
| Statement | When the next word starts with ال and the previous word ends in a typed zabar or paish, the ل of the article closes the previous word's last syllable and the article's alif is silent. |
| Applies | The vowel mark must be typed on the previous word's last letter. |
| Effect | Previous word: vowel-final, last weight becomes `=`; consonant-final two-letter word of two consonants becomes `…==`, other two-letter words `…=`; a final `=`/`x` becomes `-=`, a final `-` becomes `=`. Next word: first weight removed from every reading. Improved: the same; the plain readings of both words are replaced, because the rule needs a typed vowel (R-LEX-010), and the boundary stays plain. |
| Cost | Parity: 0. Improved: none (the article is spelt). |
| Examples | دارُ السلام: دارُ `==`, السلام `-=-` *(oracle)*. Negative: فی الحال with no mark typed, no change *(oracle)*. |
| Tests | `packages/engine/test/lattice.test.ts` (parity) and `lattice-improved.test.ts` (improved); names contain `R-CRW-040`. Oracle mode `crossword`: fixture `packages/engine/test/fixtures/crossword.jsonl`. |

### Metres

Legacy compares each reading path against four forms of every metre (`codeTree.cs:270–272`): as written (R-MTR-001), with an extra final short (R-MTR-002), with a short at the caesura and at the end (R-MTR-004), and with a short at the caesura (R-MTR-003). A caesura is `+` in the pattern; 9 of the 129 metres have one (`Meters.cs:153–282`).

#### R-MTR-001 Pattern as written

| Field | Content |
|---|---|
| Status | legacy-only |
| Profiles | both |
| Source | `codeTree.cs:279–316` (`checkCodeLength`), `:524–531` (`isMatch`). |
| Statement | A line fits a metre if its weights, joined, have the pattern's length and agree at every position, where `x` agrees with both `=` and `-`. |
| Applies | Every metre in the catalogue. |
| Effect | Match or no match. Parity: a reading path whose first reading is empty never matches, because legacy's word check fails while nothing has been read (`codeTree.cs:534`); an empty reading later in the line is fine. |
| Cost | None. |
| Examples | The four Ghalib ghazals in `docs/evidence/oracle-validation.md`, 35/37 lines. A first word read as empty, then `-===` four times: no match in parity (oracle, mode `metre`). |
| Tests | `packages/engine/test/matcher.test.ts`, `packages/engine/test/catalogue.test.ts`, `packages/data/test/matcher-parity.test.ts` (oracle fixture `packages/engine/test/fixtures/metre.jsonl`); names contain `R-MTR-001`. |

#### R-MTR-002 Extra final short

| Field | Content |
|---|---|
| Status | confirmed; decided for ہزج مثمن سالم (A7, 17 Dec 2026) |
| Profiles | both |
| Source | `codeTree.cs:270` (`meter + "-"`), `:317–355`. Faruqi 6.18.2.6; handbook §6.1; Thiesen §41 and §187. |
| Statement | A line may end with one extra short syllable. |
| Applies | Parity: every metre. Improved: metres whose catalogue entry allows it (A7). The handbook allows it in every metre except ہزج مثمن سالم; Thiesen allows it there too (Appendix One, no. 84). Decided: the handbook, because it speaks of Urdu verse and he of Persian. |
| Effect | Pattern plus a final `-`. Parity: only `-` fills the extra short, not `x`, because legacy's word check requires a word ending there to end in `-` (`codeTree.cs:617–624`); the exception for metres with a caesura is under R-MTR-003. Improved: only metres whose entry lists `final_short`, and `x` fills the extra short like any short. Handbook §6.1 has it "almost always" a one-letter syllable, or hamza and a vowel, so an open vowel there costs more: a flexible last syllable (ہوتا, میں), or a vowel R-LEX-050 or R-WGT-020 reads short. ئ or ؤ must be written (decided 20 Dec 2026): چاہئے and جاؤ are free, چاہیے is not. کہ and نہ are short by themselves. The cost changes the order of matches, never which metres fit. |
| Cost | Parity: 0. Improved: `licence.final_short`, and `licence.final_short_open` more for an open vowel (the floor of 1 until learned, #33). Free verse (R-POEM-030) and islah (R-ISL-010) pay both too. |
| Examples | A line ending in دوست `=-` fits a metre ending `=`. |
| Tests | `packages/engine/test/matcher.test.ts`, `packages/engine/test/catalogue.test.ts`, `packages/data/test/matcher-parity.test.ts` (oracle fixture `packages/engine/test/fixtures/metre.jsonl`), `packages/data/test/matcher-improved.test.ts`, `packages/engine/test/reading-rules.test.ts`, `packages/engine/test/free-verse.test.ts`, `packages/data/test/reading-rules.test.ts`; names contain `R-MTR-002`. |

#### R-MTR-003 Short at a caesura

| Field | Content |
|---|---|
| Status | confirmed |
| Profiles | both |
| Source | `codeTree.cs:272` (`+` → `-`), `:395–433`. Handbook §6.1, which names eight metres; Thiesen §187 ("quite rare"). |
| Statement | The first half-line of a metre with a caesura may end with one extra short. |
| Applies | Metres with `+`. The catalogue marks the handbook's eight. Legacy lacks the caesura of one, the handbook's متقارب مثمن اثرم (#2; in the catalogue متقارب مربع اثلم سالم مضاعف, the same weights), and parity follows it. Two more the catalogue marks have the same shape, foot A, foot B, break, foot A, foot B, and are not in the handbook's list. |
| Effect | `-` inserted at the caesura. Parity: legacy checks each word against any of the forms and the whole line against one of them (`codeTree.cs:812–915`, `:247–440`). So in a metre with a caesura, a line one syllable longer than the metre whose final syllable is `x` fits when it fits the final-short form and its last word also fits the caesura-short form; inside the last word, where the two forms differ, only `x` fits both. Improved: only metres whose entry lists `caesura_short`; `x` fills the extra short like any short; the extra short ends the first half-line, so the caesura (R-MTR-010) falls after it. |
| Cost | Parity: 0. Improved: `licence.caesura_short`. |
| Examples | `=-=-===+=-=-===` also accepts `=-=-===-=-=-===`. |
| Tests | `packages/engine/test/matcher.test.ts`, `packages/engine/test/catalogue.test.ts`, `packages/data/test/matcher-parity.test.ts` (oracle fixture `packages/engine/test/fixtures/metre.jsonl`), `packages/data/test/matcher-improved.test.ts`; names contain `R-MTR-003`. |

#### R-MTR-004 Both variants together

| Field | Content |
|---|---|
| Status | legacy-only |
| Profiles | both |
| Source | `codeTree.cs:271` (`+` → `-`, plus final `-`), `:356–394`. |
| Statement | R-MTR-002 and R-MTR-003 may apply in the same line. |
| Applies | Metres with `+`. |
| Effect | Both extra shorts. |
| Cost | Sum of both costs. |
| Examples | `=-=-===+=-=-===` also accepts `=-=-===-=-=-===-`. |
| Tests | `packages/engine/test/catalogue.test.ts`, `packages/data/test/matcher-parity.test.ts` (oracle fixture `packages/engine/test/fixtures/metre.jsonl`), `packages/data/test/matcher-improved.test.ts`; names contain `R-MTR-004`. |

#### R-MTR-010 No word across a caesura

| Field | Content |
|---|---|
| Status | legacy-only (the partial legacy check); proposed (the full check and carried boundaries); decided for a boundary carried by izafat, and its test comes with the build (#205) |
| Profiles | parity: legacy check; improved: full check |
| Source | `codeTree.cs:533–550` (legacy). The full condition was fixed while building the reference matcher (WP-ENG-14), 6 December 2026. |
| Statement | A caesura after the first *c* syllables of a pattern needs a word boundary at syllable *c* whose carry state is plain. |
| Applies | Every pattern with caesuras. Patterns with substitutable longs (R-MTR-020) carry no caesura in the current kernel. |
| Effect | Parity: legacy only rejects a word of two or more syllables that ends exactly one syllable after the caesura on anything but a short (`=` or `x`; `codeTree.cs:537–557`); one ending there with `-` is taken as R-MTR-003, and a word that runs further is not checked. Improved: a path is rejected if syllable *c* falls inside a reading, or at a boundary where a consonant or vowel is carried into the next word (alif-wasl, izafat, ataf). Hasrat Mohani (*Nukat-e-Sukhan*, p. 194) quotes a line by Mir with an izafat there, as the fault شکستِ ناروا, so the ban is too strong for izafat. Decided (A3, 17 Dec 2026): allowed at a cost, with a note of the fault; not built (#205). What counts is the last boundary before syllable *c*: after ataf the joined و is an empty reading that ends plain at the same offset, so a caesura may follow it. |
| Cost | None: a hard constraint. |
| Examples | `== / =` with caesura after 2: matches when the first word is `==`; fails when the first word ends at syllable 1, or when it carries into the second (A4). |
| Tests | `packages/engine/test/matcher.test.ts`, "R-MTR-010: no word across a caesura, and none at a carried boundary" and "R-MTR-010: in parity only a word ending one past the caesura is checked"; random cases in the ADR-007 property tests; `packages/data/test/matcher-parity.test.ts` (oracle fixture `packages/engine/test/fixtures/metre.jsonl`). |

#### R-MTR-020 Hindi and zamzama

| Field | Content |
|---|---|
| Status | legacy-only (the state machines, parity); confirmed (the catalogue patterns, improved, ADR-031; B1). The freer forms are rare in the sources; they are allowed only in a poem already in this metre, at a cost (decided 17 Dec 2026), not built (#208) |
| Profiles | both |
| Source | `StateMachine.cs:9–23` (transition tables); `patternTree.cs:52–89` (the original Hindi and the zamzama machines run; a third Hindi machine is commented out), `:120–450` (lengths); `codeTree.cs:140–183`; names and patterns `Meters.cs:422–432`, `:515–524`. The catalogue patterns: handbook §6.2 (Russell's model) and Thiesen §323, note 52. |
| Statement | In the Hindi (mutaqarib-based) and zamzama (mutadarik-based) metres a long may be replaced by two shorts. Parity checks lines with legacy's state machines and a total length in morae, not a fixed pattern. Improved, proposed: each metre's catalogue pattern, where `(=)` is a long that may be two shorts in its place (Pritchett and Khaliq's Russell model, R1 §6.2). |
| Applies | Every reading path, after the fixed metres, including a path whose first reading is empty, which the fixed metres skip (R-MTR-001; `getCode`, `codeTree.cs:784`). Each `x` is tried as `-` and `=` (`patternTree.cs:18–51`); the last syllable of the last word's reading counts as `=` if it is `x`, and nothing changes when that reading is empty (`codeTree.cs:162–167`). The original Hindi machine runs first, then zamzama (`patternTree.cs:52–89`). |
| Effect | A path fits if no transition fails and its morae (long 2, short 1) are one of the metre's even totals ending in a long, or that total plus one ending in a long and a short (zamzama: 32/33, 24/25, 16/17, `patternTree.cs:130–177`; Hindi: 30/31, 22/23, 32/33, 14/15, 16/17, 10/11, 24/25, 8/9, `:323–450`). Legacy does not check the machine's final state. A character other than `=`, `-` or `x` has no transition (`StateMachine.cs:28–37`); two held legacy rows have one (`held.tsv`), and the parity lattice drops such readings. Legacy reports one result per accepted expansion of `x`, so a path can give a metre more than once. The lengths are legacy's, kept in the engine by legacy index: for zamzama 151 (16/17) the catalogue pattern `(=)=/(=)=/(=)=/(=)` gives 14 morae, so legacy's pattern and length disagree. Improved: a path fits the metre's pattern with each `(=)` read as `=` or `--`, and every other syllable as written, so shorts come in pairs and a long splits only where the catalogue marks it. Every pattern ends in a long, as the handbook says (B1): two entries of legacy's that end in `(=)`, Hindi 148 and zamzama 151, are corrected to `=(=)/==` and to four full feet (16 morae); the extra final short where the entry lists `final_short` (R-MTR-002); no caesura, as the catalogue gives none. The handbook's freer rule (shorts in pairs anywhere, at most one long between the two, any length) and syncopation (`- = -`) are not built: measured on the improved lattices, they accept far more broken lines and prose (ADR-031). The sources call them rare; they are to be used only in a poem already in this metre (decided, B1), not built (#208). |
| Cost | Parity: 0. Improved: `licence.hindi_split` per long read as two shorts, learned (R-RNK-010; 1, the floor, in the cross-poet costs), plus `licence.final_short` for the extra final short. |
| Examples | Ghazal 3 of the validation set: the poem mode also lists بحرِ ہندی/ متقارب مسدس مضاعف (`docs/evidence/oracle-validation.md`). |
| Tests | `packages/data/test/hindi-parity.test.ts`: on every line of the `metre` fixture, each Hindi and zamzama metre is found as often as legacy finds it (legacy's `compressList` garbles the per-path codes, so lines are compared by counts). `packages/data/test/scan-parity.test.ts`: whole lines through the parity pipeline against the oracle's `scan` mode (`packages/data/test/fixtures/scan.jsonl`, 3,611 lines (3,561 of Mir, 50 of the spot-check set)). `packages/engine/test/lattice.test.ts`, "R-MTR-020: a code with another symbol has no edge". Improved: `packages/engine/test/matcher.test.ts` (the kernel against the reference matcher, with split costs, and on patterns over one machine word), `packages/engine/test/catalogue.test.ts` (forms and costs, "R-MTR-020: …"), `packages/data/test/matcher-improved.test.ts` (every fixture path against a string definition from `metres.tsv`), `packages/data/test/hindi-improved.test.ts` (Mir's lines, and the prose and broken lines that still fit), and the generated corpora (`packages/data/test/generated.test.ts`). |

#### R-MTR-030 Rubai metre set

| Field | Content |
|---|---|
| Status | confirmed |
| Profiles | both |
| Source | `Meters.cs:12` (12 metres), `:419` (patterns), `:512` (names); searched after the regular metres, `codeTree.cs:84–86`. Faruqi 6.21; handbook §6.3; Thiesen §256, whose formula gives these 12 patterns. |
| Statement | The 12 rubai patterns are checked like the other metres, and the result is labelled (رباعی). |
| Applies | Every line, unless a metre is pinned. |
| Effect | Match as R-MTR-001 to -004. |
| Cost | None. The other 12 traditional forms differ only by the final short, which R-MTR-002 covers (A8). |
| Examples | `==-/-==-/-==-/-=`. |
| Tests | `packages/data/test/matcher-parity.test.ts` (oracle fixture `packages/engine/test/fixtures/metre.jsonl`); names contain `R-MTR-030`. |

#### R-MTR-040 Catalogue sanity checks

| Field | Content |
|---|---|
| Status | proposed |
| Profiles | both |
| Source | §7 "Catalogue". The size words: Pybus p. 9, handbook §6.1. |
| Statement | The catalogue lint (WP-DAT-03) fails if a pattern has three shorts in a row (`three-shorts`), ends in a short (`final-short`), has a caesura at the start or end (`caesura-edge`), is a rubai pattern that does not start with two longs and end in one (`rubai-shape`), or has the weights of another metre under a different name (`duplicate`) [@R1]. It also fails if the size in the name or the ID is not the number of feet to a misra (`feet-count`): مربع 2, مسدس 3, مثمن 4, and twice that with مضاعف; a name without a size is not checked. |
| Applies | Every catalogue entry, at build time. |
| Effect | Build error, listing the entry. A legacy entry kept for parity names the check in its `waive` column with a note; it is then listed, not an error (L-26). Six legacy entries are waived: two end in مفعولاتُ, two pairs share a pattern. `superseded_by` settles a third pair: the improved profile uses only the entry it names, مضارع مثمن اخرب (the handbook's #4), which has the other's name, رمل مثمن مشکول مسکن, as an alias; the parity profile keeps both (B2, #207). `feet-count` cannot be waived: legacy's three wrong entries are corrected, with `legacy_pattern` or `legacy_name` for legacy's own (#262). |
| Cost | None. |
| Examples | `21212222121222` has two names (B2): ہزج مثمن اشتر is the handbook's and comes first, and the other is an alias. `===-` at the end of منسرح مثمن سالم is a waived final short. طویل مثمن سالم had three feet in legacy and has four (Thiesen, p. 235; Pybus, p. 55). |
| Tests | `packages/data/test/catalogue.test.ts`; names contain `R-MTR-040`. |

#### R-MTR-050 Common metres first; rare metres marked

| Field | Content |
|---|---|
| Status | legacy-only (parity); decided by the maintainer, 17 December 2026 (the improved profile's classes, B4) |
| Profiles | both |
| Source | Parity: `codeTree.cs:70–86` (search order: usage 1, then usage 0, then rubai); `Meters.cs:21` (`usage`); `Scansion.cs:4283–4297` (label). Improved: the catalogue's `frequency`, from the handbook's list (§6.1). |
| Statement | Common metres are listed before rare ones; a rare metre's feet carry the label (غیر مستعمل وزن). What is rare differs by profile: in parity, a metre legacy's usage flag marks unused (13); in improved, one the handbook lacks or calls very rare (91). |
| Applies | Every match. |
| Effect | Order and label only; nothing is removed. Improved: common before rare, then regular, rubai, Hindi, zamzama, then legacy's order, with the metres legacy lacks last. The improved profile turns the class into a prior (R-RNK-030). |
| Cost | Parity: none. |
| Examples | A line that fits a common and a rare metre lists the common one first. |
| Tests | `packages/engine/test/catalogue.test.ts`, `packages/data/test/handbook-metres.test.ts`, `packages/data/test/matcher-parity.test.ts` (oracle fixture `packages/engine/test/fixtures/metre.jsonl`); names contain `R-MTR-050`. |

#### R-MTR-060 Feet over the syllables of a match

| Field | Content |
|---|---|
| Status | proposed; built for regular and rubai metres |
| Profiles | both |
| Source | The catalogue: each metre's feet (`metres.tsv`, column `feet`) and each foot's pattern (`feet.tsv`). The catalogue artefact carries both, and its decoder rejects a metre whose feet do not spell its pattern. Serves FR-TAQ-03. |
| Statement | A match names the feet of its metre over its syllables. Each foot covers as many syllables as its pattern has weights. The extra short of R-MTR-003 ends the foot before the caesura, where the matcher places it; the extra short of R-MTR-002 ends the last foot. A foot keeps its catalogue name when it gains the extra short. |
| Applies | Every match of a regular or rubai metre that has a reading path. |
| Effect | `feet` on the match: each foot's ID, Urdu and English names, and first and last syllable index into `weights`. Hindi and zamzama matches keep `feet` null: a long there may be two shorts (R-MTR-020), so a foot's length over the syllables is not fixed by its pattern (#133). In the parity profile they are the feet of legacy's pattern (`legacy_pattern`). Weights that do not fill the pattern exactly give null rather than a wrong alignment; the tests hold that this does not happen. |
| Cost | None. |
| Examples | Hazaj musamman mahzuf (`-===/-===/-===/-==`) with an extra final short: the last foot, fauulun, covers syllables 12–15. |
| Tests | `packages/engine/test/feet.test.ts`, `packages/engine/test/catalogue.test.ts`, `packages/data/test/feet.test.ts` (3,000 differential lines, both profiles); names contain `R-MTR-060`. |

#### R-MTR-070 The weights each word gives in a match

| Field | Content |
|---|---|
| Status | proposed; built |
| Profiles | both |
| Source | The lattice edge each word takes on the match's path; serves the taqti grid (FR-TAQ-02, §8 "Web app views"). |
| Statement | A match says which of its weights each word gives, and the rules behind them, so words can stand over their own syllables. |
| Applies | Every match that has a reading path. |
| Effect | `spans` on the match: one span per word, in order, tiling `weights` (`start` inclusive, `end` exclusive), with the rules of the word's edge: the reading's own rules (R-WGT, R-LEX) and the cross-word rules that changed it. A word that adds no syllable (not scanned, or a و joined to the word before it, R-CRW-020) has an empty span. A word no cross-word rule touched gives its chosen reading's weights; izafat, ataf, alif-wasl and the article change them (R-CRW-010..040). Null with `path`, so for Hindi and zamzama matches in the parity profile (R-MTR-020). The taqti grid puts the reading's letters (R-WGT-090) in the cells the word gave unchanged. Where two words join, the rule's weights say which letter moves: after izafat and ataf the last letter opens the added vowel's syllable (دلِ: دِ, لِ; سنگ و: سَن, گو), after alif-wasl it opens the next word's first syllable in place of the alif, and the article's consonant closes the word before it (دارُ السلام: دا, رُس). Such a cell says that two words meet in it. A shape these do not account for shows its weights without letters. |
| Cost | None to the ranking. Each match carries one small object per word; not measured separately (the behaviour diff keeps work within its 10% bound). |
| Examples | Izafat keeps a reading up to its last weight and ends it flexible: دنیِ in دنیِ فانی کا غم ہے (improved) reads `-=` and spans `--x`, one weight longer, listing R-CRW-011 (a vowel-final word); نگاہِ in کہ نگاہِ ناز تھی reads `-=-` and spans `-=x`, the same length, its last short made flexible. |
| Tests | `packages/data/test/word-spans.test.ts` (2,000 differential lines, both profiles); names contain `R-MTR-070`. |

### Ranking

#### R-RNK-001 Parity order

| Field | Content |
|---|---|
| Status | legacy-only |
| Profiles | parity |
| Source | `Scansion.cs:4232–4725`; reading tree `codeTree.cs:24–64`; traversal `:812–915`. |
| Statement | The parity profile returns every (reading path, metre) match with cost 0, in legacy order. |
| Applies | Parity profile. |
| Effect | Order: by line, then reading paths in tree order (words left to right; each word's readings in lexicon order, graft readings last), then metres in search order (R-MTR-050). Hindi and zamzama matches follow the fixed metres. A word's repeated readings are partly collapsed (`Scansion.cs:337–399`, `codeTree.cs:24–64`). |
| Cost | All 0. |
| Examples | The behaviour diff (WP-QA-01) compares this order with the oracle. |
| Tests | WP-ENG-05 and WP-QA-01; names contain `R-RNK-001`. `packages/data/test/api.test.ts` checks that each fixed metre's path in the API result is one legacy lists for that metre. |

#### R-RNK-010 Licence costs, learned

| Field | Content |
|---|---|
| Status | proposed (ADR-008, pending its acceptance condition); built (cross-poet costs) |
| Profiles | improved |
| Source | ADR-008; §6 "Stage 6". |
| Statement | Each licence and metre form costs the log-odds, in bits, of not taking it where it could be taken, learned from verse and rounded, between a floor of 1 and a ceiling of 8. |
| Applies | `licence.izafat_long`, `licence.ataf_long`, `licence.alif_wasl`, `licence.final_short`, `licence.caesura_short`, `licence.hindi_split`. The lookup costs (`lex.derived`, `lex.compound`, `lex.noon_variant`, `lex.model`, `licence.tashdid_dropped`) stay at the floor: these sources are read only for a word with no lexicon row, and then every reading of the word pays the source's cost once, so it cannot change which path wins. A word that can be cut in two has readings of two sources, `lex.compound` and `lex.model` (R-LEX-030); a guess made 1 or 2 dearer than the split was measured and was no better, so the two stay equal. The reading-rule costs (`lex.alif_final`, `wgt.flex_unlisted`, `wgt.short_listed_long`, `wgt.long_listed_short`, `wgt.loan_final_short`, `lex.spelt_full`, `lex.heh_aspirate`, `lex.unvowelled`; R-NRM-013, R-LEX-010, R-LEX-040, R-LEX-050, R-LEX-060, R-WGT-020) `licence.final_short_open` (R-MTR-002) and `licence.izafat_implied` (R-CRW-012) also stay at the floor for now: they could be learned from which path wins, but the learner counts only the other licences and metre forms (#33). |
| Effect | Ranking only; no path is removed. |
| Cost | The learned values, in `packages/engine/src/api/learned-costs.ts`; counts in `docs/evidence/cost-learning.md`. A2: no source ranks all the licences. Hasrat Mohani calls some of them faults, but in verse where poets did use them, so his grades do not change a cost; noting them is not built (#205). |
| Examples | Final short (R-MTR-002) taken on 956 of 5,977 chances: log2(5,022 / 957) = 2.4, cost 2. Caesura short (R-MTR-003) on 8 of 369: cost 5. |
| Tests | `packages/data/test/cost-learning.test.ts`; names contain `R-RNK-010`. The default is the cross-poet profile, learned by self-training without Ghalib (WP-ENG-09); learning with the Ghalib labels (Pritchett's, ADR-033) is not built (#33). |

#### R-RNK-020 Reading priors

| Field | Content |
|---|---|
| Status | proposed |
| Profiles | improved |
| Source | §6 "Reading priors"; [@R37]. |
| Statement | Each reading carries a learned prior cost, so the more usual reading wins where the metre allows both. |
| Applies | Words with more than one reading. |
| Effect | Ranking only. |
| Cost | Per reading. |
| Examples | – |
| Tests | Not built (#33): the lexicon artefact has no field for a learned prior, and the learner counts licences only. |

#### R-RNK-030 Metre prior from frequency class

| Field | Content |
|---|---|
| Status | proposed; built (WP-ENG-09) |
| Profiles | improved |
| Source | §6 "Stage 6"; catalogue `frequency`: the handbook's classes (B4, decided 17 Dec 2026; R-MTR-050). |
| Statement | A match costs `metre.prior` by its metre's frequency class: per metre, the class's training lines over its metres, add-one smoothed, in bits below the best class, rounded, between 0 and 8. |
| Applies | Every improved match. |
| Effect | Added to the match's cost; matches are reordered by cost, ties keeping search order (R-RNK-050). |
| Cost | `metre.prior`: learned, in `packages/engine/src/api/learned-costs.ts`. |
| Examples | Common metres 0; rare metres 7 (58 training lines in 91 rare metres against 6,470 in 63 common ones). The selection undercounts rare metres, since ties between metres go to search order, so 7 is an upper estimate. Without the prior, the development check ranks her metre first on 1,343 of 1,522 lines; with it, 1,394 (`docs/evidence/cost-learning.md`). |
| Tests | `packages/data/test/cost-learning.test.ts`; names contain `R-RNK-030`. |

#### R-RNK-040 Result levels

| Field | Content |
|---|---|
| Status | proposed (margins, *not sure* from costs); the levels built (WP-ENG-12, WP-ENG-10) |
| Profiles | both |
| Source | §6 "Ranking"; App. A (result schema); `packages/engine/src/api/engine.ts`. |
| Statement | Each line result has one level: *fits*, *not sure*, *does not fit* or *not checked*, and a margin between the best match and the next. |
| Applies | Every line result. |
| Effect | Built: *not checked* when there is nothing to scan; in the improved profile also when the line is over the word budget (R-TOK-040), a scanned word has no reading (`lex.unknown_word`), or the metre groups asked for hold no metre in the catalogue artefact (with a pin, R-RNK-060, only that metre is checked); in the parity profile also when legacy throws (`eng.legacy_fault`). Otherwise *fits* when at least one metre matches and *does not fit* when none does, except on a line with a guessed word (R-G2P-001, also one that can be cut in two, R-LEX-030) whose reading the user has not fixed: there a match counts for *fits* only if each guess in it costs at most 2 bits (a probability of about 18% or more); when every match needs an unlikelier guess the line is *not sure*; and when none matches it is *not checked* (`lex.guess_unfit`), since the word's true weights may not be among the guesses. The limit was set on the development lines (`docs/evidence/unknown-words.md`). Proposed: *not sure* for other lines and the margin (*clear*, *close*) from learned costs (WP-ENG-09, E1); until then `margin` is null. |
| Cost | – |
| Examples | Spot-check P01 (prose): *does not fit*; a line with a word that has no reading in the improved profile: *not checked*; کہ دیجئے آئینۂ انتظار کو پرداز, which fits only if دیجئے is read `=x`, an unlikely guess: *not sure*. |
| Tests | `packages/data/test/api.test.ts`; names contain `WP-ENG-12`. Guessed words: `packages/data/test/g2p.test.ts`, `packages/data/test/split-and-guess.test.ts`; names contain `R-RNK-040`. |

#### R-RNK-050 Final tie-break

| Field | Content |
|---|---|
| Status | proposed; built |
| Profiles | both |
| Source | §6 "Model"; `comparePaths` in `packages/engine/src/kernel/model.ts`; `rankMatches` in `packages/engine/src/api/rank.ts`. For کیا "what" and کیوں as one long: handbook §4.3; Faruqi 6.18.2.4 (p. 101). |
| Statement | Results are ordered by cost, so output is deterministic, with ties broken in a fixed order. Paths of one metre: lexicon order of the readings, then rule order. Metres: the search order (R-MTR-050); but in the improved profile, among metres of one family, first the one that sets aside the fewest exception rows. |
| Applies | Every result list; the order by exception rows, the improved profile only. A word's exception row is set aside when the word has one and the match reads it by another row. The lexicon order of the readings does not decide between metres: most rows list their weights in alphabetical order, and using it there put another metre first on two golden lines, bf:26c and bf:35a. |
| Effect | Total order. In the parity profile this reproduces R-RNK-001. A family keeps its place, so the bahr a line is given does not change, only which of its endings or openings is shown first. A word whose exception row itself lists two weights, as کیا does (`=`, "what", and `-=`, "did"), can still tie; the search order decides then. A writer who means "did" can type its zer, کِیا (R-LEX-010). |
| Cost | None. |
| Examples | Two zero-cost paths for the same metre: the one using the first lexicon reading of the first differing word comes first. آخر اس درد کی دوا کیا ہے fits khafif ending فَعِلن, with کیا `-x` from its base row, and ending فعلن, with کیا `=` from its exception row: the second comes first. |
| Tests | `packages/engine/test/matcher.test.ts` (tie-break); `packages/data/test/tie-break.test.ts` (metres of one family); names contain `R-RNK-050`. |

#### R-RNK-060 A pinned metre

| Field | Content |
|---|---|
| Status | proposed; built for scan (#135) and islah (R-ISL-020). |
| Profiles | both |
| Source | FR-ISL-04 ("a metre the user pinned"); App. C (configuration `metre`); ADR-046; the family: R-POEM-010 and `docs/evidence/prosody-answers.md`, B3; `only` in `packages/engine/src/api/engine.ts`. |
| Statement | When the user pins a metre, the scan checks each line against that metre: in the improved profile any form of its family, in the parity profile the metre alone, as legacy would. |
| Applies | Every scan with configuration `metre` set; the pin replaces `metreGroups`, which may then be empty. |
| Effect | The pin is the poem's metre (R-POEM-010), and the lines that do not fit it are the outliers. The line result lists the matches in that family alone (parity: that metre's match), the same matches the unpinned scan gives, and its level is *fits*, or *does not fit* when there is none (R-RNK-040). A line that is *not checked* stays so. The site lays a line that does not fit against the cheapest form of the family that islah lists (R-ISL-020), and at the same cost against the poem's metre. An ID not in the catalogue is an input error. |
| Cost | None: the match keeps the cost it has unpinned. |
| Examples | درد مِنّت کشِ دوا نہ ہوا and موت کا ایک دن معین ہے close with فعلن and فِعْلن, two forms of خفیف مسدس مخبون محذوف: with either form pinned both *fit*, and a line of ہزج *does not fit*. |
| Tests | `packages/data/test/metre-pin.test.ts`, `apps/web/test/engine-host.test.ts`, `apps/web/test/taqti-view.test.ts`; names contain `R-RNK-060`. |

#### R-RNK-061 A bahr the user gives

| Field | Content |
|---|---|
| Status | proposed; built (#142) |
| Profiles | improved; the parity profile refuses it |
| Source | FR-ISL-04; the maintainer's decision, 24 Dec 2026 (#142). Not a claim that the feet are a known metre: it enters no catalogue (C-08). |
| Statement | When the user gives a bahr as feet, the scan checks each line against those feet alone, as it does for a pinned metre (R-RNK-060). |
| Applies | Every scan and islah with configuration `ownFeet` set: 1 to 8 feet of the catalogue's fixed feet, not those of the Hindi and zamzama metres (R-MTR-020). Not together with a pinned metre. |
| Effect | As R-RNK-060. The metre and its family have the ID `own`. It may end in one extra short (`final_short`), as nearly every regular metre may, and has no caesura. An unknown foot, or too many, is an input error. |
| Cost | That of the final short; no metre prior. |
| Examples | The feet of a catalogue metre fit the lines that metre fits when pinned, in the same way. |
| Tests | `packages/data/test/own-bahr.test.ts`, `apps/web/test/engine-host.test.ts`; names contain `R-RNK-061`. |

### Islah

#### R-ISL-010 Edit operations and costs

| Field | Content |
|---|---|
| Status | proposed; built (WP-ENG-08). The costs are provisional; which fixes may be *suggested* (#37) is proposed from published rules of islah (C3). |
| Profiles | improved |
| Source | §6 "Stage 7"; [@R5] for the layers. Costs: `EDIT_COSTS` in `packages/engine/src/api/islah.ts`. |
| Statement | A line is brought into a metre by three edits: a syllable of the other weight (`sub`), a syllable the line lacks (`ins`), a syllable the metre has no place for (`del`). |
| Applies | Islah, at most `islahBudget` edits (default 3), in any reading and any form of the metre the scan accepts (R-MTR-002..004, R-MTR-020). A caesura still needs a plain word boundary once the edits are made (R-MTR-010). A flexible syllable fits either weight and is never an edit. |
| Effect | Each metre gets its cheapest alignment. The metres are listed by cost, then in the matcher's search order (R-MTR-050), at most ten. A metre the line fits is listed with no edits, at the scan's cost. A line that is *not checked* because a guessed word fits no metre (`lex.guess_unfit`) is diagnosed too, from the guesses; the line keeps its level, and the word its mark as guessed. Any other line not checked has no candidates. |
| Cost | Each edit 8, and 8 for each word with an edit, added to the path's, the form's and the metre's own costs. 8 is the most any licence may cost, so no licence is passed over for an edit. The costs are fixed, not learned (§6 "Learning protocol"). |
| Examples | `-=`{.wt} `==`{.wt} `-=`{.wt} against `-=-=-=`{.wt}: the second word's first syllable should be short. |
| Tests | `packages/engine/test/align.test.ts` (against an enumerated definition), `packages/data/test/islah.test.ts`, `packages/data/test/split-and-guess.test.ts`; names contain `R-ISL-010`. |

#### R-ISL-020 The metre a line is held to

| Field | Content |
|---|---|
| Status | proposed; built (WP-ENG-08, WP-ENG-07). The parity profile names the pin but has no diagnosis yet (R-ISL-001, #228). |
| Profiles | both |
| Source | FR-ISL-04; §6 "Target first". |
| Statement | A line is diagnosed against the metre the user pinned, or else the poem's. With neither, the diagnosis is hedged, and the metres that the other lines fit come first (ADR-037). |
| Applies | Every islah call. |
| Effect | With a pin (R-RNK-060) the result names that metre as `poemMetre`, `hedged` is false, and the metres of its family are listed. Without one, if the poem has a metre by a clear margin (R-POEM-010), `poemMetre` is that metre, `hedged` is false, and the metres of its family are listed. Otherwise, a close margin included, `hedged` is true. Then, except in free verse, the families that the most of the other checked lines fit, if more than half of them do, are listed first, by the line's cost and theirs together, and the line's own nearest metres after them. `basis` says which of these it was: `pin`, `poem`, `others` or `line`. At most ten metres are listed. The line in focus is by default the poem's first outlier, or without one the first line that does not fit. |
| Cost | None. |
| Examples | A sher with one broken line has no metre of its own (R-POEM-010), so the broken line is held first to the metres of the other. A metre guessed from one broken line is often wrong: see `docs/evidence/generated-corpora.md`, "Islah" and "In a sher". |
| Tests | `packages/data/test/islah.test.ts`, `packages/data/test/poem.test.ts`; names contain `R-ISL-020`. Measured with the poem as context in `docs/evidence/generated-corpora.md`. |

#### R-ISL-030 Tied fixes

| Field | Content |
|---|---|
| Status | proposed; built (WP-ENG-08) |
| Profiles | improved |
| Source | §6 "Stage 7", step 4; [§@sec-ev-tools]. |
| Statement | When fixes in different words cost the same, all are reported. |
| Applies | Each metre listed. |
| Effect | The first fix gives `deviations`; each other set of words gives one entry of `ties`. Order: fewer edits, then the earlier word. Two fixes in the same words are one: the earlier reading, then a wrong weight before an extra or a missing syllable. The first is not more likely than the others. A word read with no syllable of its own (the joined و, R-CRW-020) is never named: the gap is its neighbours'. |
| Cost | None. |
| Examples | A syllable missing between two words may be missing at the end of one or the start of the other: both are named. |
| Tests | `packages/engine/test/align.test.ts`, `packages/data/test/islah.test.ts`; names contain `R-ISL-030`. |

#### R-ISL-040 Words close to one the lexicon lacks

| Field | Content |
|---|---|
| Status | proposed; built (WP-ENG-08) |
| Profiles | improved |
| Source | §6 "Typo or metre error"; the joining groups of the Unicode Character Database [@R61] for which letters differ only in dots or a small mark; Naseem and Hussain [@R62, p. 3] for the letters of one sound. |
| Statement | For a word the lexicon lacks, islah gives the words of the lexicon close to it, in look or in sound, with which the line fits. It does not say that the word is a typo: often it is sound and only missing from the lexicon. |
| Applies | A word whose every reading is a guess (R-G2P-001), or that has none; whether or not the line fits as typed, since the guess is often right about a mistyped word too. A word that can be cut into two known words (R-LEX-030) counts as one the lexicon lacks, unless a ZWNJ parts the two. Not a derived word, and not a line of free verse. A slip that makes another word of the lexicon is not questioned (#229). |
| Effect | *Close*: one letter changed for another of its joining group; for one of the same sound (ک ق; ت ط; ث س ص; ز ذ ض ظ; ا ع; ح ہ ھ); ی and ئ; within a word also ن, ی and ئ with the group of ب, and ف with ق, which have one shape there; or two typed words that are one word of the lexicon. A letter left out, added or out of place is not looked for, nor a word the lexicon has only by a rule (a derived plural); those were the slips missed when the first measurement was looked into. One word is changed at a time, its marks kept. The line must then be *fits*, in a metre of the family it is held to (R-ISL-020), or of the families its other lines fit, or in any metre without either. `closeWords` gives every such word, by the cost of the line with it. |
| Cost | None. The candidates (R-ISL-010) do not change. |
| Examples | مستاق in ہم ہیں مستاق اور وہ بیزار: مشتاق. مشتاک, which can be cut as مشت and اک: the same. مش تاق: the same. In دوست نا صح: ناصح. |
| Tests | `packages/data/test/close-words.test.ts`, `apps/cli/test/cli.test.ts`; names contain `R-ISL-040`. Measured in `docs/evidence/generated-corpora.md`, "Words the lexicon lacks". |

#### R-ISL-050 A missing izafat mark

| Field | Content |
|---|---|
| Status | superseded by R-CRW-012 on 23 December 2026 (ADR-041) |
| Profiles | improved |
| Source | Handbook §3.2. |
| Statement | A line off the poem's metre that an izafat mark would put in it was given a hint naming the word (`missingZer`). The scan now reads the izafat itself and names the word in the match. |
| Tests | None: the rule is not in the code. Its cases moved to R-CRW-012. |

### Poem

#### R-POEM-010 Dominant metre with margin

| Field | Content |
|---|---|
| Status | proposed; built (WP-ENG-07, ADR-034) |
| Profiles | improved |
| Source | FR-TAQ-02; §6 "Stage 8"; ADR-034. `packages/engine/src/api/poem.ts`. Families: the `family` column of `data/catalogue/metres.tsv`. |
| Statement | A poem's metre is the metre family that the most of its checked lines fit. |
| Applies | Every poem scan. The family must fit at least two lines, and more than half of those checked. A family that fits only two lines, whatever the number checked, is passed over if they cost more than 2 more in it, in total, than in their own cheapest matches, and the next is tried: two lines in different metres often share some third one by dearer readings. It still counts as a runner-up for the margin. Otherwise the poem has no metre. Lines that are not checked do not count; a line that is *not sure* counts by its matches. |
| Effect | `dominant` names the family, the metre of it that is the best match of the most lines (ties: the earlier in search order, R-MTR-050), and a margin. It is *close* when a second family fits as many lines at a total cost at most 3 higher, and *clear* otherwise. `outliers` lists the checked lines with no match in the family. Line results are not changed. With a pin (R-RNK-060) the pin is the poem's metre, and `outliers` lists the checked lines that fit no form of its family. |
| Cost | None of its own. On equal lines, the family with the lowest sum of its lines' match costs comes first, then the earlier in search order. |
| Examples | Five lines of khafif ending `--=`{.wt} and three ending `==`{.wt}: one poem, no outlier. Two lines in different metres: no metre, even if both can be read in a third at a higher cost. |
| Tests | `packages/engine/test/poem.test.ts` (the choice, on results made by hand), `packages/data/test/poem.test.ts` (Ghalib's ghazals), `apps/web/test/engine-host.test.ts` (the worker); names contain `R-POEM-010`. Accuracy: BM-ACC-02, `docs/evidence/benchmark.md`. |

#### R-POEM-020 Rubai mixing within the family

| Field | Content |
|---|---|
| Status | proposed; built (WP-ENG-07) |
| Profiles | improved |
| Source | FR-TAQ-08; §6 "Stage 8"; §2 "Rubai" (the four lines may use different rubai metres). |
| Statement | The lines of a rubai may each be in a different rubai metre. |
| Applies | R-POEM-010, as the catalogue's 12 rubai metres (R-MTR-030) are one family. |
| Effect | Four lines in four rubai metres are one poem with no outlier. |
| Cost | None. |
| Examples | Lines in `==-/-==-/-==-/-=`{.wt} and `===/===/===/=`{.wt}. |
| Tests | `packages/data/test/poem.test.ts`, on lines made in each rubai metre (names contain `R-POEM-020`). There is no golden rubai set yet (#116). |

#### R-POEM-030 Free verse

| Field | Content |
|---|---|
| Status | proposed; built (WP-ENG-07, ADR-035) |
| Profiles | improved. Legacy's foot scoring was never switched on by its site and is not ported. |
| Source | FR-TAQ-10; [@R1] on *aazaad nazm*: lines use a traditional metre's feet, inner feet may be repeated, and a foot may run over the line break. ADR-035 narrows this to metres that repeat one inner foot. `packages/engine/src/catalogue/free-verse.ts`. |
| Statement | The lines of free verse repeat one foot, each any number of times. |
| Applies | A poem with no pin and at least four lines outside every one metre family (R-POEM-010). The feet are those that some metre of the selected groups has as its only inner foot (two or more of it, or a metre of that foot alone); the rubai gives none. The first and last feet of those metres may open and close a line, and the extra final short (R-MTR-002) may end it where one of them allows it. A foot may begin at the end of one line and end at the beginning of the next, when both are scanned. |
| Effect | The foot is the one that the fewest lines that count miss, then the fewest others, then the one with the lowest cost, then the earlier in the catalogue. If four more lines count for it than miss it, and four more than fit any one metre family, a majority or not, the poem is free verse: `free` names the foot and gives each line's reading in it, `dominant` is null, and `outliers` lists the checked lines that miss it. A line counts if it was checked, its text has not come before in the poem, and it has at least six syllables; a shorter one is read but proves nothing. Line results are not changed. |
| Cost | The path's and the licences' own (R-RNK-010). A foot broken over two lines adds 1 to the poem's layout, so whole feet are preferred; it is not in the line's cost. |
| Examples | Lines of two, three, four and five `-==`{.wt}: free verse in fauulun, whichever of those lengths are metres. A line ending `-=`{.wt} and the next beginning `= -==`{.wt}: one foot over the break. |
| Tests | `packages/engine/test/free-verse.test.ts` (against an enumeration of the lines a foot allows), `packages/data/test/free-verse.test.ts` (classical verse laid out again in lines of different lengths), `apps/web/test/taqti-model.test.ts`; names contain `R-POEM-030`. Real nazms: `docs/evidence/free-verse.md`. |
