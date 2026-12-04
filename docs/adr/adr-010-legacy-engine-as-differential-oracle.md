---
id: ADR-010
title: "Legacy engine as differential oracle"
status: accepted
---

**Decision.** Run the 2015 engine classes unchanged against MySQL 5.6 with the dump's default collation; cache outputs per corpus line.

**Consequences.** Parity is measured, not assumed. The oracle reflects 2015, not the live aruuz.com.
