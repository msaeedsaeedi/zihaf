---
id: ADR-006
title: "Binary trie lexicon with precomputed weights"
status: accepted
---

**Decision.** A read-in-place trie with weights computed at build time; vowelled forms in a lazily loaded side file.

**Consequences.** No parsing or per-entry objects at start-up; plural and compound derivation become trie walks.
