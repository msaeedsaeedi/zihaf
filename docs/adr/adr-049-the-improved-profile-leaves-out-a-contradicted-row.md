---
id: ADR-049
title: "The improved profile leaves out a 2015 row that a source contradicts"
status: accepted
---

**Context.** A row added from a published source (`n:`) adds a reading in the improved profile, but it cannot take away the 2015 row the source contradicts. The parity profile must weigh as the 2015 engine did (QR-01), so the old row has to stay. Both readings are then read: پیوند `==-` (Platts, Rekhta) and also `==`, تربیت `=-=` and also `===`, which Platts calls vulgar, and غریبوں `-=x` and also `--=x`, a row with its letters out of order (#239, #242). Of the 43 rows added from sources, 28 share their word with a 2015 row. A mechanical comparison finds many more 2015 rows that may be wrong (#242, #246), but a comparison is not a source (C-08).

**Decision.** The maintainer decided, on 25 December 2026:

- `data/lexicon/superseded.tsv` lists the 2015 rows that a published source contradicts. It has three columns: `id` (the 2015 row), `by` (the `n:` row with the source's reading, or empty where the row has no right form) and `source` (the page that contradicts the row).
- The parity profile reads every row as before. The improved profile, with its derivation, verb forms, izafat and the unknown-word model's training words, leaves the listed rows out. A word whose only rows are listed is a word the lexicon does not have, for the improved profile.
- The artefact marks such a reading in bit 26 of its record's info word (format 4). The rows themselves keep their 13 columns.
- Lint rule L-13 checks the table: the row exists and is not an `n:` row, it is listed once, `by` is an `n:` row of the same word, and `source` is set.
- A row is listed only where a source someone has opened contradicts it. A different weight alone is not enough, because the old row may be another word spelt the same way.

**Consequences.** A wrong 2015 row can be taken out of the improved profile without touching the parity profile or the row file. The oracle comparison of every key, which reads the lexicon with the table, holds the parity profile. Where a listed row gave a ں variant (R-WGT-050) or the R-LEX-060 reading, the improved profile makes them again from the rows it keeps. The table only grows by reviewed pull request, row by row. Each listed row also leaves the unknown-word model's training words, so the model's guesses for other words can shift slightly. The spelling suggestions (close words) still count a word whose only rows are listed as known.

**Amended.** On 25 December 2026 the maintainer agreed that an `n:` row may be a plural with a parent, so that a corrected plural keeps its base's origin (R-CRW-012, R-LEX-025) and its kind. The build reads it last and shadowed, as other `n:` rows (#242).

**Corrected.** On 26 December 2026: پہچا (`m:69771`), named below as a row with no right form, is right. Platts p. 284 has پہچنا pahućnā beside pahuṅćnā, so the row stays and is not listed (#246).

**Corrected.** On 26 December 2026: the build weighed a 2015 row by the origins of all the rows of its word (R-WGT-020), `n:` rows among them, so an Arabic بلا (`n:161`) changed the weight of the 2015 بلّا in the parity profile. It was the first row to do so. The two kinds are now weighed apart, and a test holds the parity readings of every key to those without the `n:` rows (#285).

**Amended.** On 27 December 2026 the maintainer agreed that a general rule from a published source may correct the weight of 2015 readings, not only a row listed one by one (#305). Legacy misreads نْ before a last consonant in two ways (R-WGT-050), against the handbook's §1.2, and 60 readings had the wrong weight for it. The build keeps each of these readings for the parity profile, marked as a listed row's is, and adds the corrected one for the improved profile, with the same row. The rows and `superseded.tsv` do not change, nor does the artefact's format. Listing the words instead would have left the same fault in every word nobody had looked up.

**Rejected.** A `replaces` column on `n:` rows: it would rewrite all 38 row files, and it cannot take out a row that has no right form (پہچا, `m:69771`). Editing the 2015 row and taking the parity weights from `migration/legacy-weights.tsv`: the parity profile would stop weighing the rows through the port of `assignCode` (R-WGT-010, L-12), and the letters in the taqti grid would no longer match its weights. Leaving out every row that breaks L-04: 1,115 rows, many of them weighed right, and only 6 of the 19 plurals in #242 are among them.
