---
id: ADR-009
title: "Joint-sequence model for unknown words"
status: proposed
---

**Decision.** Joint-sequence n-gram model trained on the lexicon; legacy heuristics kept for parity.

**Pending.** Accept if top-1 accuracy beats the legacy heuristics (BM-ACC-04) within 300 KB.
