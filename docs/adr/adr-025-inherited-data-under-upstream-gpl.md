---
id: ADR-025
title: "Inherited data used under the upstream GPL-2.0"
status: accepted
---

**Context.** The lexicon and metre catalogue come from the Aruuz repository, which is published under GPL-2.0 and includes the database dump (`DB/AruuzDB.sql`). The original author was asked about collaboration, data provenance and redistribution on 2 December 2026 (OQ-01) and has not replied yet. Waiting would block MS-0 and every package that depends on the lexicon.

**Decision.** Zihaf proceeds on the terms under which the data was published: it converts and redistributes the lexicon and catalogue under GPL-2.0-only, with credit in `NOTICE`, on the site and in this document, as an independent rebuild (not a fork). OQ-01 stays open as a courtesy and for provenance; an answer can widen the terms (for example "or later") or add a request, and Zihaf will honour it. It no longer blocks MS-0 or the first npm release.

**Consequences.** Data work (WP-DAT-01..03) and publication after MS-2 can go ahead. One risk remains: the repository does not say where the dictionary itself came from, and GPL-2.0 can only pass on rights its publisher held. To limit this, every lexicon row keeps its origin ID (`m:`, `p:`, `v:`, `e:`), so legacy rows can be found and replaced; new rows (`n:`) come only from sources with known terms; and if a credible claim on the original data appears, the affected rows are withdrawn and rebuilt from the corpora (RSK-02). Credit is shown wherever the data is.

**Rejected.** Waiting for the author before any data work (blocks the project indefinitely); rebuilding the lexicon from scratch now (months of work to remove a risk that may not exist, and the rebuilt lexicon would be worse).

**Amended 11 December 2026.** By ADR-029: OQ-01 is closed, as no reply came. A later reply reopens it; the rest of this decision stands.
