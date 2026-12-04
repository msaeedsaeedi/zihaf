# Research phase 5: radif, qafiya and deterministic methods

Status: 2026-12-04. Input: the second Gemini run ([sources/gemini-qafiya-2026-12-04.md](sources/gemini-qafiya-2026-12-04.md), kept verbatim), from the prompt in [05](05-deep-research-prompt-qafiya.md). I checked the claims that change our plans; the rest are marked **[unchecked]**. This note keeps what matters for Zihaf's design and drops the rest.

## 1. What was checked

| Claim | Checked how | Result |
|---|---|---|
| `urduhack/urdu-words` as an open word list | GitHub API | **MIT**, ~150k bare Urdu words. Spellings only: no pronunciation, no weights. Useful for coverage tests and for spotting typos (is this a real word?), not for scansion. |
| Ganjoor's rhyme tooling (`GanjoorPdfToGdb`) | GitHub API | **AGPL-3.0**. We may borrow its *ideas* (rhyme consensus over second hemistichs, outlier flags), never its code. |
| Wiktionary Urdu via Kaikki.org as the "best open lexicon" | kaikki.org page | Only **9,244** Urdu words. Licence is Wiktionary's (CC BY-SA, plus GFDL). Too small to be a base. At most a cross-check for pronunciation and origin. |
| "Finite-State Machine for Persian Meters, Sādhanā 45:246" | Same DOI as Abbas & Asif 2020 | **Misattributed.** That is the Punjabi ghazal paper from phase 2. Ignore this row. |
| arooz.org: offline engine, 44k-word dictionary, ghazal mode with qafiya and radif | **[unchecked]**, vendor claims | Proprietary. Useful as a sign that an offline engine with a rhyme check fits on a device. |
| Chaame (Persian rhyme/radif dataset, ICWR 2026); quantum rhyme detection | **[unchecked]** | The dataset may be useful for its annotation schema. The quantum/neural work is excluded by D1. |

## 2. Qafiya rules, in the form an engine needs

The report's rule summary (letters ravi, ridf, qaid, ta'sis, dakhil, wasl, khuruj, mazid, na'ira; vowels rass, ishba', hazw, tawjih, majra, nafaz; faults iqwa, ikfa, sinad, ita) matches standard ilm-e-qafiya. Page-level citations to *Bahr ul-Fasahat*, *al-Mu'jam* and Faruqi are **[unchecked]**. An ustad must review the rule specification anyway (QR-12), so this is the starting draft, not the authority.

**Where Urdu practice differs from the classical theory**, and the engine must follow Urdu:

1. Letters that sound the same rhyme: س/ص/ث, ز/ذ/ض/ظ, ت/ط, ح/ہ. Classical Arabic theory would call these faults.
2. ma'ruf vs majhul vowels do **not** rhyme in ridf: نور /uː/ vs شور /oː/, تیر /iː/ vs شیر /eː/. The script hides the difference for و.
3. An aspirate is one sound: تھ is not ت, so ہاتھ does not rhyme with بات.
4. Nun ghunna (ں) is nasalisation, not a consonant. Whether ـاں rhymes with ـان is disputed.
5. Some faults are tolerated in Urdu: sinad-e-ta'sis (کامل with دل) is common practice.

