# Audit of the site before the redesign

For issue #142. Written 24 December 2026 against the site built from commit `8d2b429`. The figures are those of [ui-measures.md](ui-measures.md) as first committed with this audit, before the redesign (`bun run --cwd apps/web ui` writes that file again at each step), or are marked *by script*: a one-off check on the same build, whose code is not in the repository.

**Limits.** An agent made this audit and gave the severities, and no poet was watched using the site. Nielsen calls the ratings of a single evaluator too unreliable to trust [N1], so the last column is for the maintainer's own rating. The walkthroughs show where a task can go wrong, not how often it does. No screen reader was run: the findings on them come from the page's markup.

**Severity** is Nielsen's scale [N1]: 0 not a problem, 1 cosmetic, 2 minor, 3 major, 4 must be fixed before release.

## The three jobs

The maintainer named what a poet comes to do (24 December 2026). Each was walked through at 390 px and 1366 px.

| Job | What happens today |
|---|---|
| Check a ghazal | Paste works, and every misra gets a verdict. The taqti of each is one tap away, or all are opened at once, and then other metres, breaks, hints and buttons fill several screens. A sher grows the page from 874 to 1,822 px at 390 px (by script). |
| Write a misra live | The result changes 10 times over 24 characters. Some of what it says on the way is wrong: *guessed: آخ* for the start of آخر, and *fits* a Hindi metre with the line half written (by script). |
| Weigh one word | Not served. محبت alone is *does not fit*, though its weights are known and are behind the taqti button. |

## Findings

H1 to H10 are Nielsen's heuristics [N2]. The maintainer's own findings of 24 December are marked **M**.

