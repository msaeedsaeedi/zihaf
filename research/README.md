# Research

The research phase for Zihaf: what others have done in scansion and nearby areas, and what it means for our design. The goal is to **improve the engine and its approaches**. Papers may come later, once the work is done.

This branch (`docs/research`) stays open until the research phase is complete. The outcome then feeds the architecture review, and the accepted ideas become ADRs and changes to `docs/`.

## Contents

| File | What it is |
|---|---|
| [01-landscape.md](01-landscape.md) | First pass: prior work for Urdu and neighbouring traditions, data and tools. §3 and §5 are superseded by 03 and 04. |
| [02-deep-research-prompt.md](02-deep-research-prompt.md) | Prompt used for the first deep-research run. |
| [03-deep-research-results.md](03-deep-research-results.md) | The deep-research report, with the important claims checked at source (Tiryaki 2026, Aruuz-Nigar, dataset licences). |
| [04-improvements.md](04-improvements.md) | First working note, now summarised in 12. Candidate engine improvements, each tied to its evidence and to the part of chapter 6 it touches. |
| [05-deep-research-prompt-qafiya.md](05-deep-research-prompt-qafiya.md) | Prompt for the second deep-research run: radif, qafiya and deterministic methods. |
| [06-r4-r5-hands-on.md](06-r4-r5-hands-on.md) | Hands-on: Aruuz-Nigar on a 50-line test set (R4); ambiguity in Ghalib's diwan (R5). |
| [07-qafiya-and-deterministic-methods.md](07-qafiya-and-deterministic-methods.md) | Second deep-research run digested: qafiya rules, rime keys, radif detection, typo vs. metre error, repair search, cost learning. |
| [08-licences.md](08-licences.md) | R2: what data we may bundle, use, or only read. |
| [09-primary-sources.md](09-primary-sources.md) | R3: Tiryaki, Pritchett & Khaliq, Chandojñānam, Kurt & Kara, Abbas & Asif and UPMVM read in full; what each changes in the design. |
| [10-arooz-ux.md](10-arooz-ux.md) | How arooz.org presents scansion: what to take for our taqti and islah views, and what to avoid. |
| [11-ustad-questions.md](11-ustad-questions.md) | R6: questions for an expert in Urdu prosody: licences, metres, islah, then qafiya and radif. |
| [12-synthesis.md](12-synthesis.md) | **R7: the synthesis.** Every accepted change to `docs/`, with its evidence and status (ready / expert / measure). No new ADRs; amendments only. |
| [13-urdubahr.md](13-urdubahr.md) | urdubahr.com, a Pritchett-based tool that handles Mir's Hindi metre: 16 test lines, its interface, and an expert-made test set (the handbook's exercises). |
| [14-chatgpt-review.md](14-chatgpt-review.md) | Review of a ChatGPT design discussion: its "redesign" is mostly our chapter 6. Takes G1–G7 (evaluation harness, error taxonomy, gold format, calibration, letters per syllable). Plans the papers P1–P4. |
| [sources/](sources/) | Raw inputs, kept verbatim (deep-research reports). Not edited. |
| [data/](data/) | Our own small datasets, e.g. the R4 test set. |
| [tools/](tools/) | Our scripts for fetching the corpus and measuring. They never import third-party engine code. |
| `.work/` | Git-ignored: downloads, clones of other engines, raw outputs. Recreate it with the tools. |

## Conventions

- **[verify]** / **[unchecked]** mark claims nobody has checked at the primary source yet. Don't build on them until checked.
- Raw reports go to `sources/` unchanged. Our reading of them goes in a numbered note.
- Notes are numbered in the order they were written. A later note may supersede part of an earlier one, and says so at the top.

## Decisions

| ID | Decision | Date |
|---|---|---|
| D1 | **No LLMs or other generative models in the engine or its data path.** The engine is deterministic, nearly exact, runs in the browser and needs no server. Learned *statistics* are allowed (EM licence costs, n-gram tables, joint-sequence G2P) because they compile to fixed integer tables: same input, same output, every time. No model output becomes shipped data, gold labels or a suggestion without a deterministic check and review. | 2026-12-04 |
| D2 | **Radif and qafiya checks are in project scope, not v1** (FR-ISL-06 [Later], MS-5, ADR-023). Research covers them now, so the engine's data model leaves room for them. | 2026-12-04 |
| D3 | ~~Paper planning is parked.~~ **Papers are wanted**, as a by-product of the build (14 §4). They never set the engine's scope; D1–D7 hold. First candidate: P1, over-acceptance, which needs no expert. | 2026-12-04, changed 2026-12-05 |
| D4 | **No Roman-script input.** Zihaf takes Urdu script only. Latin tokens give the "non-Urdu text" diagnostic. | 2026-12-04 |
| D5 | **No index of known or published lines** (no originality check, no "known line" signal for islah). Out of scope, and against the constraints (no server, no corpus we can't ship). | 2026-12-04 |
| D6 | **No social features, challenges or gamification** (no sher of the day, zameen challenge, submissions or streaks). | 2026-12-04 |
| D7 | **Hindi and zamzama metres are a Must for v1** (FR-TAQ-09, was Should). Every tool we tested fails Mir's metre, and one accepts prose as Hindi metre; acceptance needs positive and negative tests. | 2026-12-04 |

## Next steps

| # | Step | Output |
|---|---|---|
| R1 ✓ | Second deep-research run with [05](05-deep-research-prompt-qafiya.md): radif/qafiya rules and prior work, deterministic methods. | done: note 07 |
| R2 ✓ | Close the licence checks: Platts/DDSA, `humair025/urdu-g2p-dictionary`, CLE/CRULP, Urdu WordNet, public-domain diwan texts. | done: note 08 |
| R3 ✓ | Read the key primary sources in full: Tiryaki 2026 (results, error analysis, training), Pritchett & Khaliq, Kurt & Kara 2012 (flaw taxonomy), Abbas & Asif 2020 (phonological rules), Chandojñānam, UPMVM. | done: note 09 |
| R4 ✓ | Hands-on with existing tools as black boxes: Aruuz-Nigar locally, Rekhta Taqti, arooz.org, on the same ~50 lines (clean, tricky, broken). Record where they disagree and why. | done: note 06 (Aruuz-Nigar, Rekhta, arooz.org) |
| R5 ✓ | Feasibility measurement on real text with the legacy lexicon: homograph rate, unknown-word rate, share of lines whose reading is forced. This decides whether self-training (04 §1.4) and gold-by-construction (04 §4.5) work. | done: note 06 (R5) |
| R6 ✓ | Questions for an ustad: origin-dependent licences, graded verdicts, the licence list, qafiya rules. | done: note 11 (draft; needs an expert, OQ-03) |
| R7 ✓ | Synthesis: turn the accepted ideas into ADR amendments and requirement changes for the architecture review. | done: note 12 (draft; expert items provisional) |
