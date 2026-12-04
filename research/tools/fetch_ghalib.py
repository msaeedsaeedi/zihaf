"""Download Ghalib's Urdu ghazals from Urdu Wikisource and split them into poems and lines.

Usage: python3 -I fetch_ghalib.py OUT_DIR
Writes OUT_DIR/ghalib_raw.json (wikitext per page) and OUT_DIR/ghalib.json ([{id, lines}]).
The text is public domain; Wikisource typing errors are kept on purpose.
"""
import json, os, re, sys, time, urllib.error, urllib.parse, urllib.request

API = "https://ur.wikisource.org/w/api.php?"


def q(**k):
    k["format"] = "json"
    req = urllib.request.Request(API + urllib.parse.urlencode(k), headers={"User-Agent": "research-script/0.1"})
    for attempt in range(6):
        try:
            time.sleep(1.5)
            return json.load(urllib.request.urlopen(req))
        except urllib.error.HTTPError as e:
            if e.code != 429:
                raise
            time.sleep(10 * (attempt + 1))
    raise RuntimeError("rate limited")


def fetch():
    pages = [p["title"] for p in q(action="query", list="allpages", apprefix="دیوان غالب/غزلیات/", aplimit=500)["query"]["allpages"]]
    return {t: q(action="parse", page=t, prop="wikitext")["parse"]["wikitext"]["*"] for t in pages}


def parse(raw):
    ghazals = []
    for title, w in raw.items():
        w = re.sub(r"\{\{Header.*?\}\}", "", w, flags=re.S)
        parts = re.split(r"^==\s*(.+?)\s*==\s*$", w, flags=re.M)
        for i in range(1, len(parts), 2):
            body = re.sub(r"<[^>]+>", "\n", parts[i + 1])
            body = re.sub(r"\[\[[^\]]*\]\]", "", body)
            lines = [l.strip() for l in body.split("\n")]
            lines = [l for l in lines if l and re.search(r"[؀-ۿ]", l) and not l.startswith(("{", "|", "[", "="))]
            # Drop editorial footnotes (variant readings), which start with * or name a manuscript (نسخہ / نسخۂ).
            lines = [l for l in lines if not l.lstrip().startswith("*") and not re.search("نسخ[ہۂ]", l)]
            if len(lines) >= 2:
                ghazals.append({"id": f'{title.split("/")[-1]}#{parts[i]}', "lines": lines})
    return ghazals


if __name__ == "__main__":
    out = sys.argv[1]
    raw_path = os.path.join(out, "ghalib_raw.json")
    if os.path.exists(raw_path):
        raw = json.load(open(raw_path))
    else:
        raw = fetch()
        json.dump(raw, open(raw_path, "w"), ensure_ascii=False)
    g = parse(raw)
    json.dump(g, open(os.path.join(out, "ghalib.json"), "w"), ensure_ascii=False, indent=0)
    print(len(g), "poems", sum(len(x["lines"]) for x in g), "lines")
