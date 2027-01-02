// SPDX-License-Identifier: GPL-2.0-only
// Corpora (WP-DAT-05; §7 "Corpora"): Wikisource parsing, the split, the
// broken-line generator, the corpus lint (L-30–L-35) and the committed files.

import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import {
  carryChecked,
  cleanLine,
  corrupt,
  type CorpusFiles,
  lineHash,
  lineKey,
  lintCorpus,
  mulberry32,
  parseDiwanPage,
  parsePoemPage,
  readTable,
  splitOf,
  TEST_SHARE,
} from "../src/corpus/index.ts";

const ROOT = join(import.meta.dir, "..", "..", "..");
const CORPUS = join(ROOT, "data", "corpus");

describe("Wikisource text", () => {
  test("cleanLine removes markup and collapses spaces", () => {
    expect(cleanLine("  نقش  فریادی <br/> ہے‏ [[a|کس]] '''کی'''&nbsp;")).toBe("نقش فریادی ہے کس کی");
  });

  test("cleanLine removes tatweel, and a mark after it joins the letter (#119)", () => {
    // ghalib:34:80:2 and ghalib:36:100:1 as typed on Wikisource.
    expect(cleanLine("تکلـّف بـر طـرف")).toBe("تکلّف بر طرف");
    expect(cleanLine("بـہ نالہ فراہــم کـر")).toBe("بہ نالہ فراہم کر");
    expect(cleanLine("ـ")).toBe("");
  });

  const diwan = [
    "{{Header",
    "|title=[[دیوان غالب]]",
    "|author =مرزا اسد اللہ خان غالب}}",
    "== ۱۲۔ ==",
    "جز قیس اور کوئی نہ آیا بروئے کار <br>",
    "صحرا، مگر، بہ تنگئ چشمِ حُسود تھا",
    "ق",
    "۔۔۔۔۔۔۔۔۔",
    "* نسخۂ حمیدیہ میں یوں ہے",
    // An editor's note naming the manuscripts in the plural (ghalib:40:235, #119).
    "اصل نسخوں میں آزمایش ہے لیکن ہم نے موجودہ املا کو ترجیح دے کر آزمائش لکھا ہے۔",
    "آشفتگی نے نقشِ سویدا کیا درست <br",
    "ظاہر ہوا کہ داغ کا سرمایہ دود تھا<ref>ایک حاشیہ کی بات</ref>",
    "“ اختتامِ حصہِ غزلیات “",
    "== 13 ==",
    "صرف ایک ہی سطر یہاں ہے اب",
    "== ردیف ==",
    "یہ سطر بھی ہے اور یہ بھی",
    "اور یہ دوسری سطر بھی ہے",
  ].join("\n");

  test("a diwan page gives numbered sections of verse lines", () => {
    expect(parseDiwanPage(diwan)).toEqual([
      {
        section: "12",
        lines: [
          "جز قیس اور کوئی نہ آیا بروئے کار",
          "صحرا، مگر، بہ تنگئ چشمِ حُسود تھا",
          "آشفتگی نے نقشِ سویدا کیا درست",
          "ظاہر ہوا کہ داغ کا سرمایہ دود تھا",
        ],
      },
    ]);
  });

  test("a poem page gives its author and every poem block", () => {
    const page = [
      "{{header",
      " | title = آ جائیں",
      " | author     = میر تقی میر",
      "}}",
      '<poem align="right">',
      "آ جائیں ہم نظر جو کوئی دم بہت ہے یاں",
      "",
      "غزل",
      "</poem>",
      "<poem>مہلت ہمیں بسان شرر کم بہت ہے یاں</poem>",
    ].join("\n");
    expect(parsePoemPage(page)).toEqual({
      author: "میر تقی میر",
      lines: ["آ جائیں ہم نظر جو کوئی دم بہت ہے یاں", "مہلت ہمیں بسان شرر کم بہت ہے یاں"],
    });
  });

  test("a page without verse gives nothing", () => {
    expect(parsePoemPage("{{header | author = میر تقی میر}}\nنثر کا ایک پیراگراف یہاں ہے")).toBe(
      undefined,
    );
    expect(parsePoemPage("<poem>\nغزل\n</poem>")).toBe(undefined);
    expect(parseDiwanPage("کوئی سرخی نہیں اور کوئی سطر")).toEqual([]);
    // Three Urdu words is the least a line of verse has; two is a heading.
    expect(parsePoemPage("<poem>\nدیوانِ غالب\nردیف الف ب\n</poem>")?.lines).toEqual(["ردیف الف ب"]);
  });

  // دیوان غالب/غزلیات/ردیف ے, revision 142, lines 121–167: ghazal 163 is
  // pasted into the last couplet of 167, heading and all.
  test("a heading glued to a verse drops the interrupted section and the repeat", () => {
    const page = [
      "== 163 ==",
      "بساطِ عجز میں تھا ایک دل یک قطرہ خوں وہ بھی <br>",
      "سو رہتا ہے بہ اندازِ چکیدن سر نگوں وہ بھی",
      "== 167 ==",
      "قسم کھائی ہے اس کافر نے کاغذ کے جلانے کی <br>",
      "لپٹنا پرنیاں میں شعلۂ آتش کا آساں ہے",
      "لکد کوبِ حوادث کا تحمّل کر\u2009== 163 ==\u00a0",
      "بساطِ عجز میں تھا ایک دل یک قطرہ خوں وہ بھی <br>",
      "سو رہتا ہے بہ اندازِ چکیدن سر نگوں وہ بھی",
      " نہیں سکتی <br>",
      "مری طاقت کہ ضامن تھی بتوں کے ناز اٹھانے کی",
      "== 168 ==",
      "ہماری سادگی تھی التفاتِ ناز پر مرنا <br>",
      "ترا آنا نہ تھا ظالم مگر تمہید جانے کی",
    ].join("\n");
    expect(parseDiwanPage(page).map((s) => [s.section, s.lines.length])).toEqual([
      ["163", 2],
      ["168", 2],
    ]);
  });

  test("a repeated section number keeps the first section only", () => {
    const page =
      "== 5 ==\nایک دو تین چار <br>\nپانچ چھ سات آٹھ\n== 5 ==\nنو دس گیارہ بارہ <br>\nتیرہ چودہ پندرہ سولہ";
    expect(parseDiwanPage(page)).toEqual([
      { section: "5", lines: ["ایک دو تین چار", "پانچ چھ سات آٹھ"] },
    ]);
  });

  test("a footnote mark inside a line becomes a space; a note line is dropped", () => {
    const page = [
      "<poem>",
      "کہ اندازِ بخوں غلطیدنِ*بسمل پسند آیا",
      "جانا* کہ اک بزرگ ہمیں ہم سفر ملے",
      "* نسخۂ مہر میں یوں ہے",
      "نوٹ: غلام رسول مہر کو اس پر شک ہے کہ یہ غزل غالب کی نہیں",
      "</poem>",
    ].join("\n");
    expect(parsePoemPage(page)?.lines).toEqual([
      "کہ اندازِ بخوں غلطیدنِ بسمل پسند آیا",
      "جانا کہ اک بزرگ ہمیں ہم سفر ملے",
    ]);
  });

  test("a heading line of three words is dropped, a verse beginning غزل is kept", () => {
    const page = "<poem>\nغزل (مطلع ثانی)\nقطعہ مطلع ثالث\nغزل کہی ہے میں نے ابھی\n</poem>";
    expect(parsePoemPage(page)?.lines).toEqual(["غزل کہی ہے میں نے ابھی"]);
  });
});