**Consequence: three levels, as in our graded-verdict idea (04 §2.5).**
- *Error*: undisputed faults (ikfa, iqwa, sinad-e-ridf, sinad-e-tawjih).
- *Warning*: disputed cases (ita-e-khafi, nasal vs. non-nasal -aan, sinad-e-ta'sis).
- *OK*.

Which case falls in which level is a reviewed data file, like licence costs.

## 3. The design consequence: rhyme needs sound, not spelling

Almost no qafiya rule can be decided from bare Urdu spelling. Short vowels, و as /v uː oː au/, ی/ے as /j iː eː æː/, final ہ as consonant or vowel, ھ and ں all hide the sound. Our lexicon stores **weights**, not **sounds**. So:

- **New lexicon field: a rime key per reading.** For each reading, store the *ending* of the word as phonemes:
  - the vowel before the ravi, with its quality (ma'ruf/majhul) and a nasal bit;
  - the ravi consonant, after folding letters that sound the same and fusing aspirates;
  - what follows the ravi.

  This is small, a few bytes per reading. It goes into the build-time compiled lexicon (ADR-006), next to the weight string.
- **Scansion picks the reading, rhyme reads its key.** The lattice path chosen in Stage 6 says which homograph and which licence apply, and so which rime key. Example: the metre decides whether a word is read with a short or a long vowel before the rhyme. Rhyme checking is therefore a stage *after* the poem-level metre choice (a Stage 9), and it needs no lattice of its own.
- **Where the rime key comes from.** The legacy lexicon's `Muarrab` (vowelled) column marks short vowels on many entries, but not ma'ruf/majhul for و. Candidate sources:
  - derive what we can from `Muarrab` and spelling rules;
  - Platts' romanisation distinguishes these vowels, but the licence of the DSAL digitisation is **[unchecked]**;
  - Wiktionary IPA, as a cross-check only.

  Gaps go to the expert. **R5-style measurement needed:** what share of rhyme words in real ghazals get a definite rime key.

## 4. Detecting radif and qafiya (deterministic)

The report proposes a procedure, adapted from Ganjoor's consensus method:

1. Normalise the script.
2. Take the longest word *suffix* shared by a clear majority of second hemistichs (not all of them, so one noisy line doesn't break it). That suffix is the radif. If it is empty, the ghazal is ghair-muraddaf.
3. The word before the radif is the qafiya.
4. Check the matla (both hemistichs), and any husn-e-matla.
5. Flag the lines that don't fit.

Edge cases it names, which go into our test set:
- the radif spelled differently in different lines (ہے/ھے, لئے/لیے, گئے/گۓ, ہوتاہے/ہوتا ہے);
- a qafiya that differs only in short vowels (دل/گل): settled by rime keys, not by spelling;
- izafat on the qafiya word.

The majority threshold (65% in the report) is a tunable parameter, not an established constant.

Ghalib's diwan on Wikisource is organised by radif letter, which gives us a free sanity check for radif detection on ~270 poems.

## 5. Typo vs. metre error (extends 04 §2.1)

A concrete rule, all deterministic:

- **Channel cost**: low (1–2) for common Urdu confusions:
  - letters that share a shape and differ only by dots: ب پ ت ٹ ث ن ی, ج چ ح خ, د ڈ ذ, ر ڑ ز ژ, س ش, ص ض, ط ظ, ع غ, ف ق, ک گ;
  - ہ/ھ/ح;
  - a joined or split word (نہیںہوتا, کرکے);
  - a missing madd or hamza.

  High cost (5+) for anything else.
- **Decision**:
  - The word is unknown, *and* a cheap neighbour makes the line scan → "probably a typo of X".
  - The word is valid and no cheap neighbour fixes the metre → metre error, so go to islah.
  - The word is a rare valid word, and a common neighbour one dot away fixes the metre → **report both**. Never auto-correct silently.

Our R4 run already showed the need: ہےکس (missing space) and Arabic ي/ه made clean lines fail.

## 6. Repair search (extends 04 §2.3)

All of these are searches over the lattice we already build:

- **Closed-class swaps**: a reviewed table of function words with the same meaning but different weight, added as extra lattice edges with a fixed cost during islah only:
  - اک ↔ ایک, مجھ ↔ مجھے, تجھ ↔ تجھے, نہ ↔ نہیں;
  - پہ ↔ پر, و ↔ اور, کہ ↔ جو, ہی/بھی.

  This would have repaired two of our R4 broken lines (B04 ایک→اک, B14 پر→پہ).
- **Reordering**: swap neighbouring *blocks*, not single words. Keep izafat chains, postpositional phrases (دل میں) and compound verbs (کر دیا) together. Use a small window.
- **k-best**: list the cheapest alternatives over the lattice with a fixed tie-break: cost, then lexicon order, then position. The same input always gives the same list.

The report suggests a word-bigram table to rank fluency. Its size estimate (≈200–400 KB compressed) is large against ADR-020's static budget. **Open question:** ship it as a lazily loaded extra, only fetched when the user asks for repairs?

## 7. Learning integer costs (refines ADR-008)

The methods the report names fit D1: they are learned offline and shipped as integers.

- **MaxEnt / Harmonic Grammar:** weighted constraints, which is exactly our "licence costs". Hayes' MaxEnt work on English pentameter is a scansion precedent.
- **Lexically scaled MaxEnt** (SCiL 2019): a global cost per licence, plus a small, penalised per-word adjustment. That is a principled version of legacy's `exceptions` table, with words that behave oddly absorbing their own exception. Worth considering as the model for ADR-008.
- **Harmonic Grammar via linear programming** (Potts et al. 2010): solve directly for the smallest integer costs that keep known-good readings ahead of bad ones. This is an alternative to rounding EM output.
- **Safeguards against self-training bias**, which complete 04 §1.4:
  1. use only poems with a clear dominant metre (≥80% of lines and a wide margin);
  2. drop lines whose best two readings are nearly tied;
  3. set a minimum cost for rare licences, so they can't drift to zero;
  4. after every iteration, check a small hand-scanned set that *includes broken lines*, and stop if detection of broken lines gets worse.

## 8. Lexical resources, revised

| Resource | Use | Status |
|---|---|---|
| Legacy Aruuz lexicon (GPL-2.0) | base; already has origin labels on ~70% of entries | ours to use |
| `urduhack/urdu-words` | coverage and "is this a word" checks for typo detection | MIT, checked |
| Platts (DSAL) | short vowels, ma'ruf/majhul, origin, for rime keys | 1884 text is public domain; DSAL database terms **[unchecked]**, so ask DSAL |
| Wiktionary Urdu (Kaikki) | cross-check only | 9.2k words, CC BY-SA |
| Urdu Lughat Board, Feroz-ul-Lughat, CLE/WordNet | manual reference for the expert, never bundled | copyrighted or paid |
| Farhang-e-Asifiya (Internet Archive scans) | none for now; the OCR is too noisy | rights **[unchecked]** |

## 9. Changes to the improvement list (04)

- **2.1** typo vs. metre error: now has a concrete rule (§5).
- **2.3** repairs: closed-class table and block reordering (§6). The synonym list is still open.
- **2.5** graded verdicts: the same three levels serve both metre and rhyme (§2).
- **1.4** self-training: four safeguards (§7).
- **New, D2:**
  - rime keys in the lexicon (§3);
  - a rhyme stage after the poem-level metre (§3);
  - radif detection by majority suffix (§4).

  The rime keys belong in the data model *now*, even though the rhyme stage ships after v1. Otherwise the lexicon format changes later.
