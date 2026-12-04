Literature and Resource Review for Zihaf: Explainable Urdu Scansion and Islah
The existing Urdu computational prosody landscape leaves a clear opening for Zihaf. Available Urdu systems—most notably Aruuz (aruuz.com)1, its active Python port Aruuz-Nigar3, Rekhta Taqti4, arooz.org6, and UPMVM7—either stop at rule-based pattern matching without formal evaluation of error repair, rely on proprietary backends and dictionaries5, or report only meter classification without explainable islah7. Across all retrieved aruz and classical verse literature, no existing system combines a reading lattice with browser-native bit-parallel all-metres matching, weakly supervised integer licence costs, and expert-evaluated islah. The closest methodological precursors in adjacent traditions are Mehmet Emre Tiryaki's lattice-based Hidden Markov Model (HMM) for Ottoman aruz (2026)9, Mahmudi and Veisi's multi-reading Kurdish meter classifier (2023)11, Kurt and Kara's Ottoman flaw-tagging algorithm (2012)13, and Terdalkar and Bhattacharya's edit-distance repair tool Chandojñānam for Sanskrit (2023)14.
Zihaf's design is strong enough to anchor a peer-reviewed research paper. Four specific pillars have no verified prior publication in the indexed literature: (1) bit-parallel all-metres matching over a reading lattice, (2) interpretable integer licence costs learned from metre-only labels for Urdu, (3) an open Urdu scansion benchmark with syllable-level gold annotations paired with an LLM evaluation on Urdu taqti', and (4) differential testing against a legacy scansion engine (Aruuz). While islah-style mismatch or repair outputs exist in engineering artifacts (Aruuz, Aruuz-Nigar, arooz.org, Kurt & Kara's Ottoman tool, and Chandojñānam)3, no study in any aruz tradition has evaluated automated error localization or repair suggestions against expert human corrections.
For immediate system improvement, three accessible resources stand out: Aruuz-Nigar's modular GPL-3.0 Python implementation for differential testing and rule verification3, the humair025/urdu-g2p-dictionary (described on its HuggingFace dataset card as containing 478,000+ word-to-IPA mappings) alongside CRULP's 80,000-word diacritized lexicon for deriving base syllable weights17, and Ali and Hussain's letter-level trigram diacritizer (95.37% accuracy) as a blueprint for a <1 MB browser-side fallback19. Major data gaps remain: sizes, machine-readable formats, and redistribution licences could not be verified for classical Urdu prosody references (Pritchett's A Desertful of Roses and Urdu Meter, Kanda, Faruqi's Aahang aur Arooz, Platts, Urdu Lughat Board, Farhang-e-Asifiya, and Nurul Lughat) or Urdu recitation audio, meaning Zihaf will likely need to construct and release its own open evaluation benchmark.
1. Urdu, Hindi, and Punjabi Computational Prosody

Work
Year
Authors
Venue
Link
Method
Data
Result
Relevance to Zihaf
Aruuz (عروض)
2014–2015 (site © 2021–2026)
Sayed Zeeshan Asghar
Web app / GitHub (aruuz.com, v2.1.1)
aruuz.com2; GitHub cited in7
Automated taqti', paband/azad modes, islah view on unmatched lines; tree/state-machine matching per Python port3
Internal meters list & poet corpus on site1
Original GPL-2.03; metre count & accuracy unverified
Direct legacy target for rebuild, rules, and differential testing3
Aruuz-Nigar
2026
Tarique Sani
GitHub (GPL-3.0)
tariquesani/aruuz-nigar3
Python port of Aruuz: rule-based word/length scanners, pattern_tree / state_machine, scoring, explanation_builder.py, islah.py, radeefkafiya.py, Flask + FastMCP3
urduhack/urdu-words for qafiya dictionary index3
Works well on regular bahr; caveats on bahr-e-hindi/zamzama; weak on Rubai; no formal accuracy3
Reference implementation for Python verification, explanation UI, and differential testing3
Rekhta Taqti (Beta)
Active 2024–2026
Rekhta Labs
Web app (rekhta.org/taqti)
rekhta.org/taqti4
Proprietary algorithm: Urdu/Devanagari/Roman input, syllabification, 2/1 weight assignment, shortening licences (e.g., naghma 22→21), mistake rectification4
Per Rekhta: Rekhta Dictionary + 70,000 ghazals from rekhta.org4
Metre inventory & accuracy unverified (proprietary)5
Benchmark UX reference for Devanagari/Roman input and zer-e-izafat marking4
arooz.org
Active (year unverified)
Unverified
Web app (arooz.org/check)
arooz.org/check6
Urdu/Roman input (maps Roman to Urdu), auto-detects dominant bahr or forces chosen bahr, highlights non-fitting words in red, checks qafia/radif6
Internal library spelling list6
Accuracy & metre count unverified
UI pattern for word-level red error highlighting and Roman input6
UPMVM: A Metrics Verification Model for Urdu Poetry
2025
Asia Zaman, Zia Ud-Din, Sajid Iqbal, Asma Al Shuhail
IJIMAI 9(6), pp. 61–75 (CC BY 4.0)
DOI: 10.9781/ijimai.2025.09.0017
Rule-based architecture for detecting the meter of Urdu ghazal verses via rhythmic pattern matching7
3 datasets (feature extraction, token ID, evaluation); exact size unverified7
94% average accuracy7
Primary peer-reviewed Urdu baseline; islah / licence learning not verified7
Arud Meter Paper by Asia Zaman
Unverified (cites 2020)
Asia Zaman
Romanpub PDF (venue unverified)
romanpub.com PDF27
Rules mapping mutaharik/sakin letters to sabab, fasla, and afail; vowel/consonant weight rules (1/2)27
19 most common Urdu Arud meters (Table 2)27
Accuracy & error diagnosis unverified
Documents pedagogical Urdu afail/zehaf ruleset27
Computing prosody to detect the Arud meter in Punjabi Ghazal
2020
Muhammad Raihan Abbas, Khadim Hussain Asif
Sādhanā 45, Article ID 0246
ias.ac.in/describe/article/sadh/045/024628
2-phase rule-based + FSA: phonological transforms (gemination, removing weightless aspiration/nun ghunna, tonal modification, cross-word grafting), flexible syllable weights, Cartesian match via regex/FSA28
37 standard Arud meters; corpus size unverified28
Qualitative ("satisfactory results"); numeric accuracy unverified28
Closest Indic aruz pipeline to Zihaf's lattice and phonological licences28
Stanza Type Identification using Systematization of Versification System of Hindi Poetry
2021
Audichya, Saini
IJACSA 12(1) (CC BY 4.0)
thesai.org IJACSA 12(1)29
Rule-based metadata generation and stanza-type identification for Hindi poetry rules30
Unverified in sources
Accuracy & error diagnosis unverified
Relevant to Hindi stanza/prosody systematization30
Urdu Arooz - Irtiqaaee Mutaaleah (Evolutionary Study of Urdu Prosody)
Unverified
Muhammad Zubyre Khalid
Dissertation abstract (university unverified)
Scribd abstract31
Theoretical 2-phase pruning and restructuring of conventional Urdu prosody31
Theoretical dissertation (non-computational)31
N/A
Theoretical motivation for systematic meter taxonomy31

Peer-reviewed computational work on Urdu, Hindi, and Punjabi poetic aruz remains sparse. UPMVM (2025) is the only peer-reviewed Urdu meter identifier with a reported accuracy (94%), but its retrieved abstract and metadata do not document error localization, repair suggestions, or open release of its three evaluation datasets7. In contrast, the open-source engineering ecosystem around Aruuz and Aruuz-Nigar explicitly tackles prosodic licences, scoring, explanation construction, and islah (islah.py, explanation_builder.py), while candidly documenting gaps in bahr-e-hindi, bahr-e-zamzama, and Rubai without publishing quantitative accuracy benchmarks3. Abbas and Asif's Punjabi ghazal system (2020) is architecturally the closest South Asian paper to Zihaf: it normalizes written text toward recitation phonology (handling gemination, weightless do-chashmi he and nun ghunna, and word-boundary grafting) and uses finite-state automata over flexible syllable weights across 37 meters, though it notes the combinatorial cost of a "Cartesian product type matching"28.
Unverified gaps: No computational taqti' papers or theses from FAST, NUST, Jamia, AMU, or JNU, nor Urdu-language books or papers specifically on computerised taqti' (beyond classical Urdu treatises such as Syed Hasan Kazim's Ilm-e-Arooz-o-Qafiya-o-Tareekh Goi and Mohammad Aslam Zia's Ilm-e-Arooz Aur Urdu Shairi32), could be verified in the retrieved material. Other retrieved items—a CLE workshop on Urdu intonational speech prosody33 and Kaushal and Dutta's (2023) SVM genre classifier over 401 Punjabi poems34—do not perform metrical scansion.
2. Closest Methods in Other Aruz Traditions

Work
Year
Authors
Venue
Link
Method
Data
Result
Relevance to Zihaf
A Lattice-Based HMM Approach to Aruz Scansion of Ottoman Poetry
2026
Mehmet Emre Tiryaki
arXiv preprint (cs.CL)
arXiv:2611.12691v19
Reading lattice over undiacritized modern Turkish spelling + HMM whose hidden states are meter positions9
Held-out Ottoman Divan test set (exact size & training details unverified)10
77.6% full-line accuracy vs. 26.8% rule-based, 55.0% neural, 63.6% Claude Opus 5.5; open-sourced10
Closest architectural twin: lattice + probabilistic weights for undiacritized aruz9
An algorithm for the detection and analysis of arud meter in Diwan poetry
2012
Atakan Kurt, M. Kara
Turkish J. Elec. Eng. & Comp. Sci.
journals.tubitak.gov.tr10
Syllable-length DB lookup + med disambiguation via flawReduction heuristic + flaw tagging (med, imâlah, zihaf, drop/merge/metathesis) + recited output13
20 plain + 45 mixed Ottoman templates; >300 poems DB11
Quantitative accuracy unverified in sources
Key prior art for separating permissible anomalies from flaws and optimizing med placement13
BASRAH: an automatic system to identify the meter of Arabic poetry
2012
M. Alabbas, Zainab A. Khalaf, Khashan M.
Natural Language Engineering
Cited in11
Rule-based numerical prosody with preprocessing for short-vowel diacritization and phonemic conversion37
16 Arabic meters11
>96% precision (per11)
Classic rule-based numerical prosody baseline11
A Rule-Based Algorithm for the Detection of Arud Meter in Classical Arabic Poetry
2017
Belal Abuata, A. Al-Omari
Int. Arab J. Inf. Technol. (IAJIT)
iajit.org/paper/375410
5-step rule-based transformation into Arud Writing (al-kitabah al-arudiyyah) and pattern matching40
Classical Arabic verses40
Qualitative ("high accuracy")41
Explicit orthographic-to-arudi transcription rules40
AMIS (Pattern Matching in Meter Detection of Arabic Classical Poetry)
Unverified
Unverified
Unverified
ResearchGate42
Iterative exhaustive & pruned pattern-combination DB + similarity + disambiguation rules (e.g., Kamil vs. Rajaz)42
Vocalized classical Arabic corpus42
99.3% precision (cited prior CFG baseline: 75% on 128 verses)10
Illustrates ceiling precision when full short-vowel diacritics exist42
Meter Classification of Arabic Poems Using Deep BiRNNs
2020
Maged S. Al-Shaibani et al. (per11)
Pattern Recognition Letters 136(1)
ResearchGate44
Featureless character-level BiRNN / GRU on undiacritized Arabic verses43
MetRec (55,400 verses, 14 meters)43
94.32% test accuracy44
Proves neural meter ID works without diacritics, but lacks syllable-level explanation43
Ashaar: Automatic Analysis and Generation of Arabic Poetry
2023
Zaid Alyafeai, Maged Saeed Al-Shaibani, Moataz A. Ahmed
arXiv preprint (cs.CL)
arXiv:2307.0621837
Deep diacritization + arudi binary beat conversion + patterns_mismatches + meter/era/theme models + generation45
Large classical Arabic corpus46
Open-source toolkit; exact task scores not in sources
Reference pipeline pairing neural diacritization with symbolic arudi analysis45
Persian Aruz Scansion Studies (Mojiri; Jafari Qamsari; Yousefi; Shahrestani & Chehreghani)
Unverified
Mojiri; Jafari Qamsari; Yousefi; Shahrestani & Chehreghani
Speech Commun. (Shahrestani) & Persian works cited in11
Cited in11
Transliteration-dictionary fallback (Mojiri); phoneme distribution + poetic rules emitting light/heavy/ambiguous strings (Jafari Qamsari); data-driven (Yousefi)11
Persian poetry38
65% precision (Mojiri); >98% acc. (Jafari Qamsari); 92% acc. (Yousefi)11
Jafari Qamsari's L/H/ambiguous representation mirrors Zihaf's licence lattice38
Automatic meter classification of Kurdish poems
2023 (preprint 2021)
Aso Mahmudi, Hadi Veisi
PLoS ONE 18(2): e0280263
DOI: 10.1371/journal.pone.0280263 (arXiv:2102.12109)11
Sorani G2P + syllabifier + enumerating line readings with licences (lengthening, lightening, word fading) + poem-level distance scoring11
VejinBooks Kurdish corpus (12 poets; DOI: 10.5281/zenodo.4079471)11
97.3% precision (meter type), 96.2% (pattern)11
Demonstrates poem-level aggregation over per-line reading variants11

Adjacent aruz traditions split sharply along orthographic lines. In Arabic, because classical verses are often vocalized—or restored via large neural diacritizers such as Ashaar45 and Abandah et al.'s >1.7M-verse system (reported at ~96% in43 and 97.27% in11)—both exhaustive rule matchers (AMIS 99.3%, BASRAH >96%)11 and featureless RNNs (MetRec 94.32%)43 reach mid-to-high 90% accuracy.
In Persian, Kurdish, and Ottoman Turkish, omitted short vowels and blurred vowel length force systems toward Zihaf's lattice-and-scoring paradigm. Tiryaki (2026) highlights this gap starkly on modern-orthography Ottoman Divan poetry: the available rule-based scanner manages only 26.8% full-line accuracy, whereas decoding a reading lattice with an HMM reaches 77.6%, beating a comparably supervised neural tagger (55.0%) and few-shot Claude Opus 5.5 (63.6%)10. Note that because the full body of arXiv:2611.12691v1 could not be accessed35, Tiryaki's exact HMM parameter estimation procedure (e.g., EM vs. Viterbi training), meter inventory size, and corpus counts remain unverified. Relevant Turkish philological studies cited in Tiryaki's reference list—such as Düzenli and Bulak's Aruz Vezninin Türk Şiirine Tatbikinde Başvurulan İmlâ/Telaffuz Tasarrufları ve Mahiyetleri (Spelling and Pronunciation Licences Applied in Adapting Aruz Meter to Turkish Poetry and Their Nature) and Saraç's Divan Şairlerinin Aruz ve Kafiye Kullanımına Dair Bazı Tesbitler (Some Findings on Divan Poets' Use of Aruz and Rhyme)9—provide linguistic taxonomies of these licences, as does the Persian treatise Waznshenasi va Arūz (Prosody and Aruz)48.
Unverified gaps: No Persian scansion software tools (including Ganjoor-integrated scansion engines or Robabi / Azimi), nor any computational aruz scansion systems for Pashto, Sindhi, or Uyghur/Chagatai, could be verified in the retrieved sources (retrieved Sindhi literature covered syntactic POS tagging rather than poetry49).
3. Repair and Diagnosis of Metrical Errors

