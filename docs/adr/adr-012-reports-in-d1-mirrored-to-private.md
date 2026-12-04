---
id: ADR-012
title: "Reports in D1, mirrored to private triage (amended by ADR-022)"
status: accepted
---

**Decision.** The Worker stores each report and opens an issue in a private repository. No admin UI in v1.

**Consequences.** Triage uses GitHub tooling; report text never becomes public. How issues are created is amended by ADR-022.
