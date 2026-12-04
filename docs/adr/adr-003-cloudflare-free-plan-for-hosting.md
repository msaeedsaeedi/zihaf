---
id: ADR-003
title: "Cloudflare free plan for hosting"
status: accepted
---

**Decision.** Static assets and one Worker on the free plan; D1 for operational data. Move to the paid plan only when a trigger in `\S\ref{sec:scaling}`{=latex} fires.

**Consequences.** No servers; hard limits instead of surprise bills; API request sizes bounded by CPU time.

**Rejected.** AWS serverless (pay-as-you-go compute, more operations); VPS (patching, TLS, backups).
