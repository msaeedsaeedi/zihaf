---
id: ADR-042
title: "The writing view is built around three jobs, and the user can overrule the engine"
status: accepted
---

**Context.** Each view was built to its specification so that every feature exists (#142). The audit of 24 December 2026 (`docs/evidence/ui-audit.md`) found that the result of a misra changes 10 times while its 24 characters are typed, that the taqti is hidden until asked for, that one word alone is called a broken line, and that a wrong verdict is a dead end. The maintainer reviewed a clickable proposal that ran the engine, and chose from it.

**Decision.** The maintainer decided, on 24 December 2026:

- **Three jobs, one page.** Check a ghazal, write a misra live, weigh one word. A word typed alone shows its weights and readings, and is not a line that fails; with a bahr chosen it is the start of a misra in it. It gets no meaning and no page of its own.
- **The taqti is always there**, under its misra. The bahr is a row of its own (feet, then the weights needed), and the misra's syllables are a row under it, cell for cell. A long bahr goes on two rows, split between feet, and never scrolls sideways.
- **Still while writing.** Finished words fill the cells as they are typed. The verdict comes once, on Enter or a pause.
- **An unfinished misra is read from its start.** Its words keep their places, the rest of the bahr stays open, and the view says how many sounds are left. It is not diagnosed as a line with syllables missing in the middle, unless that explains it more cheaply. The last word's closing consonant stays open, since the next word may take it. The rule and its costs are the engine's, in the step that adds the operation.
- **One misra alone, in no bahr,** shows its own weights and the nearest bahrs to choose from, not a guess at the broken word.
- **The user has the last word.** They can force a bahr, build one from the catalogue's feet, set a word's weights, and accept a misra as it is. What they set is marked as theirs, can be undone, and never enters the lexicon or the catalogue (C-08). The summary counts accepted misras apart from those that fit.
- **What is wrong is said where it is.** The word that breaks the bahr and its foot are red, and the sentence opens from the word. A sign at the start of the misra's row opens the verdict, the notes, *this misra is right* and the report; the name of the bahr row opens the other bahrs. Nothing is written under a misra: a row of words and buttons there, and before it a *More* button, were both tried the same day and turned down, the one as clutter, the other as hidden.
- **The poem at a glance** is a rail of dashes at the right edge, one for each misra, red and longer where it does not fit, that opens into the list. It replaces a sentence of counts in the bar, which is still said to a screen reader.
- **Look: calm and light.** The maintainer turned down two looks (a printed page, found dated; colourful tiles, found loud) and approved the third on 24 December 2026. A white page with a lot of space and one quiet green for what can be pressed. Each different foot of a bahr has a faint tint of its own, so a foot that comes again is seen to; a short syllable has the same tint as a long one, since a deeper shade looked like a warning; the weight is always written, and a short one is narrower. Only a fault has a strong colour. Nothing looks like blocks or beats, in the mark or anywhere else. It is light until the reader chooses the dark theme.
- **Two modes over one verse.** *Write*, a live editor (its name is the maintainer's to settle, #190), and *Taqti*, a checker: the whole text is in one box, and checking it leads to the misras of *Write*, where it is corrected; the maintainer found that a tab which changes nothing when pressed is not predictable. An empty page asks which of the two in two large buttons, with earlier work, or for a new user a poem to try, under them. A page loaded again goes back to its verse.
- **Nastaliq for all Urdu text**, verse and interface. Digits are the exception: they are set in Naskh, because Nastaliq's ۱ reads as alif (found with the review sheets, `tools/review`). There is no bold Nastaliq; size and place make the hierarchy.
- **Verse is always justified** to one width, as in printed divans, and one size serves the whole poem.
- **An icon alone, its name in a tooltip**, and never the two side by side; an action for which no icon is clear is a word alone. Every icon has its name for a screen reader. This replaces *an icon and a visible word*, of the same day. A tooltip does not open on a touch screen, so there the icons have to be understood without it.

**Consequences.** The engine needs two additions, each with its own rule and plan: a misra read as far as it goes, and weights and feet given by the user. Until the first, the words of an unfinished misra fill the bahr by place, each at its first reading, with no fault marked. Until the second, a word can take only the readings the engine knows and a bahr can come only from the catalogue; the page does not show controls for what it cannot do yet (#142). The interface fonts shrink. The view shows more at once, so typing speed with every taqti open is measured (QR-03). No poet has tested the design: none was available, so what is known of its use comes from the maintainer.

**Rejected.** A side panel or a second view for the taqti: the eye would leave the verse. A verdict on every key: most are wrong. Justifying a misra only once it is finished: the maintainer chose one behaviour throughout. Kashi, a look with tiled cells and the Gulzar typeface: its cell colours were kept. Takhta, a blackboard.

**Amends.** §8 "Web app views", and §10 "Typography, direction and accessibility".