describe("split", () => {
  test("lineHash is SHA-256 of the line key (checked with sha256sum)", () => {
    expect(lineHash(" a  b ")).toBe(
      "c8687a08aa5d6ed2044328fa6a697ab8e96dc34291e8c2034ae8c38e6fcc6d65",
    );
    expect(lineKey("é  x")).toBe("é x");
  });

  test("a poem's part comes from the salted hash of its ID", () => {
    // sha256("zihaf-split-1\0ghalib:29:1") starts 2053bcfe, below 0.3 × 2^32.
    expect(splitOf("ghalib:29:1")).toBe("test");
    // The boundary: 0x4ccccccc < 0.3 × 2^32 = 1288490188.8 ≤ 0x4ccccccd.
    expect(0x4ccccccc < TEST_SHARE * 2 ** 32).toBe(true);
    expect(0x4ccccccd < TEST_SHARE * 2 ** 32).toBe(false);
  });

  test("about 30% of poems are held out", () => {
    const ids = Array.from({ length: 20_000 }, (_, i) => `poem:${i}`);
    const share = ids.filter((id) => splitOf(id) === "test").length / ids.length;
    expect(share).toBeGreaterThan(0.29);
    expect(share).toBeLessThan(0.31);
  });
});

describe("broken lines", () => {
  test("mulberry32 matches the reference implementation", () => {
    // Values from bryc's published mulberry32 (run under Node).
    const r = mulberry32(1);
    expect([r(), r(), r()]).toEqual([0.6270739405881613, 0.002735721180215478, 0.5274470399599522]);
    expect(mulberry32(20261208)()).toBe(0.542741094250232);
  });

  const lines = Array.from({ length: 40 }, (_, i) => ({
    id: `p:${i + 1}`,
    text: ["دل", "نادان", "تجھے", "ہوا", "کیا", "ہے", "آخر", "اس", "درد", "کی", "دوا"]
      .slice(0, 4 + (i % 8))
      .join(" "),
  }));

  test("each corruption changes exactly one word", () => {
    const out = corrupt(lines, 30, 7);
    expect(out.length).toBe(30);
    for (const c of out) {
      const from = lines.find((l) => l.id === c.from)?.text.split(" ") ?? [];
      const to = c.text.split(" ");
      expect(from.length).toBeGreaterThanOrEqual(6);
      expect(from.length).toBeLessThanOrEqual(14);
      if (c.op === "drop") expect(to.length).toBe(from.length - 1);
      if (c.op === "add") expect(to.length).toBe(from.length + 1);
      if (c.op === "replace") {
        expect(to.length).toBe(from.length);
        const k = to.findIndex((w, i) => w !== from[i]);
        expect(Math.abs((to[k] ?? "").length - (from[k] ?? "").length)).toBeGreaterThanOrEqual(2);
      }
    }
    expect(new Set(out.map((c) => c.op))).toEqual(new Set(["drop", "add", "replace"]));
  });

  test("corruptions are distinct lines, the same for a seed and different across seeds", () => {
    const a = corrupt(lines, 25, 7);
    expect(new Set(a.map((c) => c.from)).size).toBe(25);
    expect(corrupt(lines, 25, 7)).toEqual(a);
    expect(corrupt(lines, 25, 8)).not.toEqual(a);
  });

  test("a verdict follows its broken line when a rebuild renumbers the rows", () => {
    const old = [
      { id: "broken:1", from: "ghalib:1:1:1", text: "ایک دو تین", checked: "" },
      {
        id: "broken:2",
        from: "ghalib:1:1:2",
        text: "چار پانچ چھ",
        checked: "broken (maintainer, 2026-12-10)",
      },
    ];
    const fresh = [
      { from: "ghalib:1:1:3", text: "سات آٹھ نو" },
      { from: "ghalib:1:1:2", text: "چار پانچ چھ" },
      { from: "ghalib:1:1:2", text: "چار پانچ سات" },
    ];
    expect(carryChecked(old, fresh)).toEqual(["", "broken (maintainer, 2026-12-10)", ""]);
  });

  test("asking for more lines than qualify gives every qualifying line once", () => {
    // Lines with 6–11 words: i % 8 ≥ 2, so 30 of the 40.
    expect(corrupt(lines, 1000, 1).length).toBe(30);
    expect(corrupt([], 5, 1)).toEqual([]);
  });

  test("only lines of 6 to 14 words are corrupted: 5 and 15 are not", () => {
    const words = (k: number): string =>
      Array.from({ length: k }, (_, i) => ["دل", "ہوا", "درد", "دوا"][i % 4]).join(" ");
    const edge = [5, 6, 14, 15].map((k) => ({ id: `w:${k}`, text: words(k) }));
    expect(new Set(corrupt(edge, 10, 3).map((c) => c.from))).toEqual(new Set(["w:6", "w:14"]));
  });

  test("an added word is a short filler or a word of the lines, and both happen", () => {
    const short = new Set(["بھی", "تو", "ہی", "نہ", "اب", "سب"]);
    const vocab = new Set(lines.flatMap((l) => l.text.split(" ")));
    const added: string[] = [];
    for (let seed = 1; seed <= 40; seed++)
      for (const c of corrupt(lines, 30, seed).filter((x) => x.op === "add")) {
        const from = lines.find((l) => l.id === c.from)?.text.split(" ") ?? [];
        const to = c.text.split(" ");
        const k = to.findIndex((w, i) => w !== from[i]);
        added.push(to[k] ?? "");
      }
    expect(added.every((w) => short.has(w) || vocab.has(w))).toBe(true);
    expect(added.some((w) => short.has(w))).toBe(true);
    expect(added.some((w) => !short.has(w))).toBe(true);
  });
});

