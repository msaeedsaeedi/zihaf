---
id: ADR-033
title: "Pritchett's published metres are the Ghalib labels"
status: accepted
---

**Context.** ADR-029 took the metre of each Ghalib ghazal from a prosody expert, through review sheets, and kept Pritchett's as a cross-check. No expert is named (OQ-03), so cost learning on Ghalib (WP-ENG-09) and hypothesis H1 were waiting. Her table is complete: a metre for each of the 234 ghazals of the published divan, each with its page, and each equal in pattern to a catalogue metre. She is a published authority on Ghalib's metre and co-author of the handbook the rules follow [@R1], so her labels can be cited in the paper. A label from a person who is not named or published could not. The engine is also a poor check on her: in the 168 development poems matched to her ghazals, the metre the engine finds on most lines is in another family on 5 poems, and on each of the 5 her metre fits as many of the poem's lines or more.

**Decision.** The maintainer decided, on 16 December 2026:

- **Labels:** the metre in `data/corpus/pritchett-ghalib.tsv` is the label of its ghazal, cited to her page [@R2]. It is the truth for the labelled corpus, for learning costs on Ghalib's development poems, and for T-labelled in the evaluation.
- **No label:** a poem not matched to one of her ghazals has none and is left out of anything that needs a label. That is 32 of the 200 development poems. No metre is filled in from the engine (C-08).
- **Held-out poems:** their labels are joined at the evaluation run (WP-RES-03). One earlier check matched these poems and printed counts only; the protocol discloses it (§8). Her labels were published without any engine's output, so they are blind by construction.
- **Review sheets:** the Ghalib batches are withdrawn. The other batches stay.
- **Conflicts:** where a line does not fit her metre, the label stands. A label is changed only on another published source, cited in its place, never on the engine's result.

**Consequences.** Learning on Ghalib (#33) is unblocked, and H1 can be tested on the held-out poems matched to her ghazals, without an expert. The paper names her as the source of the labels and can no longer report an agreement between her and an independent expert, so the labels rest on one published source; it says so. Her labels are one metre per ghazal. They give no per-word weights, so golden v0 and T-golden still need a source (#116).

**Rejected.** Waiting for an expert: no date, and the labels would not be citable unless the expert is named. Having ustads verify her list: an informal check cannot be cited, and it opens questions of credit and consent without changing the labels. Using the engine's metre for the 32 unmatched poems (C-08).

**Amends.** ADR-029: the source of Ghalib's metre labels, the cross-check and the Ghalib batches. Its other decisions stand. ADR-026 as amended by it: the labelled corpus again takes its labels from Pritchett; golden v0 does not.

**Amended 17 December 2026.** By ADR-036: the remaining review batches are not sent either. The labels stand.
