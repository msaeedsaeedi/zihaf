"""urdubahr: genuine Ghalib lines accepted vs broken and prose accepted, as the cost threshold changes (with and without Hindi metre)."""
import json, sys
B = sys.argv[1]
L = lambda p: [json.loads(l) for l in open(f'{B}/{p}')]
g, b, p = L('ub_ghalib.jsonl'), L('ub_broken.jsonl'), L('ub_prose.jsonl')
def best(r, hindi):
    c = [f[1] for f in (r.get('fits') or []) if hindi or f[0] != 'H']
    return min(c) if c else 99
print('threshold | Ghalib accepted | broken accepted | prose accepted   (with Hindi / without Hindi)')
for T in [0, 0.5, 1, 2, 3, 4, 5]:
    row = []
    for h in (True, False):
        row.append(tuple(100 * sum(best(r, h) <= T for r in s) / len(s) for s in (g, b, p)))
    print(f"{T:>4} | " + '   ||   '.join(f"{a:5.1f}% {c:5.1f}% {d:5.1f}%" for a, c, d in row))
print(len(g), len(b), len(p))