/** The first poem IDs of the form `<prefix><k>` that fall in each part. */
function poemIn(part: "dev" | "test", prefix: string): string {
  for (let k = 0; ; k++) if (splitOf(`${prefix}${k}`) === part) return `${prefix}${k}`;
}

describe("corpus lint", () => {
  const dp = poemIn("dev", "ghalib:1:");
  const tp = poemIn("test", "ghalib:1:");
  const v1 = "دل ہی تو ہے نہ سنگ و خشت درد سے بھر نہ آئے کیوں";
  const v2 = "روئیں گے ہم ہزار بار کوئی ہمیں ستائے کیوں";
  const t1 = "یہ نہ تھی ہماری قسمت کہ وصال یار ہوتا";
  const good: CorpusFiles = {
    sources:
      "source\ttitle\trevision\tlicence\nws:1\tدیوان غالب/1\t10\tCC BY-SA 4.0\nws:2\tآ جائیں\t20\tCC BY-SA 4.0\n",
    ghalib: `poem\tn\ttext\tsource\n${dp}\t1\t${v1}\tws:1\n${dp}\t2\t${v2}\tws:1\n`,
    differential:
      "poem\tn\tpoet\ttext\tsource\nmir:2\t1\tmir\tآ جائیں ہم نظر جو کوئی دم بہت ہے یاں\tws:2\n",
    spotCheck:
      "id\tgroup\ttext\tmetre\tsource\nC01\tclean\tنقش فریادی ہے کس کی شوخیِ تحریر کا\t\tGhalib\n",
    broken: `id\ttext\tfrom\top\tchecked\nbroken:1\tدل ہی تو ہے نہ سنگ و خشت درد سے بھر نہ آئے\t${dp}:1\tdrop\t\n`,
    testGhalib: `poem\tn\ttext\tsource\n${tp}\t1\t${t1}\tws:1\n`,
    testHashes: `${lineHash(t1)}\n`,
    corrections: `line\tkind\twikisource\tcorrected\tsource\tchecked\n${dp}:2\tword\tروئیں گے ہم ہزار بار ہمیں ستائے کیوں\t${v2}\thttps://franpritchett.com/00ghalib/x.html\t\n`,
  };
  const rules = (f: Partial<CorpusFiles>): string[] =>
    lintCorpus({ ...good, ...f }).map((i) => i.rule);

  test("a consistent corpus has no findings", () => {
    expect(lintCorpus(good)).toEqual([]);
  });

  test("L-30: a wrong header or column count", () => {
    expect(rules({ sources: good.sources.replace("licence", "license") })).toContain("L-30");
    expect(rules({ differential: `${good.differential}mir:2\t2\tmir\tws:2\n` })).toContain("L-30");
    expect(rules({ broken: good.broken.replace("drop\t\n", "\t\n") })).toContain("L-30");
  });

  test("L-31: lines out of order and duplicate IDs", () => {
    // The renumbered line also loses its correction.
    expect(rules({ ghalib: good.ghalib.replace(`${dp}\t2`, `${dp}\t3`) })).toEqual([
      "L-31",
      "L-36",
    ]);
    expect(rules({ spotCheck: `${good.spotCheck}C01\tclean\tایک دو تین چار\t\t\n` })).toEqual([
      "L-31",
    ]);
  });

  test("L-32: an unknown source, an uncited source, an unpinned page", () => {
    expect(rules({ differential: good.differential.replace("\tws:2", "\tws:3") })).toEqual([
      "L-32",
      "L-32",
    ]);
    expect(rules({ sources: `${good.sources}ws:9\tx\t90\tCC BY-SA 4.0\n` })).toEqual(["L-32"]);
    expect(rules({ sources: good.sources.replace("\t20\t", "\tlatest\t") })).toEqual(["L-32"]);
  });

  test("L-33: a poem in the wrong part, or in both", () => {
    const swap = (s: string): string =>
      s.replaceAll(dp, "TMP").replaceAll(tp, dp).replaceAll("TMP", tp);
    const r = rules({
      ghalib: swap(good.ghalib),
      broken: swap(good.broken),
      testGhalib: swap(good.testGhalib),
    });
    expect(r.filter((x) => x === "L-33").length).toBe(2);
    expect(rules({ testGhalib: `${good.testGhalib}${dp}\t1\t${t1}\tws:1\n` })).toContain("L-33");
    // A poem kept in development for a spot-check line, and also held out.
    const both = rules({
      ghalib: `${good.ghalib}${tp}\t1\tنقش فریادی ہے کس کی شوخیِ تحریر کا\tws:1\n`,
    });
    expect(both).toEqual(["L-33"]);
  });

  test("L-33: a test-part poem may stay in development for a spot-check line", () => {
    const r = rules({
      ghalib: `poem\tn\ttext\tsource\n${tp}\t1\tنقش فریادی ہے کس کی شوخیِ تحریر کا\tws:1\n${dp}\t1\t${v1}\tws:1\n${dp}\t2\t${v2}\tws:1\n`,
      testGhalib: "poem\tn\ttext\tsource\n",
      testHashes: "",
    });
    expect(r).toEqual([]);
  });

  test("L-34: a stale hash list, and a held-out line anywhere else", () => {
    expect(rules({ testHashes: `${lineHash(v1)}\n` })).toContain("L-34");
    expect(rules({ testHashes: "" })).toEqual(["L-34"]);
    const leak = rules({
      differential: `${good.differential}mir:2\t2\tmir\t${t1}\tws:2\n`,
    });
    expect(leak).toEqual(["L-34"]);
    expect(rules({ broken: good.broken.replace(/\tدل[^\t]*\t/u, `\t${t1}\t`) })).toEqual(["L-34"]);
  });

  test("L-36: a correction not applied, for no development line, or for a held-out line (#119)", () => {
    // The corpus not rebuilt after the table changed.
    expect(rules({ corrections: good.corrections.replace(`\t${v2}\t`, "\tاور کچھ\t") })).toEqual([
      "L-36",
    ]);
    expect(rules({ corrections: good.corrections.replace(`${dp}:2`, `${dp}:7`) })).toEqual([
      "L-36",
    ]);
    // Held-out lines stay as typed (eval protocol §2.2).
    expect(
      rules({ corrections: good.corrections.replace(`${dp}:2`, `${tp}:1`).replace(v2, t1) }),
    ).toContain("L-36");
    expect(rules({ corrections: good.corrections.replace("\tword\t", "\tvariant\t") })).toEqual([
      "L-36",
    ]);
    expect(rules({ corrections: good.corrections.replace("\tword\t", "\t\t") })).toEqual(["L-30"]);
  });

  test("L-35: a broken line from nowhere, unchanged, or with an unknown op", () => {
    expect(rules({ broken: good.broken.replace(`${dp}:1`, `${dp}:9`) })).toEqual(["L-35"]);
    expect(rules({ broken: good.broken.replace(/\tدل[^\t]*\t/u, `\t${v1}\t`) })).toEqual(["L-35"]);
    expect(rules({ broken: good.broken.replace("\tdrop\t", "\tswap\t") })).toEqual(["L-35"]);
  });

  test("L-35: a checked cell is a verdict with who and when, or empty", () => {
    const checked = (c: string): string[] =>
      rules({ broken: good.broken.replace("\tdrop\t", `\tdrop\t${c}`) });
    for (const c of ["broken", "scans", "unsure"])
      expect(checked(`${c} (maintainer, 2027-01-02)`), c).toEqual([]);
    expect(checked("unsure (maintainer, 2027-01-02): a note (with brackets)")).toEqual([]);
    for (const c of [
      "scans",
      "scnas (maintainer, 2027-01-02)",
      " scans (maintainer, 2027-01-02)",
      "scans (2027-01-02)",
      "scans (maintainer, 2 January)",
      "scans (maintainer, 2027-01-02) a note",
    ])
      expect(checked(c), c).toEqual(["L-35"]);
  });
});

