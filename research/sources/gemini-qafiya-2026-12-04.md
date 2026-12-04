Technical Design and Literature Review for Zihaf
Zihaf requires a deterministic, browser-resident architecture that pairs classical Perso-Arabic prosodic verification with exact finite-state and dynamic-programming algorithms, avoiding large language models at runtime and during label generation. Across Part A (radif and qafiya) and Part B (weighted finite-state scansion, error disambiguation, cost learning, and open lexicons), the decisive architectural finding is that Zihaf's rhyme checker and scansion corrector should share a single canonicalized phonological representation derived from a compact lexicon and intersected with the line's syllable-weight lattice. Neither classical Urdu qafiya verification nor typo-versus-metre diagnosis can operate reliably on raw unvocalized Urdu strings because unwritten short vowels, silent letters, nasalization (nun-e-ghunna), and aspirated digraphs (ھ) create pervasive orthographic ambiguity1.
Evidence across prior computational work and open lexical data is uneven, and key verification gaps must be factored into Zihaf's engineering plan. In aruz prosody, open-source Urdu (Aruuz-Nigar3), Persian (Ganjoor4), Kurdish (Mahmudi and Veisi5), English (ZeuScansion6), and Sanskrit (Chandojñānam8) systems confirm that rule-based and finite-state methods scale effectively, yet primary evaluation benchmarks for Urdu qafiya verification, peer-reviewed Perso-Arabic OCR/typo noisy-channel models under 1 MB, and unsupervised expectation-maximization (EM) experiments over Urdu scansion lattices were absent from the available sources. Similarly, while Wiktionary Urdu (via Kaikki.org)9 and urduhack/urdu-words3 offer redistributable lexical foundations, major authoritative dictionaries such as Urdu Lughat Board11, Feroz-ul-Lughat12, and CLE Urdu WordNet13 carry copyright or fee-based licensing restrictions that bar open browser bundling. Throughout this report, unverified bibliographic fields, licences, and empirical benchmarks are explicitly marked, and engineering prescriptions for Zihaf are clearly separated from published findings.
Part A: Radif and Qafiya in Urdu Ghazal
1. Classical Rules of Qafiya and Radif
Classical Urdu ilm-e-qafiya (science of rhyme) inherits the Arabic system codified after al-Khalil ibn Ahmad al-Farahidi14 through foundational Persian prosodic treatises, chief among them Shams-e-Qais Razi's Kitab al-Mu'jam fi Ma'ayir Ash'ar al-'Ajam (کتاب المعجم فی معاییر اشعار العجم, The Compendium on the Standards of Persian Poetry, Tehran University Press ed., 1959)15 and Khwaja Nasiruddin Tusi's Mi'yar ul-Ash'ar (معیار الاشعار, The Standard of Poems, 1253 CE)17. In Urdu, this framework was consolidated in Najmul Ghani Rampuri's monumental Bahr-ul-Fasahat (بحر الفصاحت, Ocean of Eloquence, Nawal Kishor Lucknow, 1926/1927, COI 20.500.12592/bxjrv6; Raja Ram Kumar Book Depot, 1957; NCPUL ed. Kamal Ahmad Siddiqi, 2006, ISBN 81-7587-139-3)18 and critically re-examined in Shamsur Rahman Faruqi's Arooz, Aahang aur Bayan (عروض، آہنگ اور بیان, Prosody, Rhythm, and Expression, Lucknow, 1977; NCPUL, 2004, ISBN 81-7587-062-1—referenced in the query as Aahang aur Arooz)22 and Sher Shor Angez (شعر شور انگیز, Tumult-Rousing Poetry, 4 vols.)25, alongside English-language pedagogical references by Frances W. Pritchett and Kh. A. Khaliq (A Practical Handbook of Urdu Meter, 1987/2003, https://franpritchett.com/00ghalib/meterbk/00_intro.html)26 and Pritchett and A. Sean Pue (Digital Urdu Ghazal Reader, http://www.columbia.edu/itc/mealac/urdutech/ghazalreader/introduction.html)27. While Kaleem Aajiz (1920 or 1926–2015) is celebrated as a master practitioner of the classical Urdu ghazal28, no dedicated theoretical treatise on qafiya authored by him was verified in the available sources; likewise, granular chapter-and-page excerpts inside Bahr-ul-Fasahat, al-Mu'jam, and Mi'yar ul-Ash'ar could not be directly verified from the available bibliographic records and the exposition below follows standard ilm-e-qafiya doctrine [Primary page-level excerpts unverified].
Traditional theory defines qafiya using up to nine structural letters (huruf-e-qafiya) organized around the harf-e-ravi (حرفِ رَوِی), the core rhyming consonant (or final long vowel when treated as ravi in simplified Persian/Urdu analyses, though classical Arabic doctrine requires a consonant). Four optional letters precede the ravi and four follow it, summarized with canonical Urdu illustrations in the table below.
Position
Term
Classical Definition
Urdu Example
Core anchor
Harf-e-ravi (حرفِ رَوِی)
Essential rhyming consonant shared across all rhyme words
ر in bahaar (بہار) / qaraar (قرار); ل in dil (دل) / mil (مل)
Pre-ravi
Ridf-e-asli (ردفِ اصلی)
Quiescent long vowel (ا, و, ی/ے) immediately before ravi
ا in naaz (ناز) / saaz (ساز); و in noor (نور) / huzoor (حضور)
Pre-ravi
Ridf-e-za'id (ردفِ زائد)
Quiescent consonant standing between ridf-e-asli and ravi
س in dost (دوست) / post (پوست); ش in kaasht (کاشت) / daasht (داشت)
Pre-ravi
Qaid (قَید)
Quiescent consonant (including diphthongal و/ی) immediately before ravi after a short vowel
س in dast (دست) / mast (مست); ی in sair (سیر) / ghair (غیر)
Pre-ravi
Ta'sis (تاسیس)
Quiescent alif (ا) separated from ravi by one vowelled consonant
ا in kaamil (کامل) / jaahil (جاہل) / saahil (ساحل)
Pre-ravi
Dakhil (دخیل)
Single vowelled consonant between ta'sis and ravi (consonant identity may vary)
م in kaamil, ہ in jaahil, ح in saahil
Post-ravi
Wasl (وَصل)
First letter immediately following a vowelled ravi
ا in jaanaa (جانا) / maanaa (مانا); ا in dostaan (دوستان)
Post-ravi
Khuruj (خُروج)
Letter immediately following wasl
ن in dostaan (دوستان) / bostaan (بوستان); ی in dostiyon (دوستیوں)
Post-ravi
Mazid (مَزید)
Letter immediately following khuruj
ی in dostaanii (دوستانی); و in dostiyon (دوستیوں)
Post-ravi
Na'ira (نائِرہ)
Any trailing letter(s) following mazid (rare in Urdu, chiefly Arabic/Persian enclitics)
ں in dostiyon (if ت is ravi, ی wasl, و khuruj, ں mazid; additional clitics yield na'ira, e.g., Persian dostaanish دوستانش if ravi is س and ت, ا, ن, ش fill the tail)

Six short vowels (harakat-e-qafiya) regulate compatibility alongside these letters: rass (رَسّ), the fatha (/a/) always preceding ta'sis (k-a-a-mil); ishba' (اِشباع), the vowel on dakhil (/i/ in kaam-i-l vs jaah-i-l); hazw (حَذو), the short vowel preceding ridf or qaid (/a/ in d-a-st vs /u/ in p-u-st); tawjih (تَوجیہ), the short vowel immediately before a quiescent ravi in bare rhymes (/i/ in d-i-l vs /u/ in g-u-l); majra (مَجریٰ), the vowel on the ravi itself before wasl (/a/ in jaa-n-aa); and nafaz (نَفاذ), the vowel on wasl, khuruj, or mazid when vowelled.
Classical prosodists classify qafiya by whether the ravi is quiescent (muqayyad, مقیّد, e.g., dil/mil, taab/khwaab) or vowelled before wasl (mutlaq, مُطلَق, e.g., jaanaa/maanaa, baaqii/saaqii), and by pre-ravi complexity: mujarrad (bare: dil/mil), muraddaf (with ridf: yaar/bahaar), ba-qaid (with qaid: dast/mast), and mu'assas (with ta'sis: kaamil/jaahil). Recognised rhyme defects (uyub-e-qafiya) penalize specific structural mismatches. Iqwa (اِقواء) is a mismatch in majra across a mutlaq poem (for instance, rhyming jaanaa /n-aa/ with jaanii /n-ii/). Ikfa (اِکفاء) substitutes an articulated consonant close to, but distinct from, the ravi (such as mixing retroflex ٹ with dental ت in baat/kaat, or ن with م). Sinad (سِناد) groups pre-ravi mismatches: sinad-e-ridf (yaar vs dar, or noor /u:/ vs shor /o:/), sinad-e-qaid (dast vs dil), sinad-e-hazw (dast /a/ vs pust /u/), sinad-e-tawjih (dil /i/ vs gul /u/), sinad-e-ishba' (kaamil /i/ vs maayal /a/), and sinad-e-ta'sis (mixing mu'assas with non-mu'assas). Ita (اِیطاء) repeats the qafiya word itself (permissible only under tajnis, i.e., distinct homonymous meaning) or a transparent rhyming morpheme: ita-e-jali (ایطائے جلی) is conspicuous suffix repetition such as dil-daar with wafa-daar, whereas ita-e-khafi (ایطائے خفی) is concealed historical repetition where the shared element is partially lexicalized (such as shaadmaan with nigahbaan or darmiyaan with aasimaan). Tazmin (تَضمین) in qafiya theory refers to syntactic incompleteness across the couplet boundary so that the rhyme word depends grammatically on the next couplet (distinct from rhetorical tazmin, quoting another poet), while ghuluww and ta'addi violate majra or nafaz harmony in extended post-ravi sequences.
In the ghazal, all couplets (ash'ar, sg. shi'r) share one bahr (meter) and zamin (rhyme structure)27. The opening couplet, the matla (مطلع), carries the rhyme at the end of both hemistichs (misra-e-ula and misra-e-sani), whereas subsequent couplets rhyme only at the end of misra-e-sani27. A second couplet (usually immediately following the matla) that also rhymes in both hemistichs is a husn-e-matla (or matla-e-sani). When an invariant word or phrase follows the qafiya at every rhyming position, that refrain is the radif (ردیف), making the ghazal muraddaf; a ghazal without a refrain is ghair-muraddaf27. Structurally, radif stands completely outside the qafiya: all ravi, ridf, qaid, and wasl constraints apply exclusively to the word immediately preceding the radif.
Urdu ghazal practice diverges systematically from classical Arabic—and in places Persian—qafiya rules in five respects. First, Urdu merges historically distinct Arabic emphatic, interdental, and pharyngeal consonants phonetically, so khaas (خاص, ص) rhymes validly with udaas (اداس, س), raaz (راز, ز) with alfaaz (الفاظ, ظ), and nishaat (نشاط, ط) with baat (بات, ت), whereas classical Arabic theory classifies these as ikfa. Second, Persian and Urdu distinguish ma'ruf and majhul long vowels (نور noor /u:/ vs شور shor /o:/; تیر teer /i:/ vs شیر sher /e:/) plus Urdu diphthongs (سیر sair /æ:/, دور daur /au/), strictly barring ma'ruf/majhul mixing in ridf. Third, Urdu poets routinely relax sinad-e-ta'sis, rhyming kaamil and saahil freely with dil and manzil, though sinad-e-ishba' (kaamil vs maayal) remains censured. Fourth, Urdu incorporates Indic retroflexes (ٹ، ڈ، ڑ) and aspirated consonants (ھ digraphs such as تھ, کھ, بھ), treating each aspirate as an atomic ravi so haath cannot rhyme with baat. Fifth, nasalization (nun-e-ghunna, ں) has no consonantal coda weight in Urdu scansion, generally separating nasalized -iin (nahin) from consonantal -iin (zamin), though usage around -aan (jahaan vs makaan) has been debated by critics.
2. Computational Requirements and Phonetic Representation
Almost no Urdu qafiya rule can be adjudicated reliably from unvocalized spelling alone. As computational studies on Persian poetry note, unwritten short vowels cause words with identical ending spellings to diverge phonologically2, and Urdu adds Indic aspirates, retroflexes, and nun-e-ghunna on top of Perso-Arabic script ambiguity1.
Rules that depend only on normalized spelling are limited to exact radif token matching (after script canonicalization) and detecting gross consonant-skeleton mismatches when neither word is silent-letter-final. By contrast, pronunciation is indispensable for five core phenomena. Unwritten short vowels (zabar, zer, pesh) govern tawjih (دل dil vs گل gul vs کل kal), hazw (دست dast vs پست pust), and ishba' (کامل kaamil vs مائل maayal). Medial و encodes /v/ (nawaaz), /u:/ (noor), /o:/ (shor), /au/ (daur), or silent waw-e-ma'dula (khwaab خواب, whose true ridf is ا, allowing it to rhyme with aab and kitaab). Medial and final ی/ے encode /j/ (yaar), /i:/ (teer), /e:/ (sher, tere), /æ:/ (sair, hai), and alif-e-maqsura /a:/ ('isaa عیسیٰ). Word-final ہ distinguishes consonantal ha-e-malfuzi (/h/ as ravi in raah راہ) from vocalic ha-e-mukhtafi (/a/ or /aː/ functioning as wasl after the preceding consonant in parwaana پروانہ / zamaana زمانہ). Finally, do-chashmi he (ھ) must bind to its preceding consonant as aspiration (C + ھ → Cʰ) rather than acting as a standalone ravi or wasl, and nun-e-ghunna (ں) must be parsed as vowel nasalization [+nasal] rather than consonantal /n/.
To decide qafiya deterministically, Zihaf does not require full broad phonetic transcription of the whole word; it needs only a canonicalized backward rime representation of the word's final syllables, extracted after lexicon lookup and disambiguated by the line's metrical lattice:
Collapse homophonous Urdu/Arabic consonant letters to Urdu phonemes: {س, ص, ث} → /s/, {ز, ذ, ض, ظ} → /z/, {ت, ط} → /t/, {ح, ہ (malfuzi)} → /h/, {ا, ع} → vowel/∅, while preserving /q/ (ق) vs /k/ (ک) and /x/ (خ) vs /kʰ/ (کھ).
Fuse aspirated sequences (C + ھ) into single atomic phonemes (/pʰ, tʰ, ʈʰ, tʃʰ, kʰ, bʰ, dʰ, ɖʰ, dʒʰ, gʰ, ɽʰ/).
Resolve every vowel nucleus in the rime into the explicit Urdu inventory {a, i, u, aː, iː, eː, æː, uː, oː, au} with a binary nasalization bit [±nasal] for ں and silent medial nasalization.
Store the ending as (V_pre_ravi, C_ravi, V_post_ravi, Tail_phonemes, Suffix_boundary_tag) so the engine can check ridf/qaid/hazw/tawjih before ravi, majra/wasl/khuruj/mazid after ravi, and productive suffix boundaries (-aa, -ii, -on, -daar, -zaar) for ita-e-jali.
Even with complete pronunciation, several questions require human judgement or remain disputed among prosodists: ita-e-khafi (where whether a morpheme is felt as an active suffix or a fused stem is stylistic), sinad-e-ta'sis (widely permitted in Urdu practice, censured in strict classical treatises), nasalized vs. non-nasalized -aan (jahaan with makaan), ha-e-mukhtafi -ah rhymed against alif -aa, and intentional tajnis (where repeating an identical word with two distinct senses mimics ita structurally). Zihaf should therefore classify undisputed violations (ikfa, iqwa, sinad-e-ridf, sinad-e-tawjih) as hard errors and surface disputed patterns as graded warnings.
3. Prior Computational Work on Rhyme in Aruz Traditions
Computational systems across Urdu, Persian, Arabic, Ottoman Turkish, and Kurdish vary substantially in openness, rule coverage, and evaluation transparency.

Work
Year
Authors
Venue
Link
Method
Data
Result
Licence
Relevance
Aruuz-Nigar
2026 ([Start year unverified])
Tarique Sani (ported from Sayed Zeeshan Asghar's Aruuz)
GitHub / Web UI
https://github.com/tariquesani/aruuz-nigar3
Rule-based state machine (state_machine.py) + dedicated rhyme modules (api/radeefkafiya.py, rhyme/radeef.py, kafiya.py, kafiya_dict.py) ([Internal rhyme rules unverified])3
urduhack/urdu-words word list for kafiya index3
Works well on regular bahr; caveats on bahr-e-hindi, zamzama; poor Rubai support ([Rhyme accuracy unverified])3
GPL-3.0 (original Aruuz: GPL-2.0)3
Closest open-source Urdu baseline for taqti' + radif/qafiya
Arooz (arooz.org & iOS/macOS app)
2026
Arslan Ahmed
Web / Apple App Store
https://arooz.org/check31
Offline deterministic engine with Ghazal mode (bahr, qafia, radif), Qafiya Finder, Roman-to-Urdu normalizer (vendor-reported)31
44,000-word dictionary; >25,000 poems, >1,300 poets, 1,277 ghazals32
Production offline checker; no independent accuracy benchmark published ([Unverified])32
Proprietary (© 2026 Arslan Ahmed)32
Demonstrates offline 44k-word Urdu qafiya + meter viability
Rekhta / Hindi-Urdu Qafiya Retrieval
2015 ([Rekhta internal unverified])
[Authors & Rekhta internal details unverified]
arXiv (arXiv:1508.04025) / Web
https://pdfs.semanticscholar.org/4dc3/901a0c9908be7dcdbc5cf837135388b6a3c8.pdf34
Qafiya suggestion/retrieval in Hindi/Urdu poetry ([Method unverified])34; Rekhta internal rhyme checker undocumented
[Unverified]
[Unverified]
[Unverified]
Confirms lack of documented peer-reviewed Urdu qafiya evaluators
Ganjoor (GanjoorPdfToGdb & ganjoor-mcp-server)
Active 2026 ([Start year unverified])
Hamidreza Mohammadi & Ganjoor contributors
GitHub
https://github.com/ganjoor/GanjoorPdfToGdb4
Deterministic BookAssembler / PoemBuilder: script normalization (ی/ک, ۀ → هٔ), second-hemistich rhyme matching, rhyme-outlier flags, ganjoor_analyze_poem_rhyme4
Classical Persian corpus (Ganjoor)35
Production corpus verification & outlier flagging ([Formal F1 unverified])4
GPL-3.0-or-later (GanjoorService37; repo licence unverified)
Directly transferable deterministic outlier flagging & script normalization
Chaame: A Dataset for Rhyme and Radif Recognition in Persian Poetry
2026
Alireza Rezaei, Azam Bastanfard
12th Int. Conf. on Web Research (ICWR), pp. 76–81
DOI:10.1109/ICWR69602.2026.1151332438
Extensive normalization & preprocessing pipeline creating structural qāfīye and radif labels38
Classical Persian poetry ([Exact size unverified])38
First large-scale Persian rhyme & radif labeled dataset ([IAA/metrics unverified])38
[Unverified]
Reference annotation schema for radif/qafiya separation
Hybrid Quantum–Classical Modeling for Persian Poetic Rhyme Detection
2026
Alireza Rezaei, Azam Bastanfard, Sasan Harifi
Int. J. Web Research 9(2):39–53
DOI:10.22133/ijwr.2026.581989.13352
CNN + BiGRU + 8-qubit Variational Quantum Classifier on positive/negative hemistich pairs2
Classical Persian hemistich pairs ([Count unverified])2
Comparable to classical DL with fewer parameters (±0.3% variance; [exact % unverified])2
[Unverified]
Non-deterministic ML; excluded from Zihaf
Automation of Spoken Poetry Rhyming Game in Persian
2023
M. Bijankhan, H. Veisi
IJISM 21(1):307–319
DOI:10.22034/ijism.2022.1977618.041
Spoken Persian ASR + mosha'ere verse recognition41
Spoken Persian poetry recitations41
98.5% overall beyt recognition rate (Chekame)41
[Unverified]
Highlights acoustic-orthographic mismatch
Ashaar
2023
Zaid Alyafeai, Maged S. Al-Shaibani, Moataz A. Ahmed
arXiv (cs.CL) & GitHub
arXiv:2307.06218 / DOI:10.48550/arXiv.2307.06218 / https://github.com/ARBML/Ashaar14
Deep-learning meter classification, diacritization, Arudi-style prediction, conditional generation on meter + qafiyah + theme14
4 public datasets (Ashaar_dataset, _diacritized, _arudi, _tafeelah) extending APCD (>1.8M verses)14
Large-scale Arabic benchmark ([Qafiyah-only accuracy & repo licence unverified])14
Open-source GitHub ([Exact licence unverified])14
Useful dataset design; neural runtime excluded
PHP Arabic Rhyme Analyzer
Active 2026
[Author/repo URL unverified]
GitHub (rhyme-analysis)
https://github.com/topics/rhyme-analysis?l=php44
Deterministic extraction of rawi, radf, wasl, khurooj, taasis, dakhiil, defects, and sanad with review flags44
Classical Arabic poetry44
Rule-based poem-level diagnostics ([No evaluation reported])44
[Unverified]
Closest structural match to classical qafiya rules
Arud Meter Detection in Diwan Poetry
2012
Atakan Kurt, Mehmet Kara
Turkish J. Elec. Eng. & Comp. Sci. 20(6):948–963
DOI:10.3906/elk-1010-89945
Deterministic syllable-length matching + med/flaw localization against 20 plain + 45 mixed Ottoman templates (no rhyme module documented)46
>300 Ottoman Diwan poems47
Web tool; high preliminary accuracy claimed ([Exact % & code licence unverified])45
[Unverified]
Early deterministic aruz flaw-localization precursor; later Ottoman work explores lattice HMMs48
Automatic Meter Classification of Kurdish Poems
2023
Aso Mahmudi, Hadi Veisi
PLOS ONE 18(2): e0280263
DOI:10.1371/journal.pone.0280263 / https://github.com/AsoSoft/AsoSoft-Library5
Deterministic ambiguity enumeration (clues A–E) + poem-level pattern distance & confidence gating (meter only, no rhyme module)5
VejinBooks Sorani Kurdish corpus (DOI:10.5281/zenodo.4079471)5
97.3% meter-type precision; 96.2% pattern precision5
CC BY 4.05
Benchmark deterministic multi-line scoring architecture

Three patterns stand out across this literature. First, open-source Urdu work (Aruuz-Nigar) isolates radif and qafiya cleanly from core scansion3, whereas arooz.org is proprietary32 and Rekhta's internal mechanics remain unpublished. Second, Persian (Ganjoor4, Chaame38) and Arabic rule engines44 rely on explicit review flags (rhyme-outlier, sanad warnings) rather than brittle binary rejections when short vowels are missing. Third, Ottoman (Kurt and Kara47, plus later lattice-HMM scansion48) and Kurdish (Mahmudi and Veisi5) computational studies focus almost exclusively on meter, leaving Zihaf's combination of full classical qafiya verification with lattice-resolved short vowels largely unaddressed in peer-reviewed open software.
4. Detecting Radif Automatically
Neither Aruuz-Nigar's internal rhyme code nor Chaame's full algorithm was documented in the available sources3. The following deterministic radif and qafiya extraction pipeline adapts GanjoorPdfToGdb's second-hemistich rhyme-consensus and outlier-flagging strategy4 to Urdu ghazal orthography.
Line grouping and canonicalization: Partition the poem into couplets  for . Normalize Perso-Arabic codepoints (ي/ى→ی, ك→ک, ة→ہ), strip tatweel and trailing punctuation4, and map common clitic/ZWNJ spacing variants (کر کے/کرکے, ہو گا/ہوگا) onto canonical token boundaries. Define the primary rhyme set as the second hemistichs  (or  if ).
Consensus longest common word suffix: Instead of requiring 100% unanimous matching—which breaks on a single noisy line—search from right to left for the longest token sequence  occurring at the end of a strict supermajority of lines in  (for example, at least ceil(0.65 * K) lines, a tunable Zihaf heuristic rather than an established corpus constant).
Validating empty radif (ghair-muraddaf) vs. non-empty radif: If , classify the ghazal as ghair-muraddaf (empty radif) and extract the final token of each line in  as the qafiya. If , verify that stripping  leaves non-empty preceding words whose forms vary across lines. If all lines share the exact same pre- word (meaning  absorbed the qafiya), shorten  by one token on the left and test whether those newly exposed tokens share a phonetic rime; if they do not rhyme while the final token is identical across couplets, mark the poem ghair-muraddaf and flag repeated-end-word / possible-ita.
Matla, husn-e-matla, and outlier detection: Once  is fixed from , check : if  ends in  and its pre- token matches , classify Couple 1 as matla. Check every subsequent odd hemistich  () identically to tag any husn-e-matla. Any line in  failing  or  receives a rhyme-outlier diagnostic4.
Three edge cases require dedicated deterministic handling. When a radif's spelling varies across couplets (ہے/ھے, کیجیے/کیجئے, لئے/لیے, گئے/گۓ, نہیں/نھیں, or merged/split auxiliaries like ہوتاہے vs ہوتا ہے), Zihaf should compare suffix tokens using a canonicalized phonetic-orthographic key so a single spelling variant does not truncate , while emitting a minor orthographic-consistency notice. When qafiya words differ only in short vowels (دل dil, گل gul, مل mil, کل kal), surface strings collide on final ل; Zihaf resolves this by intersecting each word's lexicon pronunciations with its valid paths in the already-computed line scansion lattice (for example separating CVCC ilm from CVC gham by metrical weight, and dil from gul via lexical vowel tags), then verifying tawjih, hazw, ishba', and majra equality. Finally, at izafat boundaries (غمِ دل ہے vs ستمِ دل ہے), where radif begins at دل ہے, Zihaf must strip trailing izafat markers (\u0654, ے) from the pre-radif word into its wasl slot rather than treating izafat mismatch as a broken word boundary.
Part B: Deterministic Methods for the Scansion Engine
5. Weighted Finite-State and Dynamic-Programming Scansion and Repair
Weighted finite-state transducers (WFSTs) and dynamic programming (DP) provide exact, deterministic scansion and error localization across quantitative and accentual-syllabic traditions. Because Zihaf already produces a per-line syllable-weight lattice and selects a poem-level bahr, aligning the line lattice to the target meter automaton reduces to shortest-path and bounded-edit search.

Work
Year
Authors
Venue
Link
Method
Data
Result
Licence
Relevance
Chandojñānam
2023 (arXiv 2022)
[Authors unverified in excerpt]
Proc. WSC-CSDH 2023 (ACL Anthology)
https://aclanthology.org/2023.wsc-csdh.8.pdf / arXiv:2209.149248
Tabular/regex pāda lookup (CHANDA_SINGLE, CHANDA_MULTIPLE) + Levenshtein edit distance on L/G strings emitting i(L/G) and r()[L/G]{} repair hints8
Sanskrit meters (Bhujangaprayāta, Anuṣṭubh)8
Finds nearest meter (1 - d/len) and flags single-syllable OCR/metrical edits ([Aggregate % & licence unverified])8
[Unverified]
Direct blueprint for edit-distance alignment + syllable repair tags
ZeuScansion
2013
Manex Agirrezabal et al. ([Co-authors unverified])
FSMNLP 2013 (W13-18.pdf; cited in DOI:10.3389/fdigh.2018.00019)
https://aclanthology.org/W13-18.pdf6
Finite-state transducers (Foma / HFST) for English syllabification, stress, and scansion6
English poetry6
Fast deterministic FST scansion ([Exact % & licence unverified])6
Open-source ([Licence unverified])7
Validates compact FST cascades in scansion
Using Finite-State Machines to Automatically Scan Classical Greek Hexameter
[Unverified]
Anne-Kathrin Schumann, Christoph Beierle, Norbert Blößner
arXiv
https://www.semanticscholar.org/paper/Automatic-Scansion-of-Poetry-Agirrezabal/54a684a097d3db619465645e2726afb26ceb002e52
Deterministic finite-state machine formalizing Greek dactylic hexameter52
Classical Greek hexameter52
Rapid, linguistically sound automated analyses ([Exact % & licence unverified])52
[Unverified]
Confirms exact FSM encoding of quantitative prosody
Sanskrit Library Meter Analyzer
[Unverified]
Melnad et al. ([First names & year unverified])
Sanskrit Library Offprint
https://www.sanskritlibrary.org/pub/sktsynOffprintMelnadetal.pdf53
Deterministic SLP1 syllabification + gaṇa and caturmātrika (mātrā) pattern matching53
769 Sanskrit meters53
Recognizes 661 of 769 meters, covering fixed-syllable and mora-based meters ([Licence unverified])53
[Unverified]
Applicable to mora-counting bahr-e-hindi patterns
Finite-State Machine for Persian Meters
[Unverified]
[Authors & title unverified]
Sādhanā 45:246
https://www.ias.ac.in/article/fulltext/sadh/045/024654
Finite-state machine recognizing Persian aruz meter families (e.g., meters 10–13, 20–21)54
Persian poetry54
Deterministic FSM meter classification ([Exact % & licence unverified])54
[Unverified]
Directly models shared Perso-Urdu bahr automata
Three-Transducer Finite-State Cascade
[Unverified]
[Authors & title unverified]
Digital Scholarship in the Humanities 39(2):500
https://academic.oup.com/dsh/article/39/2/500/760242555
Composition of three finite-state transducers for meter, rhyme, and verse structure55
[Unverified]
Modular FST composition ([Evaluation & licence unverified])55
[Unverified]
Clean modular cascade design for Zihaf
Hafez & Chandomitra
2016 / 2025 ([Chandomitra year unverified beyond arXiv ID])
Ghazvininejad et al. (Hafez); Chandomitra authors ([unverified])
EMNLP / arXiv
arXiv:2506.00815 (Chandomitra)56
Finite-state acceptors masking candidate tokens during decoding to enforce exact meter56
English / Sanskrit56
Guarantees metrically legal token paths ([Exact % & licence unverified])56
[Unverified]
Token-level FST filtering transfers to closed-class repair

No published papers specifically evaluating Latin or Russian deterministic WFST scansion, word-reordering repair, closed-class substitution, or Perso-Arabic OCR-post-correction WFSTs were found in the available sources (beyond general ancient-language FST lemmatization surveys57, a bibliographic title on Russian meter/rhyme evaluation58, and Chandojñānam's Devanagari OCR-character note8). Adapting finite-state composition and edit-distance alignment yields four deterministic components for Zihaf's browser engine.
For weighted edit-distance alignment, represent the chosen bahr as a deterministic finite-state acceptor  over syllable weights (-, =), augmenting core arcs with small integer prosodic costs for licensed variants (for example, illustrative integer penalties of 1–3 for taskin-e-ausat or izafat elision, versus 10–50 for illegal insertions, deletions, or weight substitutions). Intersecting the line's weighted pronunciation lattice  with  via DP/Dijkstra over (lattice_state, meter_state) finds the globally minimum-cost alignment and pinpoints the exact offending word and syllable—extending Chandojñānam's unweighted string Levenshtein repair8 while preserving word boundaries.
For deterministic -best path enumeration, run Eppstein's -shortest paths (or Yen's algorithm / backward- search) over the acyclic intersection DAG  in  time. Applying a strict tie-breaker (total integer cost, then lexical pronunciation priority, then left-to-right syllable index) guarantees identical -best scansions and repair suggestions across all JavaScript engines.
For minimal-repair search, augment  into  allowing at most  unpenalized error edits (typically  or  word/syllable edits) and return only repairs that bring the remainder of the line to zero metrical error. To support word reordering as repair without ungrammatical scrambling, keep izafat chains, postpositional phrases (دل میں), and compound verbs (کر دیا) grouped as atomic blocks, then evaluate adjacent block swaps or bounded-window permutations (window width ) against , filtering candidates with a compact precompiled POS/bigram transition table. Finally, for closed-class word substitution, precompile a deterministic table of semantically equivalent, metrically distinct Urdu function words and poetic doublets—such as اور (= - or =) ↔ و (-/=), کہ (-) ↔ جو (=), اک (=) ↔ ایک (= -), مجھ (=) ↔ مجھے (- =), تجھ (=) ↔ تجھے (- =), پہ/پر, نہیں (- =) ↔ نہ (-), and بھی/ہی weight alternates—and inject them as parallel lattice arcs with a fixed substitution penalty during repair search.
6. Telling a Typo from a Metrical Error
No primary peer-reviewed benchmark for <1 MB browser-resident Perso-Arabic noisy-channel spelling correction was verified in the available sources; existing references document deterministic script normalization (GanjoorPdfToGdb4), offline Roman-to-Urdu transcription (arooz.org31), and metrical localization of Devanagari OCR errors (Chandojñānam8). Nonetheless, combining a weighted confusable-character channel with Zihaf's metrical lattice separates transcription typos from genuine kasr-e-wazn (metrical defects).
First, Zihaf applies lossless Unicode normalization (ي/ى → ی, ك → ک, ه/ة → ہ, أ/إ → ا, ۀ → ۂ, removing tatweel4) while preserving ں, ھ, ے, and آ. Second, the noisy-channel model  assigns low edit costs (1–2) to frequent Perso-Arabic keyboard, Nastaliq OCR, and orthography confusions—nuqta-sharing groups ({ب, پ, ت, ٹ, ث, ن, ی}, {ج, چ, ح, خ}, {د, ڈ, ذ}, {ر, ڑ, ز, ژ}, {س, ش}, {ص, ض}, {ط, ظ}, {ع, غ}, {ف, ق}, {ک, گ}), ہ/ھ/ح swaps (تمھارا/تمہارا), ZWNJ/space merges or splits (نہیںہوتا/نہیں ہوتا, کرکے/کر کے), and missing madd or hamza (ا/آ, ئ/ی)—and high costs (5–10) to unrelated character edits.
When a word  sits at a metrical break (or is out-of-vocabulary), Zihaf scores candidate corrections  drawn from a bounded channel neighborhood (radius ≤ 2) using the joint deterministic objective:

This produces a clean three-way decision rule. A typo is diagnosed when  is out-of-vocabulary (or extremely rare) and a low-cost confusable neighbor  (ChannelCost <= 2) drops MeterCost to 0. A metrical error (kasr-e-wazn) is diagnosed when  is a valid, contextually probable dictionary word (ChannelCost = 0) and no low-cost confusable neighbor resolves the meter break—indicating the poet must revise wording or meter via Section 5's repair search. When  is a rare valid word and a single nuqta flip yields a common word  that fixes the meter (such as بر vs تر or جان vs خان), Zihaf flags both hypotheses rather than over-correcting silently.
To keep the entire browser payload under 1 MB (estimated engineering budget, given arooz.org demonstrates a 44,000-word offline Urdu dictionary32, though its standalone compressed size is unpublished), Zihaf can pack:
A front-coded lexicon (~45,000 words) storing prefix-delta headwords, 1-byte quantized unigram ranks, and 2-byte syllable-weight-pattern table IDs (~10–12 bytes/word raw, totaling 450–540 KB uncompressed, or roughly 200–260 KB gzipped).
A quantized 8-bit bigram table (~60,000–150,000 poetry bigrams) stored as sorted 32-bit hashes of (wordID_prev, wordID_curr) plus 1-byte quantized log-probabilities (~300–750 KB raw, or roughly 180–420 KB gzipped).
A static confusable-pair and clitic-boundary table (~150 rules, <5 KB). Together these yield an estimated 400–690 KB compressed static payload.
7. Learning Integer Costs from Weak Labels
Zihaf's lattice encodes competing phonological readings (taskin-e-ausat, izafat weight, silent final vowels, poetic shortenings). Rather than hand-tuning integer costs across ~300 meters, Zihaf can learn weights offline from weakly labeled corpora (poems labeled only by their inferred dominant bahr) and compile them into static integer tables.

Work
Year
Authors
Venue
Link
Method
Data
Result
Licence
Relevance
Harmonic Grammar: Theoretical Foundations
[Unverified; report series 90-05]
[Authors unverified in excerpt]
Univ. Colorado ICS Tech. Report 90-05
https://www.colorado.edu/ics/sites/default/files/attached-files/90-05.pdf59
Weighted constraint Harmony 59
Theoretical linguistic structures59
Formalizes deterministic additive optimization59
Academic report59
Mathematical basis for Zihaf's additive lattice costs
Harmonic Grammar Weight Learning via Linear Programming
2010
Christopher Potts, Joe Pater, Karen Jesney, Rajesh Bhatt, Michael Becker
Phonology 27:77–117
https://people.umass.edu/pater/potts-et-al-phonology-2010.pdf60
Linear programming (HaLP / OT-Help) solving feasible weights  from winner/loser tableaux60
Phonological tableaux60
Polynomial-time discovery of separating constraint weights60
Academic PDF60
Can solve directly for minimal positive integer lattice costs
MaxEnt and Iambic Pentameter Scansion
[Unverified]
Bruce Hayes, Russell Schuh ([Course URL])
UCLA Course Handout
https://brucehayes.org/251HayesSchuhMetrics/handouts/2MaxentPlusPentameter.pdf62
MaxEnt , maximizing log-likelihood of observed scansions over Kiparsky (1977) prosodic rules62
English iambic pentameter62
Log-odds interpretation of constraint violation weights62
Course material62
Direct precedent for MaxEnt weight learning in scansion
Comparing MaxEnt and Noisy Harmonic Grammar
[Unverified]
Edward Flemming
Glossa / MIT
https://web.mit.edu/flemming/www/paper/glossa-5775-flemming.pdf63
Compares deterministic HG, MaxEnt, and Noisy HG63
Phonological variation models63
Shows MaxEnt probability ratios depend solely on , avoiding Noisy HG's violation-difference artifacts64
Academic open access63
Favors MaxEnt/HG over Noisy HG for deterministic scoring
Learning Lexically Scaled MaxEnt Grammars
2019
[Authors unverified in excerpt]
Proc. SCiL (W19-0110)
https://aclanthology.org/W19-0110.pdf65
Global weights  + additive morpheme scales  with L1 penalty 65
Variable & exceptional phonology65
Separates general phonological rules from lexicalized exceptions65
ACL Anthology65
Ideal for separating general Urdu prosodic rules from exceptional words

No published studies implementing EM over scansion lattices or confirmation-bias ablations for poetic self-training were located in the available sources; the training workflow below combines the verified MaxEnt/HG methods above with Mahmudi and Veisi's poem-level confidence gating5:
Lattice EM initialization and E-step: Initialize prosodic rule weights  from expert priors (0 for canonical paths, small positive values for izafat elision, larger values for taskin-e-ausat or archaic shortenings). For every poem whose dominant bahr  passes confidence gating, intersect each line's lattice  with  to form , and run Forward-Backward in the log-semiring over  to accumulate expected fractional rule counts .
M-step with lexically scaled MaxEnt: Optimize the convex L1/L2-regularized MaxEnt objective62 over expected counts using L-BFGS, pairing global rule weights  with L1-penalized per-word lexical scales 65 so word-specific anomalies (e.g., nahin, kahin, ko'i) are absorbed locally only when warranted by data, leaving general rule weights clean.
Integer compilation: Scale converged weights by an integer multiplier (e.g., 10–20) and round penalized arcs to positive integers  (keeping canonical paths at 0), or feed high-confidence winner/loser path pairs directly into Potts et al.'s linear programming solver60 to obtain exact minimal separating integers.
Self-training from weak poem-level labels introduces severe confirmation bias: if an over-permissive rule initially carries too low a cost, it will absorb genuine metrical defects into "valid" scansions and further depress its own penalty. Four concrete safeguards prevent this drift. First, apply strict poem-level consensus and margin gating, admitting only poems where at least 80% of lines match a single bahr and the score gap over the runner-up bahr exceeds a wide confidence threshold (adapting Mahmudi and Veisi's confidence criterion5). Second, apply path-entropy filtering, excluding lines where top-1 and top-2 parses in  sit within a narrow harmony margin (since near-tied parses reinforce noise under hard self-training). Third, enforce hard minimum integer floors on rare poetic licences so iterative updates cannot collapse licence costs toward 0. Fourth, evaluate every iteration against a small, manually scanned gold development set (including deliberately unmetrical lines) and halt training if error-detection recall drops.
8. Open-Licence Urdu Lexical Resources
Distributing Zihaf as an open-source browser application requires strict separation between resources legally cleared for bundling and copyrighted dictionaries usable only as external reference checks.

Resource
Author / Maintainer
Marks (Vowels / Origin / POS)
Size
Digital Format
Licence / Copyright Status
Relevance to Zihaf
Platts (A Dictionary of Urdu, Classical Hindi, and English, 1884)
John T. Platts; digitized by DSAL (Univ. of Chicago)
Romanized pronunciation (short vowels & gemination), etymology/origin, English glosses ([POS marking unverified])66
~60,000 entries (per third-party edition66; DSAL count unverified)
Searchable web DB & offline Android SQLite app (https://dsal.uchicago.edu/dictionaries/platts/)67
1884 print text is public domain; open redistribution licence for DSAL's structured SQLite DB [Unverified]67
High value for classical vocabulary & short vowels; verify DSAL DB terms before bundling
Urdu Lughat Board (Urdu Lughat: Tareekhi Usool Par)
Urdu Dictionary Board, Govt. of Pakistan
Headword short-vowel diacritics (e.g., طَور, پَر)70, historical citations ([origin/POS export unverified])
22 volumes (52-year project72; Vols 2–19 & Farhang-e-Ghalib on Rekhta73; entry count unverified)
Web portal (https://udb.gov.pk/)74, official iOS app (id1259191850)11, Rekhta page scans73
Government of Pakistan copyright; no open dump or redistribution licence verified11
Authoritative verification reference; cannot be bundled
Feroz-ul-Lughat
Alhaj Moulvi Ferozuddin / Ferozsons (Pvt.) Ltd.
Pronunciation, grammar/POS, idioms, poetic terms ([etymology unverified])12
>125,000 words (per third-party app listing12)
Print, unofficial PDFs, third-party Android apps12
Commercial copyright (Ferozsons Pvt. Ltd.)12
Reference only; barred from redistribution
Farhang-e-Asifiya
[Author unverified in source]
[Vowels / origin / POS fields unverified]
4 volumes77
Scanned images, PDF, DAISY, noisy HOCR on Internet Archive (https://archive.org/details/FarhangAsifiya)77
[Exact Archive.org rights/public-domain tag unverified]77
Raw Nastaliq OCR too noisy for automated extraction without manual cleanup
Nurul Lughat
[Unverified]
[Unverified]
[Unverified]
[No verified digital copy in available sources]
[Unverified]
Cannot include without primary verification
CLE Lexical Resources & Urdu WordNet
Center for Language Engineering (CLE)
[Vowels / origin / POS unverified]
[Unverified]
Licensed downloads via CLE Store (https://www.cle.org.pk/clestore/lexicalresource.htm, updated Oct 2026)13
Fee-based processing & commercial licensing (some text corpora free, lexical resources priced/licensed via CLE)13
Incompatible with unrestricted open-source browser distribution without CLE agreement
CRULP Lexicons
[Unverified]
[Unverified]
[Unverified]
[Not separately documented in available sources]
[Unverified]
Predecessor to CLE; check individual historical release licences
Wiktionary Urdu (via Kaikki.org / Wiktextract)
Wikimedia contributors; extracted by Tatu Ylönen (LREC 2022, pp. 1317–1325)
Crowd-contributed IPA/pronunciations, etymologies, POS, English glosses (coverage varies by entry)9
[Urdu entry count unverified]
Machine-readable JSONL (https://kaikki.org/dictionary/Urdu/)9
Wiktionary open content ([Exact CC BY-SA/GFDL & Wiktextract licence notice unverified in excerpt])9
Best open structured starting resource with IPA & etymology
urduhack/urdu-words
[Maintainer unverified beyond repo name]
[Fields & size unverified]
[Unverified]
Used in Aruuz-Nigar kafiya index (https://github.com/tariquesani/aruuz-nigar)3
Open-source ([Exact repo licence unverified])3
Proven base word list for open Urdu qafiya indexing

For an openly licensed browser bundle, Wiktionary Urdu via Kaikki.org9 combined with urduhack/urdu-words3 provides the clearest open-distribution pathway, augmented by deterministic morphological inflection rules to expand root pronunciations across Urdu verb and noun paradigms. Because DSAL's structured SQLite database for Platts (1884) lacks a verified open bulk-export licence67 and Urdu Lughat Board, Feroz-ul-Lughat, and CLE Urdu WordNet carry restrictive or fee-based licensing11, those authorities should be consulted strictly for manual validation of Zihaf's test suite rather than embedded into the shipped browser dictionary.
Works cited
Now a scansion tool for Urdu poetry to unlock hidden chambers of, https://newsbits.in/now-a-scansion-tool-for-urdu-poetry-to-unlock-hidden-chambers-of-arooz
Hybrid Quantum–Classical Modeling for Persian Poetic Rhyme, https://www.ensani.ir/fa/article/download/656968
Aruuz-Nigar: A Python tool and library for scanning Urdu poetry into, https://github.com/tariquesani/aruuz-nigar
ganjoor/GanjoorPdfToGdb - GitHub, https://github.com/ganjoor/GanjoorPdfToGdb
Automatic meter classification of Kurdish poems | PLOS One, https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0280263
ZeuScansion: A tool for scansion of English poetry - ResearchGate, https://www.researchgate.net/publication/301581409_ZeuScansion_A_tool_for_scansion_of_English_poetry
11th International Conference on Finite State Methods and Natural, https://aclanthology.org/W13-18.pdf
Chandojnanam: A Sanskrit Meter Identification - ACL Anthology, https://aclanthology.org/2023.wsc-csdh.8.pdf
kaikki.org digital archive and data, https://kaikki.org/
Urdu dictionary - Kaikki.org, https://kaikki.org/dictionary/Urdu/
Urdu Lughat - App Store - Apple, https://apps.apple.com/pk/app/urdu-lughat/id1259191850
Feroz ul Lughat - Urdu to Urdu – Apps on Google Play, https://play.google.com/store/apps/details?id=com.ahlesunnats.majmoa_kutub_e_nikah_wa_tallaq&hl=en_GB
Lexical Resources - Center for Language Engineering, https://www.cle.org.pk/clestore/lexicalresource.htm
arXiv:2307.06218v1 [cs.CL] 12 Jul 2023, https://arxiv.org/pdf/2307.06218
Al-Mo'jam Fi Ma'aaeeri Ash'aar il-'Ajam - Internet Archive, https://archive.org/details/Al-MojamFiMaaaeeriAshaarIl-Ajam-ShamsuddinMuhammadBinQaisAr-RaziFarsi
Kitāb al-muʻjam fī maʻāyīr ashʻār al-ʻajam - Google Books, https://books.google.com/books/about/Kit%C4%81b_al_mu%CA%BBjam_fi_ma%CA%BB%C4%81y%C4%ABr_ash%CA%BB%C4%81r.html?id=UKZKzwEACAAJ
The Emergence of the Science of Rhyme - SciTePress, https://www.scitepress.org/Papers/2023/124816/124816.pdf
Bahr-ul-Fasahat by Najmul Ghani Khan Najmi Rampuri - Rekhta, https://www.rekhta.org/ebooks/detail/bahr-ul-fasahat-najmul-ghani-rampuri-ebooks
بحر الفصاحت (مکمل) ۔ نجم الغنی ۔ مطبع راجہ رام کمار - Internet Archive, https://archive.org/details/behr-ul-fasahat-najm-ul-ghani
Bahr-ul-Fasahat Volume-001 by Najmul Ghani Khan Najmi Rampuri, https://www.rekhta.org/ebooks/detail/bahr-ul-fasahat-volume-001-najmul-ghani-rampuri-ebooks
Bahr-Ul-Fasahat - South Asia Commons, https://southasiacommons.net/artifacts/4609040/bahr-ul-fasahat/5433638/
Arooz, Aahang Aur Bayan by Shamsur Rahman Faruqi | Rekhta, https://www.rekhta.org/ebooks/detail/arooz-aahang-aur-bayan-shamsur-rahman-faruqi-ebooks-1
arooz aahang aur bayan - Rekhta, https://www.rekhta.org/ebooks/arooz-aahang-aur-bayan-shamsur-rahman-faruqi-ebooks
عروض، آہنگ اور بیان - Rekhta, https://www.rekhta.org/ebooks/arooz-aahang-aur-bayan-shamsur-rahman-faruqi-ebooks-1?lang=ur
Sher Shor Angez - 03 : Shamsur Rahman Faruqi - Internet Archive, https://archive.org/details/shershorangez-v3
A Practical Handbook of Urdu Meter, by F. W. Pritchett and Kh. A, https://franpritchett.com/00ghalib/meterbk/00_intro.html
Digital Urdu Ghazal Reader: Introduction - Columbia University, http://www.columbia.edu/itc/mealac/urdutech/ghazalreader/introduction.html
Kaleem Aajiz by Aslam Jawedan - Rekhta, https://www.rekhta.org/ebooks/detail/kaleem-aajiz-aslam-jawedan-ebooks
Kaleem Aajiz Poetry | Biography | Urdu Notes | کلیم عاجز, https://urdunotes.com/course/kaleem-aajiz-poetry-biography/
Kaleem Aajiz Poetry — Ghazals, Nazms & Shers in Urdu - Arooz, https://arooz.org/poetry?poet=kaleem-aajiz&page=2
Taqti Checker — Scan Urdu Poetry Meter - Arooz, https://arooz.org/check
Arooz — Urdu Poetry Meter - App Store, https://apps.apple.com/ci/app/arooz-urdu-poetry-meter/id6793387156?platform=ipad
‎Arooz — Urdu Poetry Meter App - App Store, https://apps.apple.com/ni/app/arooz-urdu-poetry-meter/id6793387156?l=en-GB
Edit distance-based search approach for ... - Semantic Scholar, https://pdfs.semanticscholar.org/4dc3/901a0c9908be7dcdbc5cf837135388b6a3c8.pdf
Ganjoor MCP Server, https://mcpservers.org/servers/ganjoor/ganjoor-mcp-server
GitHub - ganjoor/mini: گنجور کوچک, https://github.com/ganjoor/mini
aminkvh/Ganj: گنج · Ganj — an unofficial, open-source ... - GitHub, https://github.com/aminkvh/Ganj
A Dataset for Rhyme and Radif Recognition in Persian Poetry, https://www.semanticscholar.org/paper/Chaame%3A-A-Dataset-for-Rhyme-and-Radif-Recognition-Rezaei-Bastanfard/221bff75cda856c1c3e378a00c8b4168aad7248d
‪Alireza Rezaei‬ - ‪Google Scholar‬, https://scholar.google.fr/citations?user=Zkom3BkAAAAJ&hl=fil
A Dataset for Rhyme and Radif Recognition in Persian Poetry, https://www.researchgate.net/publication/404896943_Chaame_A_Dataset_for_Rhyme_and_Radif_Recognition_in_Persian_Poetry
Automation of the Spoken Poetry Rhyming Game in Persian, https://ijism.isc.ac/article_700769.html
Ashaar: Automatic Analysis and Generation of Arabic Poetry Using, https://arxiv.org/html/2307.06218
Ashaar: Automatic Analysis and Generation of Arabic Poetry Using, https://www.semanticscholar.org/paper/Ashaar%3A-Automatic-Analysis-and-Generation-of-Arabic-Alyafeai-Al-shaibani/3a2ef30877768629d3fea523e0b1223746266f46
rhyme-analysis · GitHub Topics, https://github.com/topics/rhyme-analysis?l=php
An algorithm for the detection and analysis of arud meter in Diwan, https://journals.tubitak.gov.tr/elektrik/vol20/iss6/9/
Automatic meter classification of Kurdish poems - Research journals, https://journals.plos.org/plosone/article/file?id=10.1371/journal.pone.0280263&type=printable
An algorithm for the detection and analysis of arud meter in Diwan, https://journals.tubitak.gov.tr/cgi/viewcontent.cgi?article=3275&context=elektrik
A Lattice-Based HMM Approach to Aruz Scansion of Ottoman Poetry, https://www.researchgate.net/publication/417656384_A_Lattice-Based_HMM_Approach_to_Aruz_Scansion_of_Ottoman_Poetry
Chandojnanam: A Sanskrit Meter Identification and Utilization System, https://arxiv.org/abs/2209.14924
A Metrical Analysis of Medieval German Poetry Using Supervised, https://www.frontiersin.org/journals/digital-humanities/articles/10.3389/fdigh.2018.00019/full
Journal of Language Modelling, https://jlm.ipipan.waw.pl/index.php/JLM/issue/download/13/12
Automatic Scansion of Poetry | Semantic Scholar, https://www.semanticscholar.org/paper/Automatic-Scansion-of-Poetry-Agirrezabal/54a684a097d3db619465645e2726afb26ceb002e
Meter identification of Sanskrit verse, https://www.sanskritlibrary.org/pub/sktsynOffprintMelnadetal.pdf
Computing prosody to detect the Arud meter in Punjabi Ghazal, https://www.ias.ac.in/article/fulltext/sadh/045/0246
Understanding poetry using natural language processing tools, https://academic.oup.com/dsh/article/39/2/500/7602425
arabic-poet/paper/PAPER.md at main - Kareem-3del - GitHub, https://github.com/Kareem-3del/arabic-poet/blob/main/paper/PAPER.md
Machine Learning for Ancient Languages: A Survey - MIT Press Direct, https://direct.mit.edu/coli/article/49/3/703/116160/Machine-Learning-for-Ancient-Languages-A-Survey
poetry · ArXiv Text Gen Searches - GitHub Pages, https://arnicas.github.io/text-gen-arxiv-papers/categories/poetry/poetry.html
Harmonic Grammar - University of Colorado Boulder, https://www.colorado.edu/ics/sites/default/files/attached-files/90-05.pdf
Harmonic Grammar with linear programming, https://people.umass.edu/pater/potts-et-al-phonology-2010.pdf
Harmonic Grammar, Gradual Learning, and Phonological Gradience, https://web.stanford.edu/dept/linguistics/linginst/nsf-workshop/PaterHandout.pdf
Class 2, 4/1/15: Basics of Maxent and Iambic Pentameter, https://brucehayes.org/251HayesSchuhMetrics/handouts/2MaxentPlusPentameter.pdf
Comparing MaxEnt and Noisy Harmonic Grammar - MIT, https://web.mit.edu/flemming/www/paper/glossa-5775-flemming.pdf
Comparing MaxEnt and Noisy Harmonic Grammar - ResearchGate, https://www.researchgate.net/publication/355784907_Comparing_MaxEnt_and_Noisy_Harmonic_Grammar
Learning exceptionality and variation with lexically scaled MaxEnt, https://aclanthology.org/W19-0110.pdf
Platts Dictionary — Urdu, Classical Hindi & English (1884), https://www.lighthouseclasses.com/platts
Platts Urdu, Hindi, English – Apps on Google Play, https://play.google.com/store/apps/details?id=com.platts_sqlite.app&hl=en_ZA
A Gift for Hindi/Urdu speakers and readers - Online Version of Platt's, https://www.reddit.com/r/india/comments/ek254x/a_gift_for_hindiurdu_speakers_and_readers_online/
Platts Urdu, Hindi, English Download, https://platts-dictionary-of-urdu-hindi-and-english.apps112.com/
واپس پچھلے صفحے پر جائیں - Urdu Lughat, https://udb.gov.pk/result.php?search=%D8%B7%D9%88%D8%B1
واپس پچھلے صفحے پر جائیں - Urdu Lughat, https://udb.gov.pk/result.php?search=%D9%BE%D8%B1
بھا پَنا - Urdu Lughat, https://udb.gov.pk/result_details.php?word=37
E-book of Urdu Lughat Board, Karachi - Rekhta, https://www.rekhta.org/publishers/urdu-lughat-board-karachi/ebooks
Urdu Lughat Board, https://udb.gov.pk/
Feroz ul Lughat – Google Play ilovalari, https://play.google.com/store/apps/details?id=com.applogy.ferozullughat&hl=uz
Feroz Ul Lughat Urdu Dictionary PDF - Scribd, https://www.scribd.com/document/411701482/Feroz-Ul-Lughat-Urdu-Dictionary-PDF-Free-Download
Farhang Asifiya Urdu : Free Download, Borrow, and Streaming, https://archive.org/details/FarhangAsifiya
CLE Urdu Text Corpus 40 Point Size, https://cle.org.pk/clestore/cleurdutextcorpus40pt.htm
