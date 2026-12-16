---
id: ADR-036
title: "Published, cited work takes the expert's place"
status: accepted
---

**Context.** The rules, golden lines, explanations and launch gate all waited for a prosody expert. None has been named since the project began (OQ-03). Naming one would not settle it: their standing and work would have to be verified first, and people of that standing are hard to find. A ruling given in private cannot be checked or cited by a reader either. Published work can. The project has already moved this way twice: the handbook gives the provisional answers [@R1], and Pritchett's published metres are the Ghalib labels (ADR-033).

**Decision.** The maintainer decided, on 17 December 2026, that published work by recognised authorities settles what the expert was to settle.

- **What counts as a source.** A named author; a publication that can be found again (prosody handbook or treatise, critical edition, journal article, thesis); and a reason to trust the author, written down with the citation: their post, the publisher, or who relies on the work. The page that says it has been opened and is cited. Not a source: a model's answer or another tool's output (C-08), a forum or social post, an unnamed page, or a search result that was not opened.
- **Open questions.** Each question of `docs/evidence/expert-questions.md` gets one of three outcomes (#183): *answered*, with the citation; *sources disagree*, with each cited and the maintainer's choice and reason; or *no published answer found*, with where was searched. In the last case the provisional default stays and is marked.
- **Rule status.** *Confirmed* means that a cited source agrees. *Disputed* means that cited sources disagree with each other or with the engine, and nobody has chosen yet. The maintainer changes a status, in a pull request that cites the source.
- **Golden lines.** Copied from published worked scansions, each with its page, and checked against the page a second time (#116). The engine's output is not looked at while copying. Copyrighted books are cited for the weights they give; their text is not copied.
- **Metre-page examples.** Lines whose metre a published source names (#148).
- **Explanations (QR-12).** No book can rate our sentences. Every template cites the rule's source, and the maintainer checks 50 sampled explanations against those sources.
- **The broken set's** `checked` column is filled by the maintainer, who compares the line with its edition and the metre with its published label.
- **Review sheets (WP-QA-06).** Not sent. The tool stays.

**Consequences.** No part of the project depends on an unnamed person any more. Every answer can be checked by a reader and cited in the paper. Some questions, such as which licences sound bad, may have no published answer; those defaults stay marked, and launch is allowed with them, but not with a disputed rule. The maintainer now judges sources, which needs care but no ruling of their own. Old books describe classical practice, so an answer may not hold for modern verse, and the entry says so where it matters. An expert who comes forward is still welcome: a review adds to the sources, and a correction that cites one is followed.

**Not settled here.** The agreement study (WP-RES-02, RQ5) needs two annotators. Whether two published scansions of the same poems can stand in for them is OQ-17.

**Rejected.** Keeping the expert as a gate: no date, no name. Asking poets or teachers informally: their standing cannot be shown and their answers cannot be cited. Letting the engine or a language model settle a question (C-08).

**Amends.** ADR-026: no expert is approached, and the launch gate and the held-out scoring no longer need one. ADR-029: labels and golden lines come from published sources, not from review sheets. ADR-033 stands.
