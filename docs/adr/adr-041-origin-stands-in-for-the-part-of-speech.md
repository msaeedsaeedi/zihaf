---
id: ADR-041
title: "An izafat with no mark is read by the words' origin, not their part of speech"
status: accepted
---

**Context.** Most typed Urdu leaves the izafat zer out, and the line then misses its metre. The answer to question A5 is that the reader supplies it. R-CRW-012 was to do so between nouns and adjectives, by a part of speech in the lexicon. The lexicon has none, no source of them with a clear licence was found, and guessing them breaks C-08. Issue #97 waited on this.

**Decision.** The maintainer decided, on 23 December 2026:

- **Gate.** Both words must be of an origin that takes izafat: Persian, Arabic, or a language that came through them (handbook §3.2). A word with no origin but *unknown* passes. Function words are taken out by a closed list from Platts' grammar [R55]. No part-of-speech column is added.
- **Result.** The line *fits*, and the match names the words and their spelling with the mark. The site and the CLI show it.
- **Limits.** At most two in a line. None in Hindi and zamzama metres. Free verse is read as typed, and so is islah, except for a metre the scan already fits.
- **The hint** `missingZer` (R-ISL-050) is removed, since the scan now finds what it found.

**Consequences.** On Ghalib's labelled development lines with the marks taken off, the right metre comes first on 84.4%, from 61.9% (`docs/evidence/generated-corpora.md`). More broken lines are accepted: 29.1%, from 23.8% (BM-ACC-07). The matcher does 22% more bitset operations, and the median line takes 234 µs, over the 200 of QR-04 (`docs/evidence/benchmark.md`); bringing it back is #226. A line in Mir's metre still needs its mark typed. The cost, 1, is provisional until it can be learned (#33). Removing `missingZer` breaks the result's shape, which a 0.x version allows.

**Amended 25 December 2026** (approved by the maintainer). A form has the origin of the word it is made from: a plural or a variant its base's, a derived word that of all its bases, and بے may follow a noun. The build had left a form's origin empty, though the lint says it takes its base's (L-06). With the marks off, the right metre comes first on 87.4% of Ghalib's lines, from 85.6%, and 94.2% of the izafats supplied stand where a mark had been. Of the broken lines, 187 of 622 fit, from 184. #226 brought the median line back to about 200 µs; with this change it took 173 to 206 µs in three runs, and 173 to 200 without it, on the same machine in turn. Forms made the Urdu way (علموں, افسانے) stay out: with them more broken lines fitted, and hardly any more sound ones. Words with no origin and words in a sounded و are #267.

**Rejected.** A part-of-speech column: no source to cite. The rule in every metre: 33.6% of broken lines accepted, and a line of prose fits. The rule everywhere in islah: it names the broken word on 89% of generated lines, below the 90% that FR-ISL-04 asks for. Keeping the hint and reading nothing: that is choice (b) of A5, and leaves the line without a metre.
