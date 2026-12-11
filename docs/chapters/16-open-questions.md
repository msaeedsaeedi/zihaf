# Open questions {#sec-open}

| ID | Question | Owner | Needed by |
|------------|--------------------------------------------------------------------------------------|------------------------------|----------------------------|
| OQ-01 | Original author: collaboration or independent rebuild? Dictionary provenance and redistribution terms? "Or later" licence grant? Preferred credit? | Maintainer; S. Z. Asghar (contacted 2 Dec 2026) | Courtesy; no longer blocking (ADR-025); affects ADR-014 |
| OQ-02 | *Closed 3 Dec 2026*: product name is Zihaf. Domain still open. | Maintainer | Before MS-3 preview |
| OQ-03 | Who is the prosody expert, and at what cadence? The first batch of questions is ready (`docs/evidence/expert-questions.md`); the expert is approached with a working prototype (ADR-026). | Maintainer | MS-3 |
| OQ-04 | Support all 24 classical rubai metres or legacy's 12? *Provisional:* the handbook's other 12 differ only by the unscanned final short, which R-MTR-002 already produces [@R1]; closes when the expert agrees. | Expert | MS-4 |
| OQ-05 | Keep legacy fuzzy thresholds as user-visible behaviour, or only in parity? | Expert, maintainer | MS-4 |
| OQ-06 | *Closed 4 Dec 2026*: no unknown-word opt-in in v1 (ADR-023). | Maintainer | MS-3 |
| OQ-07 | Would the Aruuz Nigar maintainer co-own the public benchmark? | Maintainer | WP-QA-05 |
| OQ-08 | Courtesy permission to use Pritchett's Ghalib metre labels and the handbook's exercise key (24 ghazals, 226 lines) as test truth. Asked 8 Dec 2026; the labelled Ghalib corpus and golden v0 (WP-DAT-05) wait for the answer. | Maintainer; F. W. Pritchett (asked 8 Dec 2026) | WP-DAT-05 |
| OQ-09 | *Closed for v1, 4 Dec 2026*: Code Mode deferred (ADR-023); reopen with WP-AGT-04. | Maintainer | WP-AGT-04 |
| OQ-10 | Order of Devanagari input and qafiya/radif within MS-5. | Maintainer | MS-5 |
| OQ-11 | *Closed 6 Dec 2026*: `astro check` refuses TypeScript 7.0; `apps/web` keeps TypeScript 6 for it while the rest stays on 7 (toolchain spike, `docs/evidence/toolchain-spike/`). Revisit when 7.1 and `@astrojs/ts-content-mapper` are stable. | Maintainer | WP-WEB-01 |
| OQ-12 | *Closed 4 Dec 2026*: focused v1 scope approved (ADR-023). | Maintainer | MS-3 |
| OQ-13 | Report the five withheld legacy security issues (LD-08, LD-09, LD-13–LD-15) to the original author privately; publish details only after he confirms a fix or declines. | Maintainer | Now |
| OQ-14 | Frequency class (common, occasional, rare) of each catalogue metre. Default until answered: legacy's usage flag (13 rare, the rest common); the handbook's 37 to be mapped as a check. | Expert | WP-DAT-03 |
| OQ-15 | A word-bigram table for ranking repairs would add about 200–400 KB. Ship it as a lazy download, or not at all? | Maintainer | WP-ENG-13 |
| OQ-16 | Which venue for the first paper? Chosen once the held-out evaluation date is known; candidates in [§@sec-research-venues]. | Maintainer | WP-RES-04 |
| OQ-17 | Who is the second annotator for the agreement study, and how is their time credited (acknowledgement or co-authorship)? | Maintainer, expert | WP-RES-02 |
