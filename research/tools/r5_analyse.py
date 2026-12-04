"""R5: how ambiguous is real verse, and is self-training feasible? Reads an engine's JSONL over a corpus.

Usage: python3 -I r5_analyse.py RESULTS.jsonl MISMATCHES_OUT.json [--family]
--family groups metre names into rough families: it drops the ending and first-foot words
(سالم، محذوف، مقطوع، مسکن، مقصور، مسبغ، مذال، ابتر), so that e.g. "رمل مثمن مخبون محذوف مقطوع" and
"رمل مثمن سالم مخبون محذوف" count as one metre. A crude stand-in for the families in note 12 (E6).
Lines that are editorial notes (variant readings: نسخۂ حمیدیہ etc.) are dropped.
"""
import collections, json, re, statistics, sys

FAMILY = "--family" in sys.argv
DROP = {"سالم", "محذوف", "مقطوع", "مسکن", "مقصور", "مسبغ", "مذال", "ابتر"}


def fam(m):
    return " ".join(w for w in m.split() if w not in DROP) if FAMILY else m


recs = [json.loads(l) for l in open(sys.argv[1])]
for r in recs:
    for e in r.get("exact", []):
        e["meter"] = fam(e["meter"])
recs = [r for r in recs if not re.search("نسخۂ|حمیدیہ|نسخہ", r["text"])]
by = collections.defaultdict(list)
for r in recs:
    by[r["ghazal"]].append(r)
N = len(recs)
print("lines", N, "poems", len(by), "engine errors", sum("error" in r for r in recs))
anyx = sum(bool(r.get("exact")) for r in recs)
print(f"lines with >=1 exact metre: {anyx / N:.1%}")
nm = [len({e['meter'] for e in r.get('exact', [])}) for r in recs if r.get("exact")]
print("metres per matched line: mean %.2f; lines with >1 metre %.1f%%" % (statistics.mean(nm), 100 * sum(x > 1 for x in nm) / len(nm)))
meth = collections.Counter(w["method"] for r in recs for w in r.get("words", []))
tot = sum(meth.values())
print("word assignment:", {k: f"{v / tot:.1%}" for k, v in meth.most_common()})
multi = sum(1 for r in recs for w in r.get("words", []) if len(w["codes"]) > 1)
print(f"tokens with >1 candidate code: {multi / tot:.1%}")

dom_lines = forced = clear = clear_lines = forced_clear = 0
margins, mism, dm = [], [], collections.Counter()
for g, rs in by.items():
    c = collections.Counter(m for r in rs for m in {e["meter"] for e in r.get("exact", [])})
    if not c:
        margins.append(0.0)
        continue
    (m1, n1), *rest = c.most_common(); n2 = rest[0][1] if rest else 0
    dm[m1] += 1
    share = n1 / len(rs); margins.append(share - n2 / len(rs))
    is_clear = share >= 0.8 and (n1 - n2) / len(rs) >= 0.3
    clear += is_clear
    for r in rs:
        paths = {"".join(e["taqti"]) for e in r.get("exact", []) if e["meter"] == m1}
        if paths:
            dom_lines += 1; forced += len(paths) == 1
            if is_clear:
                clear_lines += 1; forced_clear += len(paths) == 1
        else:
            mism.append((g, m1, r))
print(f"lines matching their poem's dominant metre: {dom_lines / N:.1%}")
print(f"  of those, exactly one reading under that metre: {forced / max(dom_lines, 1):.1%}")
print(f"poems with a clear dominant metre (>=80% of lines, margin >=30 points): {clear}/{len(by)}")
print(f"  matching lines in clear poems: {clear_lines}; with exactly one reading: {forced_clear / max(clear_lines, 1):.1%}")
print(f"median dominance margin: {statistics.median(margins):.2f}")
print("dominant metres (top 10):", dm.most_common(10))
ms = sorted(r["ms"] for r in recs)
print("ms per line: median %.0f, p95 %.0f" % (statistics.median(ms), ms[int(0.95 * len(ms))]))
feat = collections.Counter()
for g, m1, r in mism:
    t = r["text"]
    feat["any word from heuristics"] += any(w["method"] != "database" for w in r.get("words", []))
    feat["has ۂ or ۓ"] += bool(re.search("[ۂۓ]", t))
    feat["has takhallus mark ؔ"] += "ؔ" in t
    feat["has ataf و"] += " و " in t
    feat["no exact metre at all"] += not r.get("exact")
print(f"lines not matching the dominant metre: {len(mism)};", dict(feat))
json.dump([{"poem": g, "dominant": m1, "text": r["text"], "exact": sorted({e['meter'] for e in r.get('exact', [])}),
            "fuzzy": [(f["meter"], f["score"]) for f in r.get("fuzzy", [])[:3]]} for g, m1, r in mism],
          open(sys.argv[2], "w"), ensure_ascii=False, indent=0)
