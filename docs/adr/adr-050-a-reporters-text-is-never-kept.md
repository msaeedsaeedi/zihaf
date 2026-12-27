---
id: ADR-050
title: "A reporter's text is never kept"
status: accepted
---

**Context.** A report sent with consent carries the misra, the chosen word and a note (FR-REP-02). The triage job cleared them when the report's issue was closed, unless the issue had the label `corpus`: then the text stayed, in D1 and in the issue, for the regression corpus (WP-QA-08, #199), which is public. The privacy policy written for launch (WP-OPS-03, #62) had to say that a reported misra could be published. That conflicts with C-05: the corpora hold only public-domain poetry, with a citation for every line, and a reporter's own misra is neither.

**Decision.** The maintainer decided, on 25 December 2026: never publish it. The misra, the word and the note are always deleted when the report is closed, in D1 and in the triage issue's body, whatever the issue's labels. A test of a reported fault uses a public-domain line with the same fault, with its citation. Consent covers sending the text only.

**Consequences.** The triage job no longer reads labels (ADR-022 amended), so a closed issue with many labels is no longer left open for a maintainer. The privacy policy, the report form's hint, §10's privacy table, the regression corpus (§7, §12, WP-QA-08, #199) and the report format (App. B) say this. C-05 is unchanged. A fault that only a reporter's own line shows waits until a public-domain line with the same fault is found. D1 Time Travel can still restore cleared text for 7 days, as for any change to D1. Reports already resolved are not asked about again, so one resolved with `+corpus` before this decision would keep its text; on 25 December 2026 production had none (a read-only count in D1: no resolution ending in `+corpus`, and no resolved report with text), and no triage issue carried the label. A report whose issue cannot be edited stays open, with its text, until a maintainer resolves it by hand (App. B).

**Amended 27 December 2026.** The maintainer decided that the text also goes when a report stays open: the misra, the word and the note are cleared 90 days after the report was sent, in D1 and in the triage issue's body. The report stays open without them. Before this, a report nobody closed kept its text for as long as it was open. The hourly job clears D1 first, which needs nothing from GitHub, then edits up to 10 issues a run; an edit GitHub refuses is owed until it succeeds (App. B). D1 Time Travel and GitHub's edit history hold the earlier text as they do after a report is closed. A report that needs its text longer has to be worked on, or its fault shown by a public-domain line, within the 90 days.

**Rejected.** Keeping a reported misra with the reporter's consent: C-05 does not allow it, and the consent the form asks for is for sending, not for publishing.
