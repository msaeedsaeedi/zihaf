"""Deterministic corruption of corpus lines: drop a word, add a word, or replace a word with one of a
different letter length. Usage: python3 -I make_broken.py CORPUS.json OUT.json N"""
import json, random, sys
rng = random.Random(20261205)
corpus = json.load(open(sys.argv[1])); n = int(sys.argv[3])
lines = [(g['id'], li, t) for g in corpus for li, t in enumerate(g['lines']) if 6 <= len(t.split()) <= 14 and '*' not in t]
vocab = sorted({w for _, _, t in lines for w in t.split() if w.isalpha()})
short = ['بھی', 'تو', 'ہی', 'نہ', 'اب', 'سب']
out = []
for gid, li, t in rng.sample(lines, n):
    w = t.split(); k = rng.randrange(len(w)); op = rng.choice(['drop', 'add', 'replace'])
    if op == 'drop': w2 = w[:k] + w[k+1:]
    elif op == 'add': w2 = w[:k] + [rng.choice(short + [rng.choice(vocab)])] + w[k:]
    else:
        cands = [v for v in rng.sample(vocab, 60) if abs(len(v) - len(w[k])) >= 2]
        w2 = w[:k] + [cands[0]] + w[k+1:]
    out.append({'src': gid, 'li': li, 'op': op, 'orig': t, 'text': ' '.join(w2)})
json.dump([{'id': f'broken-{i}', 'lines': [o['text']], 'meta': o} for i, o in enumerate(out)], open(sys.argv[2], 'w'), ensure_ascii=False)
print(len(out), {op: sum(o['op'] == op for o in out) for op in ['drop', 'add', 'replace']})
