"""R5 lexicon-side numbers: homographs, coverage and origin labels of the legacy Aruuz lexicon over a corpus.

Usage: python3 -I lexicon_stats.py LEXICON.db CORPUS.json
LEXICON.db is the SQLite copy of the legacy lexicon (tables mastertable, plurals, variations, exceptions).
"""
import collections, json, re, sqlite3, sys

db, corpus = sys.argv[1], sys.argv[2]
c = sqlite3.connect(db)
MARKS = re.compile("[ً-ْٰٖٔ٘]")
WORD = re.compile("[ء-غف-ْٰٹ-ۓٔ]+")


def bare(w):
    return re.sub(r"\s*\d+$", "", MARKS.sub("", w or "").strip())  # homographs are stored as "word 1", "word 2"


readings, origin = collections.defaultdict(set), collections.defaultdict(set)
for t in ["mastertable", "plurals", "variations", "exceptions"]:
    cols = [r[1] for r in c.execute(f"pragma table_info({t})")]
    for row in c.execute(f"select * from {t}"):
        d = dict(zip(cols, row)); w = bare(d["Word"])
        if not w:
            continue
        for k in ("Taqti", "Taqti2", "Taqti3"):
            if d.get(k):
                readings[w].add(d[k].strip())
        if t == "mastertable":
            origin[w].add((d.get("Language") or "").strip() or "(none)")
print("distinct spellings:", len(readings))
multi = sum(len(r) > 1 for r in readings.values())
print(f"spellings with >1 stored reading: {multi} ({multi / len(readings):.1%})")

toks = collections.Counter(bare(w) for g in json.load(open(corpus)) for l in g["lines"] for w in WORD.findall(l))
tot = sum(toks.values())
print(f"corpus tokens {tot}, types {len(toks)}")
print(f"tokens found in lexicon: {sum(n for w, n in toks.items() if w in readings) / tot:.1%};"
      f" types: {sum(w in readings for w in toks) / len(toks):.1%}")
print(f"tokens whose spelling has >1 stored reading: {sum(n for w, n in toks.items() if len(readings.get(w, ())) > 1) / tot:.1%}")
print("most frequent missing:", collections.Counter({w: n for w, n in toks.items() if w not in readings}).most_common(30))
cnt = collections.Counter()
for w, n in toks.items():
    s = origin.get(w)
    if not s:
        cnt["not in mastertable"] += n
    elif not (s - {"(none)"}):
        cnt["no origin label"] += n
    elif len(s - {"(none)"}) > 1:
        cnt["several origins"] += n
    else:
        cnt[next(iter(s - {"(none)"}))] += n
print("origin of tokens:", {k: f"{v / tot:.1%}" for k, v in cnt.most_common(10)})
