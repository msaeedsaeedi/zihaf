---
id: ADR-040
title: "An agent copies golden lines, the maintainer checks each one; the verse may come from a public-domain book"
status: accepted
---

**Context.** ADR-036 takes golden lines from published worked scansions. It has the maintainer, or a named contributor, copy each line and check it, and takes the verse itself from a corpus Zihaf already ships. *Bahr-ul-Fasahat* (Najm-ul-Ghani, 1927) prints couplets with their split foot by foot, and its scan is marked public domain on archive.org. Golden v0 needs 400 lines, which is a lot of typing for one person. Many of the verses in the book are by poets Zihaf's corpora lack.

**Decision.** The maintainer decided, on 21 December 2026, for the 20-line pilot (#116):

- **Copying.** An agent (a model at least as strong as Claude Opus 5.5: the pilot's Haiku copy was unusable) copies the verse and its split from the page image. A second agent copies them again without seeing the first copy. Neither runs the engine on the lines, or sees its output, before the maintainer has checked them. The maintainer checks every line against a picture of the page. A line counts only after that check, and says who made it.
- **Word weights** come from the printed split alone. Where the split does not settle a word, the word stays open with the reason (C-08).
- **The verse** comes from Zihaf's corpora where they have it with the same words. Otherwise it is copied from the book, in modern spelling, if the edition and the poet are in the public domain (C-05). A book still in copyright is cited for its scansion only, as before.
- **Ghalib** is not taken from such a book. Part of his poems is held out (§7 "Corpora"), and his lines have Pritchett's labels (ADR-033). Every other line is compared with the held-out hash list and with Ghalib's development text, and the data lint refuses his names (L-37). A line of his under another poet's name, in a spelling neither part has, is caught only by the maintainer's check.

**Consequences.** C-08 still holds: the source is the page, and a person has compared the line with it. Two independent copies show how often an agent misreads, and the maintainer's check catches what both missed. Reading the book's pages shows held-out lines of Ghalib to the agent; each time is recorded in the evaluation protocol (§8 there). Whether golden v0 keeps a full check of every line is decided on the pilot's error rates.

**Rejected.** The maintainer copies and the agent checks: 400 lines of typing. Checking only where the two copies differ: an error made twice would go unseen. Corpus lines only: the rare metres would have almost none. Waiting for the freeze (evaluation protocol §7): golden lines are needed to build.

**Amends.** ADR-036, "Golden lines".

**Amended 25 December 2026.** Golden v0 is at least 100 lines, not 400 (ADR-036 as amended on this date). The copying, the blind second copy and the maintainer's check of every line stay as decided here.

**Amended 25 December 2026** (decided by the maintainer). The pilot's 20 lines count toward golden v0's 100 (Chapter 7, "Corpora"). A verse the book prints without a poet's name is a last resort: its poet is first looked for in an opened source, and such a verse is taken only if golden v0 would fall short of 100 without it, and then only after the maintainer is asked again (C-05).
