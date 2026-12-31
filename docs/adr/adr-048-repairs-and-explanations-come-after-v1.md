---
id: ADR-048
title: "Repairs and explanations come after v1"
status: accepted
---

**Context.** ADR-023 puts all of islah in v1: naming what is wrong, explaining it from the rules, and suggesting repairs. The first is built and on the site: a misra that breaks its bahr is marked with its word and foot. Explanations (WP-ENG-11, #35), repair suggestions (WP-ENG-13, #37) and the rest of the islah view (WP-WEB-04, #50) are not. A trial on 24 December 2026 (#37) found that swaps of common words and a new word order make 100 of 507 broken lines fit, and that many of the new orders read badly, which nothing in the engine can tell. A wrong repair or a wrong explanation misleads a poet more than none.

**Decision.** The maintainer decided, on 25 December 2026, that these three come after launch, as a feature to be researched first, with the maintainer closely involved. What follows from that, approved with this record:

- v1 has the diagnosis as it is built: the misra, the word and its foot, the nearest metres, and words close to an unknown one (FR-ISL-01 to FR-ISL-04, FR-ISL-07).
- FR-ISL-05 (repairs) is *Later*. WP-ENG-11, WP-ENG-13 and what is left of WP-WEB-04 move from MS-4 to MS-5.
- QR-12, the maintainer's check of 50 sampled explanations, leaves the launch gate of ADR-036, since v1 has no explanation templates to sample. It binds the release that brings them. The rest of the gate stands.
- No code for the three is written before their research and plan are agreed with the maintainer.

**Consequences.** Launch no longer waits for work whose design is open (#35, #37, #50). At launch the site says which word breaks a misra and whether it has a sound too short, too long, missing or extra; it does not give the rule behind that in words, nor suggest a repair, beyond a close word for one the lexicon lacks; other tools offer repairs. The engine's results keep their rule IDs, so explanations can be added without changing them. The Urdu text of the engine's own messages was to come with WP-ENG-11: until then `message.ur` is null in the npm packages, the HTTP API and the MCP server. The site has its own Urdu wording (#190).

**Rejected.** Repairs limited to swaps of common words at launch: in the trial they mended 2% of the lines. Leaving QR-12 in the gate: launch would wait for WP-ENG-11.

**Amends.** ADR-023: the scope of v1. ADR-036: the launch gate, without QR-12.
