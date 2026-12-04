---
id: ADR-007
title: "Bit-parallel multi-metre matcher"
status: accepted
---

**Decision.** All patterns compiled into position bitsets; one lattice pass whose state is the set of live patterns; automata for Hindi and zamzama; error layers for islah.

**Consequences.** All metres tested in one pass; no enumeration of combinations; cost grows with the bitset width, not the number of combinations.

**Rejected.** Legacy per-metre reading trees; a trie of metres walked per combination.
