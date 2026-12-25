---
id: ADR-020
title: "Static output budget"
status: accepted
---

**Context.** Generated sites multiply: pages × languages × formats. Per-word or per-example pages would reach tens of thousands of files, beyond the free plan's 20,000 per version, and make every data fix a long rebuild and upload.

**Decision.** Only fixed application pages and one page per metre, bilingual on the same page. Agent content is consolidated into `llms-full.txt` and `metres.json`. Per-word, per-line and per-example views are computed in the browser. CI fails above 400 deployed files (QR-15).

**Consequences.** About 210 files; builds and deploys stay short; free-plan headroom of two orders of magnitude.

**Changed since.** The metre pages are gone: a metre's details are in the bahr dialog (ADR-045).
