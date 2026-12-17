# Legacy defect register {#sec-defects}

Defects found in the 2015 code, verified at commit `058fcd6`. Engine defects become regression tests and rule decisions; web defects have no counterpart in the new system. Security defects are listed by ID only: their details go to the original author privately and are published here only after he confirms a fix (OQ-13).

| ID | Defect | Location | Area | Treatment |
|------------|---------------------------------------------------------------|-------------------------------------|--------------|------------------------------|
| LD-01 | De-duplication loop adds duplicate branches. | `Scansion.cs:340--358` | engine | Readings are sets; regression test |
| LD-02 | Likely index typo: `stripped[2]` where `[1]` was meant. | `Scansion.cs:753` | engine | Decided from a cited source (ADR-036); rule + test |
| LD-03 | Diacritic table (11 marks) lacks U+0657 and U+064C. | `HelperClasses.cs:520` | engine | R-NRM rules ([App. @sec-unicode]) |
| LD-04 | No normalisation of Arabic vs Urdu letter forms. | `HelperClasses.cs:544--576` | engine | R-NRM-010.. |
| LD-05 | API scans only the first line (loop `break`s after one line). | `DefaultController.cs` | API | New API scans all lines |
| LD-06 | One DB connection and a 13-way `LIKE` query per word. | `Scansion.cs:1665--1720` | perf | Removed (ADR-006) |
| LD-07 | Reading tree enumerated per metre (exponential). | `codeTree.cs` | perf | Removed (ADR-007) |
| LD-08 | Security issue; details withheld until the author confirms a fix. | web layer | security | No counterpart; to be reported privately |
| LD-09 | Security issue; details withheld until the author confirms a fix. | web layer | security | No counterpart; to be reported privately |
| LD-10 | Like counter UPDATE is broken. | controllers | web | No counterpart |
| LD-11 | Rate limit / blacklist never fires. | `CreateController`, `isValid` | web | Replaced by Turnstile + rate limiting |
| LD-12 | `ReportWord` is dead code. | controllers | web | Replaced by FR-REP-01 |
| LD-13 | Security issue; details withheld until the author confirms a fix. | web layer | security | No counterpart; to be reported privately |
| LD-14 | Security issue; details withheld until the author confirms a fix. | web layer | security | No counterpart; to be reported privately |
| LD-15 | Security issue; details withheld until the author confirms a fix. | web layer | security | No counterpart; to be reported privately |
| LD-16 | 14 values repeat in the metre ID array (1–6, 8–12, 35, 36, 103), on 30 extra rows; 103 joins two unrelated metres. | `Meters.cs:16` | data | Kept as `legacy_id`; listed in `data/catalogue/anomalies.md` (L-26) |
| LD-17 | Izafat and ataf overwrite the previous word's codes, so the plain reading is lost. | `Scansion.cs:3822--3967` | engine | Ataf keeps both readings (R-CRW-020); a typed izafat mark still replaces the plain one (R-CRW-010) |
| LD-18 | Caesura check is partial: only a word ending one syllable past the caesura is tested; longer words cross it unchecked. | `codeTree.cs:533--550` | engine | R-MTR-010 full check (improved profile) |