Work
Year
Authors
Venue
Link
Method
Data
Result
Relevance to Zihaf
Chandojñānam: A Sanskrit Meter Identification and Utilization System
2023 (preprint 2022)
Hrishikesh Terdalkar, Arnab Bhattacharya
18th World Sanskrit Conf. (WSC 2023)
arXiv:2209.14924; ACL Anthology14
Direct + regex lookup, then normalized Levenshtein fuzzy match (1 - edit / len) over L/G signatures; line & verse modes; emits i(L/G), d, r fix suggestions14
14 digital/OCR versions of 1,038 Sanskrit verses (17 meters)15
98.2% error tolerance (389 verses in Table 2) recovering chanda from corrupted text15
Closest published repair/localization architecture; lacks human-islah eval14
An algorithm for the detection and analysis of arud meter in Diwan poetry
2012
Atakan Kurt, M. Kara
Turkish J. Elec. Eng. & Comp. Sci.
journals.tubitak.gov.tr13
Identifies meter, flags flaws (med, imâlah, zihaf, drop/merge/metathesis), picks med site via flawReduction, outputs recited form13
>300 Diwan poems in teaching DB13
Precision/recall vs. experts unverified13
Precedent for distinguishing anomalies from flaws via global flaw minimization13
Rhythm-Aware Word Substitution (ByT5-B-AR)
2025
Unverified in sources
ACL ArabicNLP 2025, pp. 195+
aclanthology.org/2025.arabicnlp-main.15.pdf46
Byte-level ByT5 conditioned on verse context + G2B (arudi binary beat pattern) to substitute/insert rhythmically compliant Arabic words46
Diacritized classical Arabic verses (≥50% diacritized)46
Outperforms baselines on rhythmic adherence & word prediction (exact column labels truncated)46
Blueprint for neural rhythm-conditioned word replacement inside islah46
Ashaar (patterns_mismatches)
2023
Zaid Alyafeai et al.
arXiv preprint
github.com/ARBML/Ashaar45
Compares extracted arudi_style binary strings to meter templates and outputs patterns_mismatches45
Classical Arabic poetry45
Localization accuracy unverified45
Lightweight binary mismatch diagnostic45
Aruuz / Aruuz-Nigar / arooz.org / Rekhta Taqti
2014–2026
Asghar; Sani; Rekhta Labs
Web apps / GitHub
aruuz.com16; aruuz-nigar3; arooz.org6
Nearest-meter islah view (Aruuz); islah.py, meter_distance.py, explanation_builder.py (Aruuz-Nigar); red word highlighting (arooz.org); mistake rectification (Rekhta)3
Unverified
No published evaluation against expert corrections
Existing Urdu islah baselines for Zihaf to formalize and evaluate3