| # | Finding | Rests on | Severity | Maintainer |
|---|---|---|--:|---|
| 1 | **M** The result flickers while a misra is typed: 10 changes over 24 characters, and it judges words that are not finished. | H1, H5; errors wait until the field is finished [N3] | 4 | |
| 2 | **M** What is needed and what the misra has are not side by side. The metre is a name; its feet are under the grid, and its weights are nowhere on the page unless the line breaks. | H6; Gestalt proximity; Norman's mapping [D1] | 4 | |
| 3 | A wrong verdict is a dead end. The user can pin a metre or take another listed reading, but cannot give a word its own weights, use a metre the catalogue lacks, or say that the misra is right. | H3, H9 | 4 | |
| 4 | One word alone is called a broken line. | H2; mental model [D1] | 3 | |
| 5 | **M** The taqti, the main thing the site makes, is hidden until asked for. | H6; information scent | 3 | |
| 6 | **M** An opened taqti shows everything at one level: every other metre the line fits, the breaks, two kinds of hint, the grid and a pin button, all in the same small text. | H8; cognitive load [S1]; progressive disclosure [N4] | 3 | |
| 7 | On a phone the first misra starts 537 px down an 844 px screen, after an intro, a metre list, seven marks, a keyboard button, a notation switch, a layout link and an empty strip. | H8; Fitts [F1]; visual hierarchy | 3 | |
| 8 | A misra wider than its field is cut off and cannot be read whole: 278 of Ghalib's 2,371 misras at 390 px, 1,465 at 320 px, by their measured width. | H1; WCAG 1.4.10 | 3 | |
| 9 | The metre list has 154 entries in one drop-down, which cannot be searched by weights and opens on no likely metre. | H7; Hick and Hyman [K1, K2]; long drop-downs [N5] | 3 | |
| 10 | **M** Buttons are plain coloured words with no sign that they are buttons. *تقطیع* is at once a page, a button on each line and a button for all lines. | H4; signifiers [D1] | 3 | |
| 11 | The Urdu is formal, with prosody terms nowhere explained (ہجائے کوتاہ, زحافات). The maintainer reports that most users do not know formal Urdu well. | H2, H10 | 3 | |
| 12 | **M** Nothing says why the engine decided what it did unless a word is opened, and then it gives rule IDs. Short spellings (#219) and close words (R-ISL-040) are not shown at all. | H1, H10 | 2 | |
| 13 | **M** Verse is set ragged, at 24 px, not much larger than the interface around it. | Gestalt closure: a sher reads as one block | 2 | |
| 14 | **M** Spacing is uneven. An empty strip of 4.5 to 6.5 lines is kept over the verse, while the lines of an opened taqti touch. | Gestalt proximity | 2 | |
| 15 | **M** Colour has no fixed meaning. One blue marks links, buttons, the pressed state, focus and *fits*. | H4; Gestalt similarity | 2 | |
| 16 | In English the verse is at the right edge of the column and its verdict at the left. | Gestalt proximity | 2 | |
| 17 | With a taqti open, an edit moves the lines below it (#189). | H3; stability | 2 | |
| 18 | The report button on every line has the same weight as the taqti button, and says only *Wrong?*. | H8 | 1 | |
| 19 | The metre index is a page of 7,159 px at 390 px (by script), with no search. | H7 | 2 | |
| 20 | A failed load tells the user to reload. There is no button for it. | H9 | 2 | |

## WCAG 2.2 AA

axe 4.14 finds no violation at any width, on an empty page or on a sher. It does report faults planted in the page, so it was running (by script). The failures below are ones it cannot see.

| Criterion | Result |
|---|---|
| 1.4.1 Use of colour | Passes: `=`, `-` and the signs of a break are always there. |
| 1.4.3 Contrast | axe finds no failure, and leaves one place undecided. |
| 1.4.10 Reflow | **Fails.** The page is 13 px wider than a 320 px screen, not traced to one element. A long misra is cut off (finding 8), and the grid scrolls sideways. |
| 2.1.1 Keyboard | Passes by reading the code: every action has a key path. |
| 2.4.3 Focus order | Passes, but 17 tab stops come before the first misra, and 20 with a sher in the page. |
| 2.4.7 Focus visible | Passes narrowly: the only sign of focus on a misra is a 1 px line under it. |
| 2.4.11 Focus not obscured | **Fails.** Going back with Shift+Tab through 24 misras at 390 px, 41 of 75 focused controls were wholly under the sticky tools (by script). |
| 2.5.8 Target size | Passes: no control is under 24 px at the widths measured. All but the misras themselves, 27 of 29, are under 44 px, which AA does not ask for. |
| 4.1.3 Status messages | **Fails.** The verdict, the poem's summary and the loading note change with no live region. |

Not checked: a screen reader, 200% text size, forced colours, and reduced motion.

## What works and must stay

- Weights are never shown by colour alone.
- Undo covers every edit, so *Clear all* need not ask.
- The poem stays on the device, and the site works offline.
- A line is diagnosed by its poem's metre and says so when it is guessing.
- The language switches in place.

## Sources

Opened for this audit:

- N1. J. Nielsen, [Severity ratings for usability problems](https://www.nngroup.com/articles/how-to-rate-the-severity-of-usability-problems/)
- N2. J. Nielsen, [10 usability heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/)
- N3. NN/g, [Errors in forms](https://www.nngroup.com/articles/errors-forms-design-guidelines/)
- N4. J. Nielsen, [Progressive disclosure](https://www.nngroup.com/articles/progressive-disclosure/)
- N5. NN/g, [Drop-down menus](https://www.nngroup.com/articles/drop-down-menus/)
- W3C, Understanding WCAG 2.2: [1.4.10](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html), [2.4.11](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html), [2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html), [4.1.3](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html)

Cited as the origin of an idea, and not reopened:

- D1. D. Norman, *The Design of Everyday Things*, revised edition, 2013
- F1. P. Fitts, "The information capacity of the human motor system in controlling the amplitude of movement", 1954
- K1. W. Hick, "On the rate of gain of information", 1952
- K2. R. Hyman, "Stimulus information as a determinant of reaction time", 1953
- S1. J. Sweller, "Cognitive load during problem solving: effects on learning", 1988
