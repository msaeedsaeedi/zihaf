---
id: ADR-009
title: "Joint-sequence model for unknown words"
status: accepted
---

**Decision.** A joint-sequence n-gram model trained on the lexicon guesses the weights of a word no other source reads; the legacy heuristics are kept for parity.

**Condition, met (16 December 2026, WP-ENG-10).** It had to beat the legacy heuristics on top-1 accuracy (BM-ACC-04) within 300 KB. On 4,402 test words whose lemmas it had not seen, its first guess is right for 70.8%, against 45.0% for legacy's whole chain and 39.2% for its letter counts. The right weights are among its five guesses for 94.9%. The file is 65 KB after brotli (`docs/evidence/unknown-words.md`).

**Choices made on validation words.**

- *Alignment.* Sharing a word's weights among its letters by letter counts alone gave 43%: long syllables were often put on their first letter. Adding how many letters a weight usually ends a stretch of gave 70%.
- *Order.* Histories of two graphones (a trigram model). In the prototype, longer histories and Kneser-Ney smoothing gained at most two points (72.0% with four) for about five times the counts, all of which a first visit would download.

**Consequences.** More guesses make more lines fit, broken ones included: with all five, half the broken lines with a guessed word fit some metre. So a line is *fits* only on a likely guess, and a line that no guess fits is *not checked* rather than *does not fit* (R-RNK-040). A guess is marked as one everywhere and never becomes a lexicon row by itself (C-08).
