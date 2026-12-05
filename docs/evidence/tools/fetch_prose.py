"""Natural Urdu prose: sentences from the full text of large Urdu Wikipedia articles (CC BY-SA; private evaluation).
Usage: python3 -I fetch_prose.py OUT.json N"""
import json, re, sys, time, urllib.parse, urllib.request, random
API = 'https://ur.wikipedia.org/w/api.php?'
TITLES = ['پاکستان','اردو','لاہور','کراچی','اسلام','مرزا غالب','محمد اقبال','قرآن','سائنس','ریاضی','کرکٹ','ہندوستان','دہلی',
 'مغلیہ سلطنت','تحریک پاکستان','محمد علی جناح','فلسفہ','طب','زراعت','موسم','دریائے سندھ','کشمیر','افغانستان','ایران','عربی زبان',
 'فارسی','انگریزی زبان','تاریخ','جغرافیہ','معاشیات','سیاسیات','کمپیوٹر','انٹرنیٹ','پانی','سورج','چاند','زمین','انسان','تعلیم','ادب']
URDU = re.compile(r'^[؀-ۿ ]+$'); out, seen = [], set()
for t in TITLES:
    q = dict(action='query', format='json', prop='extracts', explaintext=1, titles=t, redirects=1)
    req = urllib.request.Request(API + urllib.parse.urlencode(q), headers={'User-Agent': 'research-script/0.1'})
    try: pages = json.load(urllib.request.urlopen(req, timeout=30))['query']['pages']
    except Exception as e: print('err', t, e); continue
    text = ' '.join(p.get('extract', '') for p in pages.values())
    text = re.sub(r'\([^)]*\)', ' ', text)
    n0 = len(out)
    for s in re.split(r'[۔؟!\n]', text):
        s = re.sub(r'[«»"\'“”،؛:]', ' ', s); s = re.sub(r'\s+', ' ', s).strip()
        if URDU.match(s) and 6 <= len(s.split()) <= 14 and s not in seen:
            seen.add(s); out.append((t, s))
    print(t, len(out) - n0, flush=True); time.sleep(0.3)
random.Random(7).shuffle(out); out = out[:int(sys.argv[2])]
json.dump([{'id': f'prose-{i}', 'lines': [s], 'src': t} for i, (t, s) in enumerate(out)], open(sys.argv[1], 'w'), ensure_ascii=False)
print('saved', len(out))
