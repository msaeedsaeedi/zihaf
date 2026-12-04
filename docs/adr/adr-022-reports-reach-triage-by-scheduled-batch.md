---
id: ADR-022
title: "Reports reach triage by scheduled batch"
status: accepted
---

**Decision.** The report request only validates and stores. An hourly Cron Trigger on the same Worker opens issues for untriaged reports and records the issue number.

**Consequences.** One path instead of an after-response call plus a retry job; GitHub outages never affect report intake. Issues appear within an hour.
