# Deep-research prompt 2: radif, qafiya and deterministic methods

Paste everything below the line into a deep-research model. Bring back the full report with its source list. It goes to `sources/` verbatim.

---

I am designing **Zihaf**, an open-source engine for Urdu poetic scansion (taqti') and metre-error diagnosis (islah). It runs entirely in the browser, with no server. Hard constraints: the engine must be **deterministic** (same input, same output) and as close to exact as possible, so **LLMs and other generative models are excluded** at runtime and as sources of data or labels. Statistics compiled into fixed tables are fine (n-gram models, EM-learned integer costs, finite-state machines). It already has a syllable-weight lattice per line, a bit-parallel matcher over ~300 metres, and poem-level metre choice. I now need a sourced review in two parts.

## Part A: radif and qafiya (rhyme and refrain) in Urdu ghazal

1. **Classical rules.** Give the full Urdu/Persian/Arabic theory of qafiya, with definitions and Urdu examples:
   - the rhyme letters: harf-e-ravi, ridf (asli/za'id), qaid, ta'sis, dakhil, wasl, khuruj, mazid, na'ira;
   - the vowels: rass, ishba', hazw, tawjih, majra, nafaz;
   - the kinds of qafiya;
   - recognised faults: iqwa, ikfa, sinad, ita (and ita-e-jali / khafi), tazmin and others;
   - matla, husn-e-matla, and how radif interacts with qafiya.

   Where Urdu practice differs from Arabic/Persian theory, say so. Name authoritative sources: Najmul Ghani Rampuri *Bahr ul-Fasahat*, Shamsur Rahman Faruqi *Aahang aur Arooz*, Pritchett's ghazal pages, Kaleem Aajiz, Shams-e-Qais *al-Mu'jam*, Khwaja Nasir Tusi *Mi'yar ul-Ash'ar*, and others.
2. **What a program needs.** Which of these rules depend only on spelling, and which need pronunciation (short vowels, nun ghunna, do-chashmi he, ی/ے, و as vowel or consonant)? What phonetic representation of the word ending is enough to decide qafiya? Which cases need human judgement or remain disputed among scholars?
3. **Prior computational work on rhyme in aruz traditions.** Urdu (Aruuz-Nigar `radeefkafiya.py`, arooz.org ghazal mode, Rekhta), Persian (Ganjoor tools, any qafiya detectors), Arabic (rhyme/qafiya detection, rawiy identification, e.g. Ashaar or Arabic poetry-analysis papers), Ottoman (Kurt & Kara and successors), Kurdish. For each: method, rules covered, evaluation, availability, licence.
4. **Detecting radif automatically.** Methods for finding the refrain (the longest common word suffix across the second hemistichs) and the qafiya before it, including ghazals whose radif is empty (ghair-muraddaf). Edge cases: a radif whose spelling varies, a qafiya that differs only in short vowels, a matla where both hemistichs rhyme.

## Part B: deterministic methods for the scansion engine

5. **Weighted finite-state or dynamic-programming methods for scansion and repair** that are fully deterministic: edit-distance alignment of syllable weights with prosodic costs, k-best path enumeration, minimal-repair search (fewest changes to make a line fit), word reordering as repair, and closed-class word substitution. Include work from any poetic tradition (Sanskrit, Greek, Latin, English, Russian, Persian, Arabic) and from spelling correction / OCR post-correction that could carry over.
6. **Telling a typo from a metrical error**: deterministic methods for noisy-channel spelling correction in Perso-Arabic script (Urdu, Persian, Arabic) and confusable characters (ي/ی, ك/ک, ه/ہ/ھ, joiners). Small models that can run in a browser, under ~1 MB.
7. **Learning integer costs from weak labels**: EM over lattices, MaxEnt / Harmonic Grammar weight learning, and self-training from confident outputs, specifically how to avoid confirmation bias. Practical recipes and pitfalls.
8. **Urdu lexical resources with pronunciation or etymology** that can be redistributed under an open licence: Platts (DDSA), Urdu Lughat Board, Feroz-ul-Lughat, Farhang-e-Asifiya, Nurul Lughat, CLE/CRULP lexicons, Urdu WordNet, Wiktionary Urdu. For each: what it marks (vowels, origin, part of speech), size, digital format, and licence or copyright status of the digital copy.

**Output format:** one section per numbered item. Where there are several works, a table (work, year, authors, venue, link, method, data, result, licence, relevance), then a short synthesis. Full citations with DOIs, arXiv IDs or stable URLs. Mark anything you could not verify. Prefer primary sources, and include Urdu, Persian and Arabic sources with translated titles.
