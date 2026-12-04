# Research phase 8: how arooz.org presents scansion (UX review)

Status: 2026-12-04. Reviewed in the browser while signed in, with a few short test inputs. arooz.org is the strongest of the three tools we tested in R4 (06, R4c), so its interface is the closest thing to a current standard for users. This note records what it does, what works, what is missing, and what Zihaf should take or avoid. Each point names the requirement or work package it touches (chapter 4, chapter 15).

"aruuz.org" doesn't load; this note is about **arooz.org**.

## 1. The product around the checker

The checker is one part of a poetry site:
- **Home:**
  - a *sher of the day* with its weight pattern and metre name ("Mutaqarib Musamman Salim · both lines in meter");
  - a strip with the past week's shers;
  - a *poem of the day*;
  - *Today's zameen*: write a sher on a given poet's ground, with the bahr, the qafiya words and the radif shown, then "Write it in the checker";
  - *New voices* (send a poem, which an editor reads), the iPhone app, and four entry cards (Check the meter, Find a rhyme, Meet the poets, Learn the craft).
- **Library:** 25,000+ poems by 1,373 poets, each poem linked to its metre.
- **Qafiya dictionary** (63,756 rhyme words), a dictionary, **10 lessons** (arooz, ghazal, rabt, bahr, qafiya and radif, …), and a **bayaz** (saved poems) per account.
- **Limits:** 3 free checks, then sign-in. Roman script is the default input.

The checker is surrounded by reasons to come back daily. That is product strategy, not engine design, but two features touch our data: examples per metre and a rhyme dictionary.

## 2. The checker, step by step

**Input.**
- One large text box, one line per misra. Three sample buttons (Ghalib, Iqbal, Mir).
- Roman or Urdu script. Roman is converted to the library's spelling: `dil e nadan` became *dil-e-nādāñ*, with the izafat inserted, even in a line that isn't in its index.
- With the Urdu toggle, a **diacritics bar** appears above the box: Zabar, Zer, Pesh, Jazm, Shadda, **Izafat**, Khari Zabar, Khari Zer.

**Say what you're scanning.**
- Form: *Ghazal*, *Nazm* or *Azad Nazm*. Each gets one sentence on what the scanner will do ("Every line in the same bahr; line lengths are fixed…").
- Target bahr: *Auto: detect dominant bahr*, or a searchable list of about 136 metres. Each row gives the Urdu name and its feet. The list is grouped into classical bahrs, rubai metres, and the Hindi and zamzama families.
- Checking starts on a button, not as you type.

**Verdict card.**
- Headline: *In meter · All 2 lines*, *1 of 2 lines in meter* (with one coloured bar per line), *Not sure* ("This fits only a rare bahr. A line or two can fit one by chance, so check more lines, or choose your bahr above"), *Out of meter · No bahr fits these lines*, or *Not checked* with a reason ("write numbers as words").
- The metre name in English transliteration and in Urdu, and the feet as chips with their weights (`fā'ilātun = - = =`).
- Actions: *Save to bayaz*, *Send for publication*.

**Taqti panel**, the core of the page:
- Filter: *Where it breaks* (the default: only broken lines open), *All*, *None*.
- For each line: its number and status, an **Edit** button (inline text box, *Save & re-check*, *Cancel*; the edit also updates the main input), and the line with the breaking word in red with a wavy underline.
- Below each line, a grid:
  - word headers over syllable cells, each cell showing its letters and weight;
  - a colour band per foot, with the foot's name under it;
  - **dotted** cells for flexible syllables ("the bahr chose the weight in it");
  - **red** cells for the break, and empty *missing* cells where syllables are absent;
  - one gap line: "One syllable short · 15 where the bahr has 16".
- A switch between `= -` and `2 1` notation, zoom buttons for the results, and a one-sentence legend.

**Side panel.**
- *Originality check*: each line is compared with 400,296 published misras. The panel is honest about error ("about one line in a thousand is flagged by mistake, so a twelve-line ghazal has roughly a 1.2% chance of one wrong flag. Read the line again and decide for yourself").
- *More in this bahr*: examples with poet and dates, and a link to "All poetry in this bahr (1825 more)".

**Tour:** four steps (input, word breakdown, feet, related poetry). The text says "green" for a correct syllable, but the grid now uses blue and beige, so the tour is slightly out of date.

