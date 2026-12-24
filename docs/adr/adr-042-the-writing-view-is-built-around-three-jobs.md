---
id: ADR-042
title: "The writing view is built around three jobs, and the user can overrule the engine"
status: accepted
---

**Context.** Each view was built to its specification so that every feature exists (#142). The audit of 24 December 2026 (`docs/evidence/ui-audit.md`) found that the result of a misra changes 10 times while its 24 characters are typed, that the taqti is hidden until asked for, that one word alone is called a broken line, and that a wrong verdict is a dead end. The maintainer reviewed a clickable proposal that ran the engine, and chose from it.

**Decision.** The maintainer decided, on 24 December 2026:

- **Three jobs, one page.** Check a ghazal, write a misra live, weigh one word. A word typed alone shows its weights and readings, and is not a line that fails. It gets no meaning and no page of its own.
- **The taqti is always there**, under its misra. The bahr is a row of its own (feet, then the weights needed), and the misra's syllables are a row under it, cell for cell. A long bahr goes on two rows, split between feet, and never scrolls sideways.
- **Still while writing.** Finished words fill the cells as they are typed. The verdict comes once, on Enter or a pause.
- **An unfinished misra is read from its start.** Its words keep their places, the rest of the bahr stays open, and the view says how many sounds are left. It is not diagnosed as a line with syllables missing in the middle, unless that explains it more cheaply. The last word's closing consonant stays open, since the next word may take it. The rule and its costs are the engine's, in the step that adds the operation.
- **One misra alone, in no bahr,** shows its own weights and the nearest bahrs to choose from, not a guess at the broken word.
- **The user has the last word.** They can force a bahr, build one from the catalogue's feet, set a word's weights, and accept a misra as it is. What they set is marked as theirs, can be undone, and never enters the lexicon or the catalogue (C-08). The summary counts accepted misras apart from those that fit.
- **One sentence for each misra**, and the rest behind *More*: two levels, no deeper.
- **Look.** A printed page: black ink on white, ruled lines, square corners. In the taqti a long syllable has a blue ground and a short one a green ground, with the weight always written too. Each other colour has one meaning: action, fits, broken, doubt, the user's own.
- **Nastaliq for all Urdu text**, verse and interface. Digits are the exception: they are set in Naskh, because Nastaliq's ۱ reads as alif (found with the review sheets, `tools/review`). There is no bold Nastaliq; size and place make the hierarchy.
- **Verse is always justified** to one width, as in printed divans, and one size serves the whole poem.
- **An icon and a visible word** on every action, with everyday Urdu before the prosody term.

**Astro stays.** The maintainer asked whether Astro holds the interface back, and whether React with static generation would serve better. ADR-018 is kept. Astro only writes the pages; everything interactive is one Preact application, and the proposal was built with Preact alone. The same one-button application is 59.4 KB with React 19.3 and 5.2 KB with Preact 11.3 (minified, brotli; `docs/evidence/island-size.md`), and the first visit already misses QR-05 (2,567 ms against 2,500). To be looked at again if a part the design needs exists only for React and does not run on `preact/compat`.

**Consequences.** The engine needs two additions, each with its own rule and plan: a misra read as far as it goes, and weights and feet given by the user. The interface fonts shrink. The view shows more at once, so typing speed with every taqti open is measured (QR-03). No poet has tested the design: none was available, so what is known of its use comes from the maintainer.

**Rejected.** A side panel or a second view for the taqti: the eye would leave the verse. A verdict on every key: most are wrong. Justifying a misra only once it is finished: the maintainer chose one behaviour throughout. Kashi, a look with tiled cells and the Gulzar typeface: its cell colours were kept. Takhta, a blackboard. React islands, as above.

**Amends.** §8 "Web app views", and §10 "Typography, direction and accessibility".