describe("committed corpora", () => {
  const read = (p: string): string => readFileSync(join(CORPUS, p), "utf8");

  // The lint itself runs on these files in CI (bun run lint:data); a test
  // here would read the held-out part, which tests must not (§7).

  test("the differential set has 10–20k lines (§7)", () => {
    const n = readTable("differential", read("differential.tsv"), "differential.tsv").length;
    expect(n).toBeGreaterThanOrEqual(10_000);
    expect(n).toBeLessThanOrEqual(20_000);
  });

  test("only the fetch script and the data lint open the held-out files (§7)", () => {
    // Built from parts so this file does not match itself.
    // A path to them, as one string or as join() parts; built from pieces so
    // this file does not match itself.
    const q = "[\"'`]";
    const pattern = new RegExp(
      `${q}(?:data/corpus/)?test/(?:ghalib\\.tsv|hashes\\.txt)${q}|${q}test${q},\\s*${q}(?:ghalib\\.tsv|hashes\\.txt)${q}`,
      "u",
    );
    const allowed = new Set([
      "tools/corpus/scripts/fetch-corpus.ts",
      "packages/data/scripts/lint-data.ts",
      "packages/data/src/corpus/lint.ts",
      // The lint's golden checks (L-37), shared with the golden import: the hash list only (ADR-040).
      "packages/data/scripts/golden-context.ts",
    ]);
    const hits: string[] = [];
    const walk = (dir: string): void => {
      for (const name of readdirSync(dir)) {
        if (name === "node_modules" || name === "dist" || name.startsWith(".")) continue;
        const p = join(dir, name);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(ts|js|mjs|sh|py)$/u.test(name) && pattern.test(readFileSync(p, "utf8")))
          hits.push(relative(ROOT, p));
      }
    };
    for (const d of ["packages", "apps", "tools"]) walk(join(ROOT, d));
    expect(hits.filter((h) => !allowed.has(h))).toEqual([]);
    expect(hits.sort()).toEqual([...allowed].sort());
  });
});
