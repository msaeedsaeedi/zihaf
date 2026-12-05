"""Score an engine's JSONL output on the R4 test set at metre-family level.

Usage: python3 -I r4_score.py docs/evidence/r4-testset.json OUT.jsonl
A result counts as the expected metre when its name starts with the expected name
(e.g. "... محذوف مقطوع" counts for "... محذوف"); any Hindi metre counts for "بحرِ ہندی".
"""
import collections, json, sys

ts = {x["id"]: x for x in json.load(open(sys.argv[1]))}


def same(exp, got):
    got = got.replace("ّ", "")
    if exp.startswith("بحرِ ہندی"):
        return "ہندی" in got
    return got.startswith(exp.replace("ّ", ""))


res = collections.defaultdict(list)
for l in open(sys.argv[2]):
    r = json.loads(l); t = ts[r["ghazal"]]; cat = t["cat"].split("-")[0]; exp = t["meter"]
    ex = {e["meter"] for e in r.get("exact", [])}; fz = r.get("fuzzy", [])
    best = min([f["score"] for f in fz], default=None)
    top = [f["meter"] for f in fz if f["score"] == best]
    tie = f" tie={len(set(top))}" if len(set(top)) > 1 else ""
    if cat in ("clean", "tricky", "noise"):
        v = "exact-correct" if any(same(exp, m) for m in ex) else (
            "wrong-metre-accepted" if ex else ("nearest-correct" + tie if any(same(exp, m) for m in top) else "missed"))
    elif cat == "broken":
        if ex:
            v = "accepted (" + ("same metre" if any(same(exp, m) for m in ex) else "other metre") + ")"
        else:
            v = ("nearest-correct" if any(same(exp, m) for m in top) else "nearest-wrong") + tie
    else:
        v = "rejected" if not ex else "accepted-non-verse"
    res[cat].append((t["id"], v, round(r.get("ms", 0))))
for c, l in res.items():
    print(c, dict(collections.Counter(v.split(" tie")[0] for _, v, _ in l)))
    for i, v, ms in l:
        print(f"   {i} {v} ({ms} ms)")
