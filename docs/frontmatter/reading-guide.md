# How to read this document {.unnumbered}

| You are | Read first | Then |
|------------------------------------------|--------------------------------------------|----------------------------------------------------------------------|
| New to the project | [Ch. @sec-intro], -@sec-architecture | [Ch. @sec-primer] if Urdu prosody is new |
| Prosody scholar | [Ch. @sec-primer]; [§@sec-engine-model], [§@sec-rulefamilies]; the question sheet `docs/evidence/expert-questions.md` | [Ch. @sec-verification] |
| Engine contributor | [Ch. @sec-engine], -@sec-data | [App. @sec-schema], -@sec-formats, -@sec-unicode |
| Web or API contributor | [Ch. @sec-architecture], -@sec-interfaces, -@sec-runtime | [App. @sec-app-interfaces] |
| Data contributor | [Ch. @sec-data] | [App. @sec-formats]; [Ch. @sec-standards] |
| Checking a claim | [App. @sec-evidence] and `docs/evidence/` | [App. @sec-refs] |
| Planning the work | [Ch. @sec-requirements], -@sec-wbs, -@sec-risks | [App. @sec-trace] |
| Research or evaluation | [Ch. @sec-research], -@sec-verification | [App. @sec-evidence] |

## Conventions {.unnumbered}

Weight notation
: As in the legacy engine: `=`{.wt} long syllable, `-`{.wt} short, `x`{.wt} flexible. In metre patterns `/`{.wt} separates feet and `+`{.wt} marks a caesura, e.g. `=-==/=-==/=-==/=-=`{.wt}.

Urdu text
: Verse in Nastaliq ([نقش فریادی]{.ur}); analysis such as syllable splits in Naskh (دَر·یا).

Priority
: [Must]{.badge}, [Should]{.badge}, [Could]{.badge} for v1; [Later]{.badge} for planned follow-ups.

Normative words
: *must*, *should* and *may* follow RFC 2119 in requirements, rules and standards.

::: {.notebox title="Scope of this document"}
This document covers *what* is built and *why*. Exact contracts (result schema, file formats, endpoints) are in the reference appendices -@sec-schema–-@sec-app-interfaces, and the code repository will be the reference for implementation detail. Scheduling lives in the project tracker; [Chapter @sec-wbs] gives work packages and dependencies but no dates.
:::
