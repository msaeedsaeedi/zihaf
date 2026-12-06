"""Compare urdubahr (core engine, extracted) and Aruuz-Nigar on Ghalib, broken lines and prose.
Usage: python3 -I compare.py BENCH_DIR GHALIB_NIGAR.jsonl"""
import collections, json, statistics, sys

B, GN = sys.argv[1], sys.argv[2]
T = 5.0  # urdubahr's own display threshold for "fits"
DROP = {"سالم", "محذوف", "مقطوع", "مسکن", "مقصور", "مسبغ", "مذال", "ابتر"}


def load(p):
    try:
        return [json.loads(l) for l in open(p)]
    except FileNotFoundError:
        return []


def ub_fits(r):
    return {f[0] for f in (r.get('fits') or []) if f[1] <= T}


def ng_fits(r, family=False):
    ms = {e['meter'] for e in (r.get('exact') or [])}
    return {' '.join(w for w in m.split() if w not in DROP) for m in ms} if family else ms


def dominant(rows, fits):
    g = collections.defaultdict(list)
    for r in rows:
        g[r['ghazal']].append(fits(r))
    out = {}
    for k, fs in g.items():
        c = collections.Counter(m for f in fs for m in f)
        if c:
            out[k] = c.most_common(1)[0][0]
    return out


def pct(a, b):
    return f"{100 * a / b:.1f}% ({a}/{b})" if b else "–"


ubg, ngg = load(f'{B}/ub_ghalib.jsonl'), load(GN)
ub_dom, ng_dom = dominant(ubg, ub_fits), dominant(ngg, lambda r: ng_fits(r, True))
print('== Ghalib diwan')
for name, rows, fits, dom in [('urdubahr', ubg, ub_fits, ub_dom), ('Aruuz-Nigar', ngg, lambda r: ng_fits(r, True), ng_dom)]:
    ok = [r for r in rows if 'error' not in r]
    fit = sum(1 for r in ok if fits(r))
    indom = sum(1 for r in ok if dom.get(r['ghazal']) in fits(r))
    ms = [r['ms'] for r in rows]
    print(f"{name:12} lines {len(rows)}  errors {len(rows) - len(ok)}  fit {pct(fit, len(ok))}  in poem's metre {pct(indom, len(ok))}  "
          f"median {statistics.median(ms):.1f} ms  p95 {sorted(ms)[int(.95 * len(ms))]:.0f} ms")

meta = {g['id']: g['meta'] for g in json.load(open(f'{B}/broken.json'))}
ubb = {r['ghazal']: r for r in load(f'{B}/ub_broken.jsonl')}
ngb = {r['ghazal']: r for r in load(f'{B}/nigar_broken.jsonl')}
ubp = {r['ghazal']: r for r in load(f'{B}/ub_prose.jsonl')}
ngp = {r['ghazal']: r for r in load(f'{B}/nigar_prose.jsonl')}
both_b = [k for k in ngb if k in ubb]
both_p = [k for k in ngp if k in ubp]

print('\n== Broken lines (Ghalib lines with one word dropped, added or replaced)')
for name, rows, keys, fits, dom in [('urdubahr all', ubb, list(ubb), ub_fits, ub_dom), ('urdubahr', ubb, both_b, ub_fits, ub_dom),
                                     ('Aruuz-Nigar', ngb, both_b, lambda r: ng_fits(r, True), ng_dom)]:
    acc = sum(1 for k in keys if fits(rows[k]))
    own = sum(1 for k in keys if dom.get(meta[k]['src']) in fits(rows[k]))
    by = collections.Counter(meta[k]['op'] for k in keys if fits(rows[k]))
    print(f"{name:13} n={len(keys):4}  accepted in some metre {pct(acc, len(keys))}  in the poem's own metre {pct(own, len(keys))}  by op {dict(by)}")
hindi = sum(1 for k in ubb if (ubb[k].get('fits') or [[None, 99]])[0][0] == 'H' and ubb[k]['fits'][0][1] <= T)
print(f"urdubahr broken lines whose best fit is Hindi metre: {hindi}")

print('\n== Prose (sentences from large Urdu Wikipedia articles)')
for name, rows, keys, fits in [('urdubahr all', ubp, list(ubp), ub_fits), ('urdubahr', ubp, both_p, ub_fits), ('Aruuz-Nigar', ngp, both_p, lambda r: ng_fits(r))]:
    acc = [k for k in keys if fits(rows[k])]
    print(f"{name:13} n={len(keys):4}  accepted as verse {pct(len(acc), len(keys))}")
    if name == 'urdubahr all':
        c = collections.Counter(min(f[1:] for f in rows[k]['fits'])[0] if False else rows[k]['fits'][0][0] for k in acc)
        print('   best-fit metres of accepted prose:', c.most_common(6))
