---
id: ADR-036
title: "Published, cited work takes the expert's place"
status: accepted
---

**Context.** The rules, golden lines, explanations and launch gate all waited for a prosody expert. None has been named since the project began (OQ-03). Naming one would not settle it: their standing and work would have to be verified first, and people of that standing are hard to find. A ruling given in private cannot be checked or cited by a reader either. Published work can. The project has already moved this way twice: the handbook gives the provisional answers [@R1], and Pritchett's published metres are the Ghalib labels (ADR-033).

**Decision.** The maintainer decided, on 17 December 2026, that published work by recognised authorities settles what the expert was to settle.

- **What counts as a source.** A named author; a publication that can be found again (prosody handbook or treatise, critical edition, journal article, thesis); and a reason to trust the author, written down with the citation: their post, the publisher, or who relies on the work. The page that says it has been opened and is cited. Not a source: a model's answer or another tool's output (C-08), a forum or social post, an unnamed page, or a search result that was not opened.
- **Open questions.** Each question of `docs/evidence/expert-questions.md` gets one of three outcomes (#183): *answered*, with the citation; *sources disagree*, with each cited and the maintainer's choice and reason; or *no published answer found*, with where was searched. In the last case the provisional default stays and is marked.
- **Rule status.** *Confirmed* means that a cited source agrees. *Disputed* means that cited sources disagree with each other, with legacy or with the proposal, and the maintainer has not chosen yet; once chosen, the rule is *decided*. The maintainer changes a status, in a pull request that cites the source.
- **Golden lines.** The weights and metre of a line are taken from a published worked scansion, with its page, and checked against the page a second time (#116). The maintainer, or a contributor named with the line, does both without looking at the engine's output on it. The verse itself comes from a corpus Zihaf may ship, by a poet C-05 admits; a book, above all one still in copyright, is cited for its scansion and its text is not copied.
- **Metre-page examples.** Lines whose metre a published source names (#148).
- **Explanations (QR-12).** No book can rate our sentences. Every template cites the rule's source, and the maintainer checks 50 sampled explanations against those sources.
- **The broken set's** `checked` column is filled by the maintainer, who compares the line with its edition and the metre with its published label.
- **Review sheets (WP-QA-06).** Not sent. The tool stays.
- **Milestones.** MS-3 ends with the open questions answered from sources (#183), in place of an expert being approached. The launch gate (MS-4) is: every question has one of the three outcomes; no rule is disputed; each rule that rests on a default without a published answer says *provisional* and names its question; golden v0 meets its target (§7); QR-12 passes.

**Consequences.** No part of the project depends on an unnamed person any more. Every answer can be checked by a reader and cited in the paper. Some questions, such as which licences sound bad, may have no published answer; those defaults stay marked, and launch is allowed with them. The golden labels lose one safeguard: the person who copies them is not independent of the engine, as an expert would have been. Naming the page lets anyone repeat the check, and the paper says who copied them. The maintainer now judges sources, which needs care but no ruling of their own. Old books describe classical practice, so an answer may not hold for modern verse, and the entry says so where it matters. An expert who comes forward is still welcome: a review adds to the sources, and a correction that cites one is followed.

**Not settled here.** The agreement study (WP-RES-02, RQ5) needs two annotators. Whether two published scansions of the same poems can stand in for them is OQ-17.

**Rejected.** Keeping the expert as a gate: no date, no name. Asking poets or teachers informally: their standing cannot be shown and their answers cannot be cited. Letting the engine or a language model settle a question (C-08).

**Amends.** ADR-026: no expert is approached, and the launch gate and the held-out scoring no longer need one. ADR-029: labels and golden lines come from published sources, not from review sheets. ADR-033: the review batches it kept are not sent; its labels stand. ADR-008: its acceptance no longer waits for an expert's review of a sample.

**Amended 25 December 2026.** The maintainer decided on 23 December 2026 that golden v0 aims at about 100 lines first, not 400, mostly in metres and rules that the Ghalib labels do not cover (#116). Its target in Chapter 7 is now at least 100 lines; the launch gate is that target, and 400 lines is the target after v1 (#274). The rest of the gate stands.

**Amended 25 December 2026.** By ADR-048: QR-12 is not part of the launch gate, since explanations come after v1. It binds the release that brings them.