Two complementary strategies exist for metrical error repair. Symbolic edit-distance localization, pioneered in Chandojñānam (2023), compares a line's syllable-weight string against all known metrical templates via Levenshtein distance, highlights the offending locus, and emits explicit insertion (i), deletion (d), or replacement (r) constraints14. Neural rhythm-aware substitution, demonstrated by ByT5-B-AR (ArabicNLP 2025), complements symbolic localization by encoding target rhythmic beats (G2B) as control tokens so a byte-level transformer can propose lexically grammatical replacement words that fit the meter46.
Across every language reviewed, no evaluation of automated repair or explanation against expert human corrections (islah by an ustad) was verified. Chandojñānam evaluates 98.2% tolerance against OCR and digitization corruption rather than novice composition errors15, while Kurt and Kara (2012), Aruuz-Nigar, and arooz.org provide no quantitative localization or correction benchmarks3.
Unverified gaps: English and Russian meter checkers, interactive poetry-writing assistants, and the internal error-handling mechanism of Skrutable (2020, cited in52) could not be verified in the retrieved sources.
4. Algorithms: Bit-Parallelism, WFSTs, and Weakly Supervised Weight Learning

Work
Year
Authors
Venue
Link
Method
Data
Result
Relevance to Zihaf
OpenFst: An Open-Source, Weighted Finite-State Transducer Library
2009
Michael Riley, Cyril Allauzen, Martin Jansche
NAACL HLT 2009
aclanthology.org/N09-400553
WFST semiring composition, determinization, minimization, ShortestPath, weighted edit distance, multi-regex acceptor Σ*(P1 ∪ … ∪ PN)54
Speech & NLP search graphs54
Scales to millions of states/arcs54
Formal WFST gold-standard comparison for lattice matching and edit distance54
Pynini: A Python library for weighted finite-state grammar compilation
2016
Unverified in sources
ACL / SIGFSM (W16-2409)
aclanthology.org/W16-2409.pdf56
Python API (pywrapfst) compiling context-dependent rewrite rules (replace) and optimizing cyclic/weighted FSTs (optimize)56
Finnish harmony & T9 decoding examples56
N/A (toolkit paper)
Rapid Python prototyping oracle for Zihaf's phonological rewrite lattice56
A Lattice-Based HMM Approach to Aruz Scansion
2026
Mehmet Emre Tiryaki
arXiv preprint
arXiv:2611.12691v19
HMM over meter positions run across a syllable reading lattice9
Ottoman Divan poetry9
77.6% full-line accuracy10
Empirical proof that weighted decoding over a reading lattice beats flat rules9
Computing prosody to detect the Arud meter in Punjabi Ghazal
2020
M. R. Abbas, K. H. Asif
Sādhanā 45:0246
ias.ac.in/describe/article/sadh/045/024628
Nested iteration, regex, and FSA solving Cartesian product of line variants × 37 meters28
37 Arud meters28
Qualitative28
Documents the Cartesian-product bottleneck Zihaf's bit-parallel matcher avoids28
Aruuz-Nigar (tree/ engine)
2026
Tarique Sani (after Asghar)
GitHub (GPL-3.0)
tariquesani/aruuz-nigar3
Custom prefix/state trees (code_tree.py, pattern_tree.py, state_machine.py)3
Urdu meters3
Unverified
Legacy tree-matcher baseline for speed/accuracy comparison3
Generative Prosodic Metrics (Hanson & Kiparsky; Hayes & Kaun)
1996 / 2002 / review
Kristin Hanson, Paul Kiparsky; Bruce Hayes, Abigail Kaun
Language / OU TR2007-26
Kiparsky review57; TR2007-2658
Constraint-based prosodic units (moras, syllables, feet, prosodic words) governing metrical fit57
Comparative/English verse57
Theoretical linguistic frameworks57
Theoretical foundation for interpretable constraint/licence costs57

