# Architecture decision records

One file per decision: `adr-NNN-short-title.md`. Chapter 13 of the architecture document collects every file here in number order, with a generated summary table, so adding a file is all it takes.

```markdown
---
id: ADR-025
title: "Short decision title"
status: proposed        # proposed | accepted | superseded
---

**Context.** Why a decision is needed.

**Decision.** What was decided.

**Consequences.** What follows, good and bad.

**Rejected.** Alternatives and why not.
```

Rules: IDs are never reused. A replaced decision keeps its file with `status: superseded` and a `**Superseded.** By ADR-NNN.` part. Part names are free (`Pending.`, `Approved.` and others are in use); each part is a paragraph that starts with the bold name and a full stop.
