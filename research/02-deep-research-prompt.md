# Deep-research prompt

Paste everything below the line into a deep-research model. Bring back the full report, including its source list.

---

I am building **Zihaf**, an open-source, explainable engine for **Urdu poetic scansion (taqti')** and **diagnosis and repair of metre errors (islah)**. It is a rebuild of *Aruuz* (Sayed Zeeshan Asghar, 2014–15, GPL). It runs in the browser. Its design:

- A lexicon of syllable weights, plus a joint-sequence (n-gram) grapheme-to-weight model for unknown words.
- Each line becomes a lattice of possible readings, one per prosodic licence (e.g. shortening a final long vowel, dropping or merging letters, izafat, conjunctive waw, nun ghunna).
- A **bit-parallel matcher** tests all ~300 Urdu metres (bahr, with zihaf variants and the Hindi/mutadarik "zamzama" families) in one pass over that lattice.
- Integer costs for each licence, learned from verse labelled only with its metre, rank the readings.
- For a line that fits no metre, an **islah** layer finds the nearest metre (edit-distance-style error layers), points to the word that breaks it, explains why, and suggests fixes.

I want a thorough, sourced literature and resource review to decide (a) what is already done, (b) whether our ideas are novel enough for a research paper, and (c) what data and tools could improve the system. Please cover:

**1. Urdu, Hindi and Punjabi computational prosody, as completely as you can.** All papers, theses (including Pakistani and Indian universities, CLE/UET Lahore, FAST, NUST, Jamia, AMU, JNU), and software: Aruuz, Rekhta Taqti (any public description of its method), UPMVM (Zaman et al., IJIMAI), Urdu-language papers and books on computerised taqti, GitHub projects. For each: method, metre inventory size, evaluation data, accuracy, whether it handles licences, whether it diagnoses errors.

**2. The closest methods in other aruz traditions.** Arabic (rule-based and neural, including BASRAH, AMIS, Ashaar, Al-Shaibani), Persian (Ganjoor tools, Iranian theses, any Persian scansion software), Ottoman Turkish (especially *A Lattice-Based HMM Approach to Aruz Scansion of Ottoman Poetry*, arXiv 2611.12691: summarise its method, training, results, data), Kurdish, Pashto, Sindhi, Uyghur/Chagatai.

**3. Repair and diagnosis of metrical errors in any language.** Systems that find the nearest metre, localise the faulty word or syllable, explain it, or suggest corrections. Include Sanskrit (Chandojñānam fuzzy matching, chandas tools), Arabic rhythm-aware phrase insertion, English and Russian meter checkers, and poetry-writing assistants. Is there any evaluation against expert corrections?

**4. Algorithms.** Prior uses of bit-parallel string matching (Shift-And/Shift-Or, Myers, Wu–Manber, Baeza-Yates–Navarro) for metre or multi-pattern matching over lattices or weighted automata. Weighted finite-state scansion (OpenFst, Pynini, Hayes's or Kiparsky's frameworks). Approximate matching against many patterns over a DAG. Learning licence or constraint weights from weakly labelled data (MaxEnt/Harmonic Grammar, Noisy HG, EM over lattices). PROSODIC-style metrical tension/uncertainty metrics.

**5. Grapheme-to-phoneme and diacritics for Urdu.** Urdu G2P, aerab/diacritic restoration, vowelled lexicons, syllabification, and joint-sequence models (Sequitur, Phonetisaurus). Model sizes and accuracies, especially models under ~1 MB that could run in a browser.

**6. LLMs and metre.** Benchmarks or studies of LLM scansion, meter identification or metrically constrained generation for Urdu, Hindi, Persian, Arabic, Sanskrit, Telugu, Portuguese, Russian, English (2023–2026). How well do frontier models scan Urdu? Any constrained-decoding work using a scansion engine as the constraint?

**7. Data.** Urdu poetry corpora with metre labels, gold syllable-level scansions (e.g. Pritchett's *A Desertful of Roses* for Ghalib, Pritchett & Khaliq's *Urdu Meter* handbook, Kanda, Shamsur Rahman Faruqi's *Aahang aur Arooz*), dictionaries with pronunciation (Platts, Urdu Lughat Board, Farhang-e-Asifiya, Nurul Lughat), recitation audio. For each: size, format, licence or copyright status, and whether redistribution is allowed.

**8. Novelty assessment.** For each of these, state whether it has been published and by whom:
- (a) islah with explanation, for any aruz language;
- (b) bit-parallel all-metres matching over a reading lattice;
- (c) interpretable licence costs learned from metre-only labels;
- (d) an open Urdu scansion benchmark with syllable-level gold;
- (e) an LLM evaluation on Urdu taqti;
- (f) differential testing of a scansion engine against a legacy implementation.

Suggest the strongest paper framing and suitable venues (ACL/EMNLP/LREC-COLING, LaTeCH-CLfL, WILDRE, DSH, etc.) with 2027 deadlines if known.

**9. Beyond scansion.** Adjacent features a scansion engine enables and their prior art: rhyme and radif/qafiya analysis, ghazal-level consistency checks, metre-aware search, stylometry from metrical habits, metre-aware TTS/recitation, teaching tools.

**Output format:** organise the report by the numbered sections. In each section, give a table (work, year, authors, venue, link, method, data, result, relevance to Zihaf), then a short synthesis. Give full citations with DOIs or arXiv IDs, and say clearly when you could not verify something. Prefer primary sources. Include non-English sources (Urdu, Persian, Arabic, Turkish) with translated titles.
