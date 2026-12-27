---
id: ADR-022
title: "Reports reach triage by scheduled batch"
status: superseded
---

**Decision.** The report request only validates and stores. An hourly Cron Trigger on the same Worker opens issues for untriaged reports and records the issue number.

**Consequences.** One path instead of an after-response call plus a retry job; GitHub outages never affect report intake. Issues appear within an hour.

**Amended (#151).** The same job also resolves reports whose issue was closed, clearing their text unless the issue is labelled `corpus` (Appendix @sec-formats). Resolution follows the close within an hour, or a few hours when a backlog exceeds a run's 50 calls.

**Amended (ADR-050).** No label keeps the text: the job always clears it, and no longer reads labels. Since 27 December 2026 the text is in D1 only, so the job edits no issue.

**Amends.** ADR-012: how issues are created.

**Superseded.** By ADR-051 on 27 December 2026.
