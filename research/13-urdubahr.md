# Research phase 11: urdubahr.com ("Baḥr")

Status: 2026-12-04. A fourth tool, found by you after R4. Reviewed in the browser: its About page, the Scan, Weight and Meter pages, and 16 lines of our test set entered by hand, one at a time. Not a full 50-line run. The site links no terms of use and no source code. It names repository files (`docs/reviews/18-urdupoetry-bahrs.md`, `scripts/import_platts.py`) but doesn't link the repository. **The author is not named anywhere.** By your estimate from how it is built, the site is young, about 1.5 years old at most. So it has no track record yet: treat its accuracy claims as the author's own, not as checked by others.

## 1. What it is

A teaching site built **directly on Pritchett & Khaliq**: "Rules: Pritchett & Khaliq, chs. 1–3. Word lists verified against the same." Its 37-metre catalogue is the handbook's. It has three parts:
- **Scan:** paste a misra, sher or ghazal.
- **Weight** and **Meter:** lessons, drills and look-up, with audio. Each foot is sung with sarangi and tabla, and the syllables light up as they play.
- **Ghazals:** Pritchett's Ghalib and Mir, plus poets from Rekhta, Sufinama and Urdushahkar. Each poem is filed by metre, which the engine works out itself.

There is also a separate Persian scanner, checked against Ganjoor.

**Accuracy it claims**, against the handbook's own answer key:
- 225 of the 226 lines in the 24 exercise ghazals fit;
- 23 of 24 ghazals get the right metre;
- on Pritchett's syllable-by-syllable scansion of a Mir ghazal in Hindi metre, **108 of 108 syllables** match.

**Data it uses:** Pritchett's transcriptions (Ghalib, Mir), Sean Pue's transliteration graph (`ghalib.js`), Platts, Fallon and Steingass via DSAL (treated as public domain because of their age), Google's Dakshina romanisation data (CC BY-SA 4.0) and Makhzan word counts (MIT).

## 2. Our test lines

| Line | Result | Compared with R4 |
|---|---|---|
| T04, T05 (Mir, Hindi metre) | **Both scan.** It adds: "Mir's Hindi meter is loose enough that even some ordinary sentences fit it. One line proves little — add the rest of the ghazal." | First tool to pass both. All three others failed them |
| T03, C14 | scan, correct metre | arooz.org hedged C14 as "rare" |
| N03 (Arabic ي/ه) | scans | like arooz.org |
| N01 (joined ہےکس) | doesn't scan | all tools fail it |
| B13 (دل ناداں, no zer) | scans in Ghalib's metre, shown *with* the zer, as "the reference example for this bahr" | it found the famous line in its corpus |
| B04 (ایک for اک) | scans, same metre | like Rekhta; arooz.org rejects it |
| B02 (an extra word) | scans as a rubai metre | over-accepted, like arooz.org's "rare" |
| B03, B09, B11, B12 | **rejected**: "Doesn't scan as typed (N syllables). No classical bahr fits these syllables" | B03 was accepted by Rekhta and Aruuz-Nigar |
| P01, P02 (prose) | rejected | arooz.org also rejects them; Rekhta accepted both |
| P03 (Urdu with English) | no new result; the previous line's result stays on screen | a bug |

On the 7 broken lines tried, it accepts 3 (B02 in another metre, B04 as a spelling variant, B13 because it recognised the line) and rejects 4. arooz.org, on the same 7, accepts 1, hedges 2 as rare and rejects 4. So it is about as strict as arooz.org, and it is the only tool that also passes Mir's metre.

## 3. The interface

- **Every syllable cell explains itself.** Hovering shows the rule: "Fixed Short: one short vowel letter; always scans short", "Fixed Long: two letters or long vowel".
- **Tap a syllable to change its reading** and rescan (our FR-TAQ-06).
- The legend has seven marks: long, short, flexible, **anceps slot**, **extra**, **caesura**, **grafted**.
- **"Same bahr as …"** shows a famous line in the same metre.
- **▶ Play** the rhythm as typed.
- A "Read as" selector (Urdu, Devanagari, Roman; detected automatically), and transliteration.
- The text goes into the page address (`#/scan?t=…`), so a result is shareable by link.

## 4. What it teaches Zihaf

1. **Hindi metre is solvable with Pritchett's model.** 108 of 108 syllables on a Mir ghazal, and both our Mir lines. This supports E8 (12): use Pritchett's eight-foot model as the spec. D7 (Hindi metre is a Must) is realistic.
2. **The right warning for a loose metre.** "One line proves little — add the rest of the ghazal" is exactly the hedge we want for Hindi metre and rare metres from a single line (12 E9, U2). Borrow the idea.
3. **A gold test set made by an expert already exists:** the handbook's 24 exercise ghazals (226 lines) with Pritchett's answer key. It is the clearest benchmark for us, and urdubahr's 225/226 is the bar. Using it needs the same courtesy permission as her Ghalib labels (OQ-08). → Widen OQ-08 to cover the exercise key.
4. **Explanations per syllable, on hover or tap,** are the simplest form of FR-ISL-03. "Fixed Short: one short vowel letter" is a template generated from a rule ID, which is what our explanations already plan (chapter 6). Add "tap a syllable to change its reading" to the taqti grid (U3, FR-TAQ-06).
5. **Its B13 success comes from a corpus of known lines**, which D5 rules out for us. For Zihaf, B13 depends on implied izafat (E5, expert A5).
6. **Text in the address** makes results shareable, but it puts poems into server logs and browser history. That conflicts with our QR-10 and C-06 (no share links). Not for us.
7. **Data licences:** it treats DSAL's Platts and Steingass as public domain because of the books' age. Our position (08) stays: the 1884 text is public domain, but DSAL's digitisation is published under CC BY-NC-ND, so we don't bundle data derived from it without DSAL's permission.

## 5. What it means for note 11 (the ustad questions)

urdubahr is not an ustad. Its rules are Pritchett's, chapters 1–3, so it agrees with the handbook by design. Pritchett's answers can be the **provisional defaults** until an expert answers (12 §8):
- A7 (extra final short), A8 (rubai), A10 (flexible monosyllables), B1 (the Hindi metre spec), C1 (the order of checks) and part of A9 (word weights) have direct answers in the handbook. They are now filled in note 11 as provisional;
- A1, A4, A5 and A6 are about how *acceptable* a licence is, and about disputed variants. The handbook is cautious on these, so they still need an expert.

## 6. If its source becomes available

It names files in a repository but links none. If its code and data are published, check the licence. With a compatible licence, it would be the best fourth reference engine: Pritchett-based, with Hindi metre. Without one, use it as a black box only, like Aruuz-Nigar.