Computationally, existing aruz scanners either enumerate path combinations explicitly ("Cartesian product" matching in Abbas & Asif 202028) or walk custom pattern trees (Aruuz-Nigar3). Weighted finite-state toolkits like OpenFst and Pynini already unify multi-pattern acceptance, reading lattices, and weighted edit distance mathematically under semirings54—and WFSTs have been trained to weight phonological changes in historical text normalization59—but C++/Python FST runtimes are ill-suited to lightweight, zero-dependency browser execution. Zihaf's bit-parallel matcher fills that gap by packing ~300 meters into bit-vector state transitions directly in JavaScript/WebAssembly.
Unverified gaps: No prior literature was verified applying bit-parallel string matching (Shift-And/Shift-Or, Myers, Wu–Manber, Baeza-Yates–Navarro) to poetic metre, DAGs/lattices, or weighted automata. Similarly, no published applications of MaxEnt / Harmonic Grammar / Noisy HG, EM over lattices (Tiryaki's exact HMM training objective could not be verified35), or PROSODIC-style metrical tension/uncertainty metrics to aruz scansion were found in the retrieved sources.
5. Grapheme-to-Phoneme and Diacritics for Urdu

Work
Year
Authors
Venue
Link
Method
Data
Result
Relevance to Zihaf
Automatic Diacritization for Urdu
2010
Abbas Raza Ali, Sarmad Hussain
CLE CLT10
cle.org.pk PDF20
Lexicon lookup + statistical letter-level trigram model restoring 5 marks (zer, zabar, pesh, jazm, null)19
100,000-word POS-tagged corpus manually marked with diacritics20
95.37% overall accuracy19
Proves compact character n-gram statistics suffice for high-accuracy vowel restoration19
CRULP Letter-to-Sound & Syllabifier
2004
Center for Research in Urdu Language Processing (CRULP)
ACL Workshop (W04-1613)
aclanthology.org/W04-1613.pdf60
Rule-based G2P + Sound Change Manager + Syllabifier handling dual alif/vao/yay, do-zabar, nun ghunna60
Urdu inventory (44 consonants, 8+7 long vowels, 3 short)60
Accuracy unverified60
Authoritative rule set for deterministic syllabification once short vowels are known60
TCD HMM-TTS Diacritic Restorer & CRULP Lexicon
Unverified
Unverified (Trinity College Dublin)
TCD Technical Report
tara.tcd.ie PDF18
Lexicon lookup + bigram context diacritic restorer + rule-based G2P18
CRULP 80,000-word diacritized lexicon18
Accuracy & model size unverified18
Benchmark lexicon size for client-side short-vowel lookup18
PronouncUR: An Urdu Pronunciation Lexicon Generator
2018
Agha Ali Raza et al.
LREC 2018
aghaaliraza.com PDF61
LSTM sequence-to-sequence G2P mapping Urdu graphemes to CISAMPA phonemes61
Pronunciation lexicon61
Accuracy & model size unverified; freely available online61
Neural G2P baseline; likely exceeds Zihaf's <1 MB browser budget61
humair025/urdu-g2p-dictionary & urdu-g2p
Unverified
Humair025 (unverified)
HuggingFace / PyPI
HuggingFace17
JSON word-to-IPA lookup dictionary + urdu-g2p Python library17
478,000+ Urdu word-to-IPA entries (per dataset card)17
Accuracy, file size & licence unverified17
High-coverage lexical source to build Zihaf's syllable-weight table & train G2W17
Joint-Sequence G2P Models
Unverified
Unverified in source (cited in9)
Cited in Tiryaki (2026)
Cited in9
Joint-sequence (graphone) n-gram modeling for G2P9
Non-Urdu G2P benchmarks9
Foundational G2P framework (818 citations)9
Direct theoretical basis for Zihaf's joint-sequence grapheme-to-weight fallback9

Urdu orthography exhibits a clean division of labour: once optional aerab (short vowels and jazm) are restored, grapheme-to-phoneme conversion and syllabification follow largely regular context rules—chiefly disambiguating dual-role alif, vao, and yay, plus nun ghunna and do-chashmi he18. Ali and Hussain (2010) established that a lightweight letter-level trigram model achieves 95.37% diacritization accuracy across a 100,000-word corpus19. For Zihaf's browser constraint (<1 MB), training a pruned joint-sequence n-gram model directly from humair025/urdu-g2p-dictionary (478k words)17 or CRULP's 80k lexicon18 onto syllable-weight sequences rather than full 44+ consonant IPA is especially advantageous: metrically equivalent consonants collapse into shared classes, sharply shrinking the vocabulary and n-gram table footprint.
Unverified gaps: No published benchmarks reporting model sizes (<1 MB) or accuracies for Sequitur or Phonetisaurus specifically on Urdu G2P or Urdu syllable-weight prediction were found in the retrieved material.
6. LLMs and Metre (2023–2026)

Work
Year
Authors
Venue
Link
Method
Data
Result
Relevance to Zihaf
A Lattice-Based HMM Approach to Aruz Scansion (LLM eval)
2026
Mehmet Emre Tiryaki
arXiv preprint
arXiv:2611.12691v110
Benchmarks Claude Opus 5.5 few-shot against Lattice-HMM, neural tagger, and rule-based scanner10
Held-out Ottoman Divan lines10
Claude Opus 5.5 few-shot: 63.6% full-line accuracy (vs. 77.6% HMM)10
Strongest 2026 evidence that frontier LLMs underperform structured lattice scansion10
Constrained Decoding for Sanskrit Anuṣṭubh
2025
Unverified in sources
arXiv preprint (cs.CL)
arXiv:2506.00815v163
Inference-time top-k (k=25, adaptive) token filtering using deterministic syllable-weight checks + precompiled regexes (^.{4}lgg.$)63
4-bit Llama-3.1-8B, Llama-3.2-3B, Phi-4-14B63
Numeric adherence scores omitted in retrieved excerpt63
Ready-made algorithmic pattern for pairing Zihaf with LLM constrained decoding63
LLM Poetic Scansion & Generation Study
2025
Unverified in sources
arXiv preprint
arXiv:2510.0818864
Evaluates LLMs across Poetic Scansion (PS), Parallelism (PP), Generation (PG), and Style (ST)64
Details truncated in source excerpt64
Scores & languages unverified in excerpt64
Confirms ongoing 2025–2026 interest in scansion benchmarks64
Arabic AI Poem Detection Based on Reusability and Prosody
2026
Unverified in sources
ACM TALLIP
Cited in37
Uses prosodic inconsistencies and elevated reuse rates to distinguish AI-generated Arabic poems37
AI vs. human Arabic poems37
Confirms LLMs introduce detectable prosodic flaws37
Motivates using Zihaf as a prosodic verifier for AI-generated Urdu verse37
Ashaar / GPT-2 / GPT-J / BERTShared Arabic Generation
2023 (and cited prior)
Alyafeai et al. (and cited works)
arXiv (2307.06218)
arXiv:2307.0621837
Conditional generation and meter/rhyme learning for Arabic poetry37
Classical Arabic corpora37
Outperforms baselines on poeticness/coherence (human eval)37
Demonstrates value of explicit meter signals during generation37

Frontier LLMs remain unreliable at quantitative aruz scansion because subword tokenization obscures syllable boundaries and abjad scripts omit short vowels46. Tiryaki's 2026 evaluation provides the clearest empirical benchmark: Claude Opus 5.5 (few-shot) achieved only 63.6% full-line accuracy on Ottoman aruz, 14 percentage points behind a compact lattice-HMM (77.6%)10, while 2026 ACM TALLIP research shows that AI-generated Arabic poetry carries systematic prosodic inconsistencies37. Conversely, arXiv:2506.00815v1 (2025) proves that a symbolic weight calculator can mask invalid top-k logits (-inf) at inference time to enforce strict meter without fine-tuning63. Because Zihaf evaluates all ~300 meters in a single bit-parallel pass, it can drive both constrained decoding and tool-calling agent verification (paralleling Aruuz-Nigar's FastMCP server3).
Unverified gaps: No benchmark evaluating frontier LLMs on Urdu taqti' was found in the retrieved sources, nor could 2023–2026 LLM scansion accuracy figures be verified for Hindi, Persian, Telugu, Portuguese, Russian, or English.
7. Data and Lexical Resources

