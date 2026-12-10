# 2 Background

<!-- Draft. Prosody statements follow Pritchett and Khan [R1] and the legacy code [R24]; the expert has not reviewed them yet (OQ-03). Legacy facts: architecture document Ch. 3, checked at upstream commit 058fcd6. -->

## 2.1 Urdu metre

Urdu metre, *'aruuz*, counts syllable weight, not stress [@R1]. We follow the handbook's model, which is also the model of the 2015 engine.

**Weight.** A short syllable is a consonant with a short vowel. A long syllable has a long vowel or is closed by a consonant. A syllable with a long vowel and a closing consonant, or with two closing consonants, counts as a long followed by a short [@R1]. We write short as `-` and long as `=`. Because short vowels are rarely written, a word's weights cannot be read off its letters; a tool needs a lexicon of syllable splits, or a way to guess them.

**Feet and metres.** A metre (*bahr*) is a fixed weight pattern for one line (*misra*), named as a sequence of feet (*arkaan*). Each foot is named by a mnemonic word whose own syllables have the foot's weights, for example *fā'ilātun* for `=-==` [@R1]. A metre's name gives its family, its number of feet and the systematic alterations of its feet (*zihafat*). The opening line of Ghalib's diwan is in *ramal muthamman mahzuf*: four feet of the *ramal* family, the last shortened, `=-== =-== =-== =-=`. The 2015 engine stores this ghazal with that metre name, and the oracle reproduces it on all ten of its lines (§4.4).

**Licences.** Poets may read some syllables either way. The handbook lists, among others: a word-final long vowel read short in many words; the izafat and the conjunction *-o-*, which add a syllable that may be short or long; the elision of a word-initial alif, which joins a consonant to the next word; one extra short syllable at the end of a line, allowed in every metre but one; and, in some metres, a caesura that no word may cross [@R1]. Licences make scansion a search. A line of ten words with two or three readings each has thousands of possible weight sequences.

**Hindi metres.** A separate group, built on repeated feet in which one long may be replaced by two shorts, so the length of a line in syllables varies. The handbook describes Mir's metre in this way [@R1].

**The poem.** All lines of a ghazal share one metre [@R1]. A line that fits no metre on its own can therefore be diagnosed against the metre the other lines agree on.

**Diagnosis.** *Islah* is the teacher's correction of a line. For software it means: find the nearest metre, say which word breaks it, and suggest what would fit.

## 2.2 The 2015 Aruuz engine

Aruuz was written in 2014–15 by Sayed Zeeshan Asghar, with contributions from Sawood Alam, and published under the GNU GPL version 2 [@R24]. It is an ASP.NET web application backed by MySQL. The scansion code is mostly in one file of 5,835 lines. The site, aruuz.com, is still online, so the live engine has probably changed since the published code; everything below describes the code at upstream commit `058fcd6`.

**Pipeline.** For each word, the engine looks for the first table that has it: exceptions with fixed weights, the main lexicon of syllable splits, plurals, spelling variations. If none has it, it tries suffix derivation from a known stem, then letter-count rules, then compound splitting. Weights are computed from the splits at request time. A final long vowel becomes flexible unless the word is marked Arabic, or Persian and ending in alif. Rules for the Arabic article, izafat and the conjunction then overwrite the previous word's weights, and alif elision adds alternative readings [@R24].

**Matching.** The engine enumerates a tree of every combination of readings and walks it against each metre in four forms: as written, with an extra final short, with a short at the caesura, and with both. Hindi metres are checked by small state machines over a total length in morae [@R24]. The cost of a line therefore grows with the product of its words' readings and is paid once per metre.

**Catalogue.** The metres are listed, not derived from feet and alterations: 129 regular metres, 12 rubai metres and 11 Hindi and zamzama metres [@R24].

**Diagnosis.** For a line that fits no metre, the engine compares reading strings with metre patterns by Levenshtein distance. The distance threshold is set at each call site, 2 in most places and up to 7 in one. At poem level, diagnosis keeps the metre with the lowest mean distance and scans the line again against it [@R24].

**Lexicon.** Four tables: 79,943 entries with syllable splits, 12,361 plurals, 3,206 spelling variations and 838 exceptions. A digit suffix separates homographs: 4,134 entries over 2,742 spellings. About 30% of the main entries carry no language of origin, and the source of the dictionary is not stated [@R24].

**Why rebuild.** The engine's knowledge (lexicon, catalogue, rules) is its value; its structure limits it. Weights are computed per request, lookup is a database query per word, every reading combination is enumerated per metre, and diagnosis counts every syllable edit the same. There is no measure of how often it accepts what it should refuse. Zihaf keeps the knowledge and the 2015 engine itself, run unchanged, as an oracle for what "the same behaviour" means (§4.4).
