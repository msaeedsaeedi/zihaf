---
id: ADR-004
title: "Prosody data in git; deploy-time pipeline"
status: accepted
---

**Decision.** Lexicon, catalogue, rules, costs, messages and corpora are text in git; CI builds and deploys the artefacts.

**Consequences.** Every data change is reviewed, diffed and reversible; no data infrastructure.

**Rejected.** A database-backed dictionary with an admin UI (the legacy approach).