Resource
Year
Authors / Maintainer
Format / Access
Link
Size / Coverage
Licence / Redistribution
Relevance to Zihaf
Urdu Meter: A Practical Handbook & A Desertful of Roses
Unverified
Frances W. Pritchett, Khaliq Ahmad Khaliq
Web HTML (franpritchett.com); Scribd mirror
07_scanning.html62
Pedagogical specification of Urdu metrical syllables, do-chashmi he, nun ghunna; Ghalib corpus size/format unverified62
Copyright & redistribution terms unverified
Authoritative reference on Urdu scansion conventions; requires rights check before bundling62
Rekhta Ghazal Repository & Dictionary
Active 2026
Rekhta Foundation
Proprietary web portal (5-page free limit)
rekhta.org/taqti4
Per Rekhta: 70,000 ghazals + trilingual dictionary4
Proprietary; redistribution prohibited4
Manual reference only; unsuitable for open redistribution4
humair025/urdu-g2p-dictionary
Unverified
Humair025
HuggingFace JSON + PyPI urdu-g2p
HuggingFace17
Per dataset card: 478,000+ word-to-IPA entries17
Licence unverified in source excerpt17
Primary candidate for deriving syllable weights & training G2W (pending licence audit)17
CRULP Diacritized Lexicon & POS Corpus
2004–2010
CRULP / CLE (Ali & Hussain)
Lexicon & text corpus
CLE CLT10 PDF20; TCD PDF18
80,000-word diacritized lexicon18; 100,000-word diacritized corpus (5 marks)20
Redistribution licence unverified
Gold short-vowel resource for diacritic restoration & lexicon cross-checks18
urduhack/urdu-words
Unverified
Urduhack (used in Aruuz-Nigar)
Open-source word list
Cited in3
Size unverified
Open-source (bundled in GPL-3.0 Aruuz-Nigar; exact licence unverified)3
Useful for vocabulary coverage and qafiya indexing3
Ganjoor Persian Aruz Corpora
2025–2026
nafisehNik / arXiv:2506.21840
HuggingFace / arXiv datasets
HF ganjoor-ipa-scansion66; arXiv:2506.21840v167
124,404 poems (IPA + aruz)66; 60,327 poems / 693,158 verses across 123 Persian meters67
Publicly available (exact licence unverified in excerpts)66
Shared Perso-Arabic vocabulary and aruz meters for transfer checks67
VejinBooks Kurdish Poem Dataset
2020–2023
Aso Mahmudi, Hadi Veisi
GitHub / Zenodo (10.5281/zenodo.4079471)
PLoS ONE11
Poems (>3 couplets) from 12 Central Kurdish poets11
Open access (article CC BY 4.0; public Zenodo/GitHub)11
Release template for an open aruz benchmark11
Arabic MetRec & Recited Poetry Audio
2020 / 2025
Al-Shaibani et al. / Recited Poetry authors
Paper / repository datasets
Cited in43
55,400 verses (14 meters, MetRec); 3,668 audio files (9.277 hours, 897 MB)43
Research datasets (exact licences unverified)43
Reference scale for verse and audio prosody benchmarks43

