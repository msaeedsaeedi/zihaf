---
id: ADR-012
title: "Reports in D1, mirrored to private triage (amended by ADR-022)"
status: superseded
---

**Decision.** The Worker stores each report and opens an issue in a private repository. No admin UI in v1.

**Consequences.** Triage uses GitHub tooling; report text never becomes public. How issues are created is amended by ADR-022.

**Amended (ADR-050, 27 December 2026).** What a reporter typed is not mirrored: the misra, the word and the note stay in D1.

**Superseded.** By ADR-051 on 27 December 2026.
