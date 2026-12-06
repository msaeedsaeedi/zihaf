---
id: ADR-007
title: "Bit-parallel multi-metre matcher"
status: accepted
---

**Decision.** All patterns compiled into position bitsets; one lattice pass whose state is the set of live patterns; automata for Hindi and zamzama; error layers for islah.

**Consequences.** All metres tested in one pass; no enumeration of combinations; cost grows with the bitset width, not the number of combinations.

**Rejected.** Legacy per-metre reading trees; a trie of metres walked per combination.

**Amended 6 December 2026.** A lattice state is (word boundary, syllable offset, carry state), not (word boundary, carry state): readings of one word differ in length, and merging paths that reached a boundary at different offsets would compare later syllables with the wrong pattern positions. A brute-force reference matcher is written before the kernel, and property tests require the two to agree on matches and cheapest paths ([§@sec-matcher]).
