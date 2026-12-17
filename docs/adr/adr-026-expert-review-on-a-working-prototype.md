---
id: ADR-026
title: "Expert review on a working prototype"
status: accepted
---

**Context.** No prosody expert is named yet (OQ-03). Experts are busy, and a question sheet alone gives them little reason to give time; a working tool that scans their own verse does.

**Decision.** The expert is approached once there is something to try: the CLI and a preview of the taqti view at MS-3, with the rule specification, the golden candidates and the question sheet attached. Until then, rules stay *proposed* or *legacy-only* with the handbook's answers as provisional defaults [@R1], and golden v0 lines are labelled by the maintainer from published sources (Pritchett's Ghalib labels and the handbook) and marked unreviewed.

**Consequences.** Engine work is not blocked. More rework is possible when the expert disagrees, which the rule lifecycle and the behaviour diff are built to absorb. MS-1 no longer requires the first batch to be sent; MS-4 (launch) and the paper's agreement study (WP-RES-02) still require the expert. The held-out test part is only scored after expert review.

**Amended.** By ADR-029: golden v0 and the labelled corpora are not seeded from Pritchett's labels; their labels come from the expert through the review sheets.

**Rejected.** Waiting for the expert before building (no tool to show, so no expert); launching without an expert (violates QR-12 and the launch gate).

**Amended 16 December 2026.** By ADR-033: the Ghalib corpus takes its metre labels from Pritchett; golden v0 does not.

**Amended 17 December 2026.** By ADR-036: no expert is approached; published, cited work settles the questions, and the launch gate and the held-out scoring no longer need an expert.