While large aruz-annotated corpora exist in Persian (693,158 verses across 123 meters67) and Arabic (55,400 verses in MetRec and 9.277 hours of recited audio43), no open, downloadable, metre-labelled or syllable-level gold Urdu poetry corpus was verified in the retrieved literature. Furthermore, sizes, machine-readable formats, and copyright/redistribution terms could not be verified for Kanda, Shamsur Rahman Faruqi's Aahang aur Arooz, Platts' dictionary, the Urdu Lughat Board dictionary, Farhang-e-Asifiya, Nurul Lughat, or Urdu poetry recitation audio. Even for humair025/urdu-g2p-dictionary17 and CRULP's lexicons18, licences must be inspected directly at the source before bundling weights into Zihaf's open-source browser distribution.
8. Novelty Assessment and Publication Strategy

Proposed Contribution
Prior Art Verified
Novelty Verdict
Nearest Comparable Work
(a) Islah with explanation, for any aruz language
Engineering tools exist (Aruuz, Aruuz-Nigar islah.py / explanation_builder.py, arooz.org red highlights), plus Kurt & Kara (2012, Ottoman flaw tags + flawReduction) and Chandojñānam (2023, Sanskrit i/d/r suggestions)3
Novel as a formalized, expert-evaluated method (no aruz paper evaluates repair/explanations against expert corrections)
Kurt & Kara (2012, Ottoman)13; Terdalkar & Bhattacharya (2023, Sanskrit)14
(b) Bit-parallel all-metres matching over a reading lattice
FSA/regex Cartesian matching (Abbas & Asif 2020), custom prefix/state trees (Aruuz-Nigar), HMM over lattice (Tiryaki 2026)3
Unpublished / High novelty (no bit-parallel Shift-And/Myers lattice matcher verified)
Tiryaki (2026, lattice HMM)9; Abbas & Asif (2020, FSA)28
(c) Interpretable licence costs learned from metre-only labels
HMM decoded over reading lattice on undiacritized Ottoman lines (Tiryaki 2026; exact training objective unverified)9
Unpublished for Urdu / High interpretability novelty (no weakly supervised integer prosodic-licence weight learning verified)
Tiryaki (2026)9
(d) Open Urdu scansion benchmark with syllable-level gold
UPMVM (94% on unshared/unverified datasets); Rekhta (proprietary 70k ghazals)4
Unpublished / High community value (no open syllable-gold Urdu benchmark verified)
VejinBooks Kurdish Dataset (2023)11; Persian Ganjoor (2506.21840)67
(e) LLM evaluation on Urdu taqti'
Claude Opus 5.5 few-shot evaluated on Ottoman aruz (63.6%, Tiryaki 2026); arXiv:2510.0818810
Unpublished / Novel (no Urdu taqti' LLM benchmark verified)
Tiryaki (2026, Ottoman)10
(f) Differential testing against a legacy implementation
None verified in poetic scansion literature
Unpublished / Strong systems validation
Aruuz (2014–2015) & Aruuz-Nigar (2026) serve as natural oracles3

The strongest paper framing integrates Zihaf's engineering, learning, and benchmark contributions into a unified narrative rather than presenting another rule-based meter detector. Specifically, pitch the paper as: (1) Explainable Weakly Supervised Lattice Scansion and Islah for Urdu—combining browser-native bit-parallel all-metres matching over a reading lattice, integer licence costs learned from metre-only supervision, and layered error-distance islah with natural-language explanations; (2) Rigorous Multi-Angle Evaluation—differential testing against legacy Aruuz/Aruuz-Nigar, human evaluation of islah against expert Urdu poets/ustads, and the first Urdu taqti' evaluation of frontier LLMs; and (3) Open Resource Release—a freely licensed syllable-level gold Urdu scansion benchmark and <1 MB browser-runnable G2W model.
For venues, ACL or EMNLP (main conference or Findings, following ACL ArabicNLP46 and NAACL53) suit the joint modeling, weak supervision, and LLM evaluation angle, while LREC-COLING is optimal if the syllable-level gold benchmark and differential-testing suite lead the contribution. Specialized venues—LaTeCH-CLfL (Cultural Heritage and Literature), WILDRE (Indian Language Data and Resources), ACM TALLIP (which published 2026 Arabic prosody work37), and Digital Scholarship in the Humanities (DSH)—are strong secondary targets. Note: Exact 2027 submission deadlines could not be verified in the retrieved material and must be checked directly on ACL/ELRA/publisher sites once 2027 calls open.
9. Beyond Scansion: Adjacent Capabilities

Work
Year
Authors
Venue
Link
Method
Data
Result
Relevance to Zihaf
Aruuz-Nigar (radeefkafiya.py, meter_dominant.py)
2026
Tarique Sani
GitHub (GPL-3.0)
aruuz-nigar3
Radif/qafiya verification, qafiya dictionary UI, dominant-meter scoring across lines, FastMCP server3
urduhack/urdu-words3
Unverified accuracy
Immediate blueprint for post-scansion ghazal checks and agent tooling3
arooz.org (Ghazal mode)
Unverified
Unverified
Web app (arooz.org/check)
arooz.org/check6
Enforces single bahr across all couplets with qafia and optional radif verification6
Internal library6
Unverified
Mirrors Pritchett's multi-line principle (8 lines resolve ambiguity)6
Arud Authorship Attribution & AI Detection
2026 (and cited prior)
Unverified (ACM TALLIP); cited in37
ACM TALLIP / cited conf.
Cited in37
Arud metrical profiles as stylometric features; prosodic inconsistency + reuse for AI detection37
Arabic poems; 60,327 Ganjoor Persian poems37
Arud features reported to outperform word frequencies in attribution42
Zihaf's learned licence-cost signatures enable poet stylometry & AI verification37
CRULP & TCD Urdu TTS G2P; Recited Arabic Meter ID
2004 / 2025
CRULP; TCD; Recited Arabic authors
ACL W04 / TCD / Springer
W04-161360; TCD18; ResearchGate43
Diacritic restoration + G2P + syllabification for TTS; ASR/acoustic transfer for recited meter ID18
3,668 Arabic audio files (9.277 hours)43
Audio classification viable via ASR transfer43
Zihaf's top lattice path resolves unwritten short vowels (izafat, do-chashmi he) for TTS18
Teaching & OCR Error Recovery (Kurt & Kara; Chandojñānam; Rekhta)
2012–2026
Kurt & Kara; Terdalkar & Bhattacharya; Rekhta
Turk. J. Elec. Eng. / WSC 2023 / Web
TUBITAK13; WSC 202314; rekhtalearning68
Visual scansion explanations, >300-poem student quiz DB, OCR corpus validation, interactive arooz courses13
1,038 Sanskrit OCR verses; >300 Ottoman poems13
98.2% OCR meter recovery in Sanskrit15
Browser-native Zihaf serves simultaneously as teaching app and OCR-repair filter13

Because Zihaf operates deterministically in the browser and preserves weighted reading paths across ~300 meters, its core lattice directly unlocks five adjacent applications. Ghazal-level consistency checking (meter_dominant3) and rhyme (qafiya/radif) verification3 eliminate single-line metrical ambiguity—operationalizing Pritchett's observation that two lines are often inconclusive whereas eight lines resolve the meter reliably65, as confirmed quantitatively in Kurdish poem-level scoring11. Stylometry and AI-poem detection follow naturally from Zihaf's inferred licence choices (e.g., frequency of vowel shortening or izafat readings), building on prior findings that arud features distinguish authors42 and expose AI-generated verse via prosodic errors37. Finally, Zihaf's disambiguated reading path provides exact short vowels and izafat boundaries needed for metre-aware Urdu TTS and recitation18, digital corpus OCR repair (mirroring Chandojñānam's 98.2% OCR recovery15), and zero-install interactive pedagogy13. No dedicated Urdu metre-aware search engine was verified in the retrieved sources, making indexed meter-and-weight search an open application layer on top of Zihaf.
Works cited
شاعری اور ویب سائٹ کے استعمال پر مضامین - عروض, https://aruuz.com/resources
عروض: تقطیع، شاعری اور بلاگ, https://www.aruuz.com/
Aruuz-Nigar: A Python tool and library for scanning Urdu poetry into, https://github.com/tariquesani/aruuz-nigar
Write Urdu Poetry In Bahr With Rekhta Taqti, https://www.rekhta.org/taqti
Explorer Rekhta Poets, https://www.rekhta.org/explorer/rekhta-for-poets
Taqti Checker — Scan Urdu Poetry Meter - Arooz, https://arooz.org/check
UPMVM: A Metrics Verification Model for Urdu Poetry, https://www.ijimai.org/index.php/ijimai/article/view/855
Rekhta explorer, https://www.rekhta.org/explorer/all
A Lattice-Based HMM Approach to Aruz Scansion of Ottoman Poetry, https://www.semanticscholar.org/paper/A-Lattice-Based-HMM-Approach-to-Aruz-Scansion-of-Tiryaki/58b0478d83a40747900029bc81df44d277214d5b
An algorithm for the detection and analysis of arud meter in Diwan, https://www.researchgate.net/publication/283610072_An_algorithm_for_the_detection_and_analysis_of_arud_meter_in_Diwan_poetry
Automatic meter classification of Kurdish poems | PLOS One, https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0280263
Automatic meter classification of Kurdish poems - PMC, https://pmc.ncbi.nlm.nih.gov/articles/PMC9891497/
An algorithm for the detection and analysis of arud meter in Diwan, https://journals.tubitak.gov.tr/cgi/viewcontent.cgi?article=3275&context=elektrik
Chandojnanam: A Sanskrit Meter Identification - ACL Anthology, https://aclanthology.org/2023.wsc-csdh.8.pdf
Chandojñānam - A Sanskrit Meter Identification and Utilization System, https://hrishikeshrt.github.io/publication/wsc2023_2/slides.pdf
نتیجہ - عروض, https://www.aruuz.com/taqti/output/8
humair025/urdu-g2p-dictionary · Datasets at Hugging Face, https://huggingface.co/datasets/humair025/urdu-g2p-dictionary
hmm-based speech synthesiser for the urdu language - TARA, https://www.tara.tcd.ie/bitstreams/31895557-fac0-4440-8d76-6bb14bed4e0d/download
[PDF] Automatic Diacritization for Urdu - Semantic Scholar, https://www.semanticscholar.org/paper/Automatic-Diacritization-for-Urdu-Ali-Hussain/67064ba9864a93292af11632d27dcae7ce7965e2
Automatic Diacritization for Urdu - Center for Language Engineering, https://cle.org.pk/clt10/papers/Automatic%20Diacritization%20for%20Urdu.pdf
اردو اشعار کی تقطیع کریں - عروض, https://www.aruuz.com/taqti
بحور کی فہرست - عروض, https://aruuz.com/resources/meterslist
Check Behr in Your Ghazal or Sher With Rekhta Taqti, https://www.rekhta.org/taqti/tool
ریختہ تقطیع پروجیکٹ(بیٹا) - Rekhta, https://www.rekhta.org/taqti/tool?lang=ur
Top 28 International Journal of Interactive Multimedia and Artificial, https://scispace.com/journals/international-journal-of-interactive-multimedia-and-3sp1qhc9/2025
UPMVM: A Metrics Verification Model for Urdu Poetry - Re-Unir, https://reunir.unir.net/items/f996e3f1-508b-4d21-b2d0-221d5458164a
DESIGN AND AUTOMATIC EXTRACTION OF ARUD RULES FOR, https://romanpub.com/resources/13.%20ASIA%20ZAMAN.pdf
Sadhana | Indian Academy of Sciences, https://www.ias.ac.in/describe/article/sadh/045/0246
Raksha Bandhan Shayari in Hindi for Bhai: 8 Original Shers, https://subhsandesh.in/blog/raksha-bandhan-shayari-in-hindi-for-bhai
Stanza Type Identification using Systematization of Versification, https://thesai.org/Publications/ViewPaper?Volume=12&Issue=1&Code=IJACSA&SerialNo=17
Reconstruction of Urdu Prosody | PDF | Metre (Poetry) - Scribd, https://www.scribd.com/doc/294201382/Muhammad-Zubyre-Khalid-Urdu-Arooz-Irtiqaaee-Mutaaleah-Abstract-of-Thesis
Unraveling The Metrical Fabri1 | PDF | Metre (Poetry) - Scribd, https://www.scribd.com/document/990799381/Unraveling-the-Metrical-Fabri1
Urdu Prosody - Center for Language Engineering, https://www.cle.org.pk/clt20/workshop/Urdu%20Prosody.pdf
Computing prosody to detect the Arud meter in Punjabi Ghazal, https://www.semanticscholar.org/paper/Computing-prosody-to-detect-the-Arud-meter-in-Abbas-Asif/9f8bd3519f31fb09a5281e096c2e6ce9dec976e1
A Lattice-Based HMM Approach to Aruz Scansion of Ottoman Poetry, https://arxiv.org/html/2611.12691v1
The HMM of Figure 3 run over the lattice of Figure 2. Each circle is a, https://www.researchgate.net/figure/The-HMM-of-Figure-3-run-over-the-lattice-of-Figure-2-Each-circle-is-a-position-of-the_fig1_417656384
Ashaar: Automatic Analysis and Generation of Arabic Poetry Using, https://www.semanticscholar.org/paper/Ashaar%3A-Automatic-Analysis-and-Generation-of-Arabic-Alyafeai-Al-shaibani/3a2ef30877768629d3fea523e0b1223746266f46
(PDF) Automatic meter classification of Kurdish poems - ResearchGate, https://www.researchgate.net/publication/367963211_Automatic_meter_classification_of_Kurdish_poems
UPMVM: A Metrics Verification Model for Urdu Poetry - UNIR, https://revistas.unir.net/index.php/ijimai/article/view/855
A Rule-Based Algorithm for the Detection of Arud Meter in Classical, https://www.iajit.org/paper/3754
UPMVM: A Metrics Verification Model for Urdu Poetry - ResearchGate, https://www.researchgate.net/publication/395996401_UPMVM_A_Metrics_Verification_Model_for_Urdu_Poetry
(PDF) Pattern Matching in Meter Detection of Arabic Classical Poetry, https://www.researchgate.net/publication/349165230_Pattern_Matching_in_Meter_Detection_of_Arabic_Classical_Poetry
Poem Meter Classification of Recited Arabic Poetry: Integrating High, https://www.researchgate.net/publication/390846542_Poem_Meter_Classification_of_Recited_Arabic_Poetry_Integrating_High-Resource_Systems_for_a_Low-Resource_Task
Meter Classification of Arabic Poems Using Deep Bidirectional, https://www.researchgate.net/publication/341645340_Meter_Classification_of_Arabic_Poems_Using_Deep_Bidirectional_Recurrent_Neural_Networks
GitHub - ARBML/Ashaar: Arabic poetry analysis and generation., https://github.com/ARBML/Ashaar
A Rhythm-Aware Phrase Insertion for Classical Arabic Poetry, https://aclanthology.org/2025.arabicnlp-main.15.pdf
[2102.12109] Automatic Meter Classification of Kurdish Poems - arXiv, https://arxiv.org/abs/2102.12109
A New Approach to the Persian Prosodies based on Music ... - SID, https://sid.ir/fileserver/jf/504-262901-fa-1066798.pdf
View of Exploring Computational Models for Syntactic Analysis in, https://journal.50sea.com/index.php/IJIST/article/view/1702/3188
Chandojnanam: A Sanskrit Meter Identification and Utilization System, https://arxiv.org/abs/2209.14924
Chandojnanam: A Sanskrit Meter Identification and Utilization System, https://arxiv.org/pdf/2209.14924
Chandojnanam: A Sanskrit Meter Identification and Utilization System, https://www.researchgate.net/publication/364025948_Chandojnanam_A_Sanskrit_Meter_Identification_and_Utilization_System
OpenFst: An Open-Source, Weighted Finite-State Transducer, https://aclanthology.org/N09-4005/
(PDF) OpenFst: An Open-Source, Weighted Finite-State Transducer, https://www.researchgate.net/publication/220817608_OpenFst_An_Open-Source_Weighted_Finite-State_Transducer_Library_and_its_Applications_to_Speech_and_Language
openfst-an-open-source-weighted-finite-state-transducer ... - SciSpace, https://scispace.com/pdf/openfst-an-open-source-weighted-finite-state-transducer-qailk2s5pk.pdf
Pynini: A Python library for weighted finite-state grammar compilation, https://aclanthology.org/W16-2409.pdf
Nigel Fabb and Morris Halle (2008), Meter in Poetry, https://web.stanford.edu/~kiparsky/Papers/fabb_halle_review.pdf
Improving Scansion with Syntax - Open Research Online, https://oro.open.ac.uk/90197/7/TR2007-26_Redacted.pdf
Weighted finite-state transducers for normalization of historical texts, https://www.researchgate.net/publication/332114789_Weighted_finite-state_transducers_for_normalization_of_historical_texts
Letter-to-Sound Conversion for Urdu Text-to-Speech System, https://aclanthology.org/anthology-files/pdf/W/W04/W04-1613.pdf
PronouncUR: An Urdu Pronunciation Lexicon Generator, https://aghaaliraza.com/publications/2018--LREC--PronouncUR_An_Urdu_Pronunciation_Lexicon_Generator.pdf
Urdu Poetry Meter Handbook | PDF - Scribd, https://www.scribd.com/doc/117488571/Urdu-Merter
From Plain Text to Poetic Form: Generating Metrically-Constrained, https://arxiv.org/html/2506.00815v1
METRICALARGS: A Taxonomy for Studying Metrical Poetry with LLMs, https://arxiv.org/pdf/2510.08188
07_scanning, https://franpritchett.com/00ghalib/meterbk/07_scanning.html
README.md · nafisehNik/ganjoor-ipa-scansion at main, https://huggingface.co/datasets/nafisehNik/ganjoor-ipa-scansion/blob/main/README.md
PARSI: Persian Authorship Recognition via Stylometric Integration, https://arxiv.org/html/2506.21840v1
Mastering the Art of Ghazal Writing - Rekhta-Learning, https://rekhtalearning.com/program/mastering-the-art-of-ghazal-writing