## 3. What is missing or weak

1. **No fix suggestions.** Clicking the red word does nothing. The user learns *where*, not *what to write*.
2. **One answer only.** There are no alternative metres, no "also fits X", and no reason why a word weighs what it does. "Not sure" is the only statement of confidence.
3. **Precision without accuracy.** For a single broken line the nearest metre is usually wrong (06, R4c), yet the gap message ("15 where the bahr has 16") looks exact.
4. **The qafiya dictionary ignores vowels.** Rhymes for دل are matched on the letter suffix ـل: تل، سل، شل، ظل، مل، چل. چل (*chal*) doesn't rhyme with *dil*. That is exactly the error a rime key with vowel quality avoids (07 §3).
5. **An account wall after 3 checks**, and the scan runs on their side (not inspected, but sign-in implies a server).
6. **The Urdu toggle** changed the address to `/ur/check` and added the diacritics bar, but the page text stayed English **[verify]**.

## 4. What Zihaf should take

| # | Idea | Why | Touches |
|---|---|---|---|
| 1 | **Say what you're scanning**: form (ghazal, nazm, free verse) and an optional pinned metre, with Auto as the default | Makes islah well defined: the target metre comes from the user or the poem, not a single line (06 R4c lesson 3) | Stage 8, FR-ISL-04, WP-WEB-04 |
| 2 | **The taqti grid**: words → syllable cells → foot bands; dotted = flexible, red = break, empty = missing | Clear, and teaches as it shows. A good base for our islah view | WP-WEB-03/04 |
| 3 | **Add what it lacks to the grid**: on the red word, the rules behind its weight (rule IDs, plain words) and suggestions that fit | Our FR-ISL-03 and FR-ISL-05 are exactly the two gaps | FR-ISL-03, FR-ISL-05 |
| 4 | **Four verdicts**: in metre / not sure (rare metre, or close readings) / out of metre / not checked (with a reason) | Users already see this on arooz; it matches 04 §2.5 and §3. Borrow the wording "a line or two can fit one by chance" | result schema, FR-TAQ, WP-WEB-03 |
| 5 | **Show alternatives** when two metres or readings are close: "also fits X (rare)" | arooz hides them; we have the margin from Stage 8 | 04 §3.1 |
| 6 | **"Where it breaks" as the default view** for poems | Long ghazals stay readable | WP-WEB-03 |
| 7 | **Inline edit and re-check per line**. With a sub-millisecond engine in the browser it can be **live as you type** | Faster loop than arooz's button and server | WP-WEB-02/04 |
| 8 | **`= -` / `2 1` notation switch** | Both notations are taught; cheap | WP-WEB-03 |
| 9 | **A diacritics bar** (zer, izafat, tashdid, khari zabar…) next to the input, and a hint on ambiguous words: "add a mark to choose" | Tiryaki gains 13 points from vowelled text (09 §1); the bar makes marks easy to type | FR-UI-02, 09 §7 item 7 |
| 10 | **Examples in the same metre** on the result and on each metre page | Users like it; our metre pages (FR-MTR-01) need examples anyway. Only from text we may ship (08: public-domain diwans under CC BY-SA) | FR-MTR-01, WP-WEB-05 |
| 11 | **Honest error rates in the interface**, as in their originality panel | Fits our "report confidence" principle | explanations |

## 5. What Zihaf should avoid

- An exact-looking gap against a metre picked from one line. When the target is uncertain, say so, and offer to pin the metre.
- A single answer with the alternatives hidden.
- A rhyme dictionary that ignores vowels (when qafiya comes, D2).
- An account wall or server dependency. Zihaf runs in the browser, offline, with no limit (FR-UI-03, D1).

## 6. Open questions for R7

1. **Roman input.** arooz makes Roman the *default*, which suggests many users type that way. Zihaf is Urdu-script only today. Is a Roman mode "Later"? It needs a deterministic transliterator with a lexicon (arooz's turns `dil e` into an izafat), and it adds a new source of error.
2. **Known-line index** (arooz's originality check). It could also feed islah: a known line means "probably a typo" (09 §2). It depends on a corpus we may ship. Later, if at all.
3. **The surrounding product** (sher of the day, zameen challenge, library). That is out of the engine's scope, but the zameen idea (metre + qafiya + radif given; write a sher and check it) is a natural use of the qafiya checks in D2.
