---
id: ADR-006
title: "Binary trie lexicon with precomputed weights"
status: accepted
---

**Decision.** A read-in-place trie with weights computed at build time; vowelled forms in a lazily loaded side file.

**Consequences.** No parsing or per-entry objects at start-up; plural and compound derivation become trie walks.

**Amended 5 December 2026.** Rows also carry the word's origin, an integer reading prior and a reserved rime-key field (empty in v1), so ranking and the later rhyme stage need no format change ([App. @sec-evidence]).
