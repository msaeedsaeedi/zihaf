# Domain primer {#sec-primer}

Enough Urdu prosody (*aruuz*, [عروض]{.ur}) to read the rest of the document. The model is the quantitative syllable model of the legacy engine and of Pritchett and Khan [@R1]. This chapter is a summary; the rule specification, once signed off by the expert, is authoritative.

## Syllables and weight

Urdu metre counts syllable weight, not stress.

| Weight | Symbol | Syllable shape |
|----------------------|--------------|------------------------------------------------------------------------------------------------------------------------|
| Short | `-`{.wt} | consonant + short vowel (CV) |
| Long | `=`{.wt} | consonant + long vowel (CV̄) or closed syllable (CVC) |
| Overlong | `=-`{.wt} | CV̄C or CVCC, counted as a long followed by a short |
| Flexible | `x`{.wt} | may be read either way under a licence ([§@sec-licences]) |

Short vowels are normally not written, so weights cannot be read off the letters. The engine needs a lexicon of syllable splits, or a model that guesses them for unknown words.

| Word | Reading | Syllables | Weights |
|--------------------|------------------------|----------------------------------|------------------------------------------------------------------------------|
| دریا | *daryā* | دَر·یا | `==`{.wt} |
| کتاب | *kitāb* | کِ·تا·ب | `-=-`{.wt} |
| دوست | *dost* | دوس·ت | `=-`{.wt} |
| ہوا | *havā* | ہَ·وا | `-=`{.wt} |

: Word examples. Splits are shown with diacritics.

Noon ghunna ں (nasalisation) and do-chashmi he ھ (aspiration) never form a syllable of their own; the legacy engine strips both before computing weights.

## Feet and metres

A metre (*bahr*, [بحر]{.ur}) is a fixed weight pattern for one line (*misra*). It is written as a sequence of feet (*rukn*, plural *arkaan*), each named by a mnemonic word whose own syllables have the foot's weights. The legacy catalogue uses 32 such feet; the common ones are:

| Foot | Name | Weights | Foot | Name | Weights |
|----------------------|------------------------|------------|----------------------|------------------------|----------------------------------------------------|
| فعولن | *fa‘ūlun* | `-==`{.wt} | مستفعلن | *mustaf‘ilun* | `==-=`{.wt} |
| فاعلن | *fā‘ilun* | `=-=`{.wt} | متفاعلن | *mutafā‘ilun* | `--=-=`{.wt} |
| مفاعیلن | *mafā‘īlun* | `-===`{.wt} | مفعولات | *maf‘ūlātu* | `===-`{.wt} |
| فاعلاتن | *fā‘ilātun* | `=-==`{.wt} | مفاعلتن | *mufā‘alatun* | `-=--=`{.wt} |

: Common feet.

A metre's name gives its family, length and alterations. *Ramal muthamman mahzuf* is the *ramal* family (built on فاعلاتن), four feet per line, with the last foot shortened to فاعلن: `=-==/=-==/=-==/=-=`{.wt}. Systematic alterations of feet are *zihafat* ([زحافات]{.ur}). The legacy engine does not derive metres from them; it lists 129 regular, 12 rubai and 11 Hindi/zamzama metres explicitly. Zihaf starts from that list ([§@sec-future-generative]).

## A scanned line

The opening line of Ghalib's divan, in ramal muthamman mahzuf:

::: verse
نقش فریادی ہے کس کی شوخیِ تحریر کا
:::

::: {#fig-ghalib-line}
![](../figures/ghalib-line.typ)

The line as weights, feet and words. Words cross foot boundaries freely; *hai* is read short and *kī* long (final-vowel licence), and the izafat in *shokhī-e* adds a syllable.
:::

## Licences {#sec-licences}

Poets may read some syllables in more than one way. These licences turn scansion from a lookup into a search.

Final long vowel
: Word-final ا, و, ی, ے may be read short in many words (ہے, کی, میرے). Whether a word allows it depends partly on its language of origin; legacy applies Arabic- and Persian-specific conditions.

Izafat
: The linking vowel *-e* (دلِ ناداں) moves the final consonant into a new syllable that may be short or long: `-x==`{.wt}.

Ataf
: The conjunction و (*-o-*) behaves like izafat.

Alif-wasl
: A word-initial alif may be elided so the previous consonant joins the next word: دل اب read *di-lab*, `-=`{.wt}.

Arabic article
: In Arabic phrases the alif of ال is silent (فی الحال, *fil-hāl*).

Extra final short
: A line may end with one short syllable beyond the pattern. The handbook allows it in every metre but one, so the catalogue records it per metre.

Caesura
: Some metres have a caesura (`+`{.wt}); no word may straddle it, and a short syllable may be added there.

## Special metre groups

Hindi and zamzama
: Built on repeated feet in which a long syllable may be replaced by two shorts, so line length varies. Legacy handles them with small state machines.

Rubai
: A quatrain form with its own metre family. Classical sources list 24 rubai metres; legacy lists 12 (OQ-04). The four lines may use different rubai metres.

Free verse
: *Nazm-e azad* keeps one foot but not a fixed number of feet per line.

## Taqti, islah and the poem

Taqti’ ([تقطیع]{.ur})
: Split each word into syllables, assign weights, and find the metres the line fits, with feet aligned to syllables.

Islah ([اصلاح]{.ur})
: For a line that fits no metre, find the nearest metre, say which syllable of which word breaks it, and suggest what would fit.

Poem level
: All lines of a ghazal share one metre. If the other lines agree, a broken line should be diagnosed against that metre.

## Why this is hard for software {#sec-why-hard}

1. **Hidden vowels.** One spelling can have several readings; the legacy lexicon has 2,742 such spellings.
2. **Licences multiply readings.** Ten words with two or three readings each give thousands of combinations. Legacy enumerates them per metre, which is the main source of its cost.
3. **Unknown words.** Names and spelling variants are missing from any lexicon; their weights must be guessed.
4. **Noisy text.** Pasted text mixes Arabic and Urdu code points (ي/ی, ك/ک), invisible joiners and honorific marks.
5. **Errors are the use case.** Islah users submit lines that are wrong; the answer must locate the error, not just report "no match".

::: {.keybox title="Consequence for the design"}
Scansion is treated as decoding: each line becomes a lattice of possible weight sequences, every licence is a weighted edge, and the engine searches the lattice against all metres at once ([§@sec-engine-model]). Islah is the same search with edits allowed.
:::
