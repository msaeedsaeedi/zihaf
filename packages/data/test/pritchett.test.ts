// SPDX-License-Identifier: GPL-2.0-only
// Pritchett's Ghalib metres, the corpus's labels (ADR-033): page parsers, the
// romanized/Urdu matching and the committed data/corpus/pritchett-ghalib.tsv.

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { readMetres } from "../src/catalogue/index.ts";
import {
  compareText,
  matchEntry,
  parseGhazalPage,
  parseIndexPage,
  parseMetreChart,
  parseVerses,
  readMetreLabels,
  readTable,
  romanSkeleton,
  similarity,
  textSkeleton,
  urduSkeleton,
} from "../src/corpus/index.ts";

const ROOT = join(import.meta.dir, "..", "..", "..");
const CORPUS = join(ROOT, "data", "corpus");

// The divan's first verse in both scripts, as her index and Wikisource give it.
const ROMAN = [
  "naqsh faryaadii hai kis kii sho;xii-e ta;hriir kaa",
  "kaa;Gazii hai pairahan har paikar-e ta.sviir kaa",
];
const URDU = ["نقش فریادی ہےکس کی شوخئ تحریر کا", "کاغذی ہے پیرہن ہر پیکر تصویر کا"];

describe("skeletons", () => {
  test("a romanized line and its Urdu script give the same consonants", () => {
    // Worked by hand: n q sh | f r d | h | k s | k | sh kh | t h r (r r as one) | k.
    expect(romanSkeleton(ROMAN[0] ?? "")).toBe("nqSfrdhkskSXthrk");
    expect(urduSkeleton(URDU[0] ?? "")).toBe("nqSfrdhkskSXthrk");
  });
  test("aspirated letters keep their h, and ;x and kh stay apart", () => {
    expect(romanSkeleton("khaa ;xaak")).toBe("khXk");
    expect(urduSkeleton("کھا خاک")).toBe("khXk");
  });
  test("zh is ژ, and tā marbūṭa reads t", () => {
    expect(romanSkeleton("mizhgaa;N")).toBe(urduSkeleton("مژگاں"));
    expect(romanSkeleton("ra;hmat")).toBe(urduSkeleton("رحمة"));
  });
  test("ch and sh are single letters; ain and hamza vanish; a geminate is one letter", () => {
    expect(romanSkeleton("chashm-e mudda((aa ko))ii")).toBe("CSmdk");
    expect(urduSkeleton("چشم مدعا کوئی")).toBe("CSmdk");
  });
});

describe("similarity", () => {
  test("exact values", () => {
    expect(similarity("abc", "abc")).toBe(1);
    expect(similarity("abc", "abd")).toBeCloseTo(2 / 3, 10);
    expect(similarity("kitten", "sitting")).toBeCloseTo(1 - 3 / 7, 10);
    expect(similarity("abc", "")).toBe(0);
  });
});

const INDEX = `<strong>{<a
href="001/index_001.html">001</a>}</strong> <em class="urdu">naqsh faryaadii hai
            kis kii sho;xii-e ta;hriir kaa<br />
            kaa;Gazii hai pairahan har paikar-e ta.sviir kaa</em>
            <hr />
            <strong>{<a
href="002/index_002.html">002</a>}</strong> <em class="urdu">second &amp; line<br/>third</em>`;

describe("page parsers", () => {
  test("index entries: number and the two lines, whitespace and entities cleaned", () => {
    expect(parseIndexPage(INDEX)).toEqual([
      { ghazal: 1, first: ROMAN[0] ?? "", second: ROMAN[1] ?? "" },
      { ghazal: 2, first: "second & line", second: "third" },
    ]);
  });
  test("an entry split across two <em> elements still parses", () => {
    const html = `{<a href="024/index_024.html">024</a>} </strong><em class="urdu">pa))e na;zr-e
      tu;hfah </em> <em class="urdu">naa-rasaa))ii kaa<br />bah ;xuu;N</em> <hr />`;
    expect(parseIndexPage(html)).toEqual([
      { ghazal: 24, first: "pa))e na;zr-e tu;hfah naa-rasaa))ii kaa", second: "bah ;xuu;N" },
    ]);
  });
  test("an entry without a line break, or with three lines, is an error", () => {
    expect(() =>
      parseIndexPage(`{<a href="009/index_009.html">009</a>} <em>a<br/>b<br/>c</em><hr>`),
    ).toThrow("ghazal 009");
    expect(() =>
      parseIndexPage(
        `{<a href="009/index_009.html">009</a>}</strong> <em class="urdu">one line</em>`,
      ),
    ).toThrow("ghazal 009");
  });
  test("ghazal page: metre code and Arshi number; no code is an error", () => {
    const html = `<h2>5 divan verses; composed 1816; Arshi #12</h2> <a href="x">meter: G17</a>`;
    expect(parseGhazalPage(html)).toEqual({ code: "G17", arshi: "12" });
    expect(parseGhazalPage(`<a>meter: G3</a>`)).toEqual({ code: "G3", arshi: "" });
    expect(() => parseGhazalPage("<h2>Arshi #1</h2>")).toThrow("no metre code");
  });
  test("metre chart: patterns in catalogue notation, // as +, prose rows skipped", () => {
    const html = `<tr><td>G1</td><td width="599">= - = = / = - = = / = - =</td><td><br></td></tr>
      <tr><td valign="top">G4<br /></td><td valign="top">= - = / - = = = // = - = / - = = =<br /></td></tr>
      <tr><td valign="top">G20<br /></td><td valign="top">Mir's 'Hindi meter'<br /></td></tr>`;
    expect([...parseMetreChart(html)]).toEqual([
      ["G1", "=-==/=-==/=-="],
      ["G4", "=-=/-===+=-=/-==="],
    ]);
  });
});

// Shapes of her ghazal pages: a plain heading (001), a path through the
// parent folder (097), a verse she marks as left out of the divan (1,6x), a
// bracketed heading quoting another ghazal's verse after a comment with a
// link (008 quotes 2,1), a verse whose paragraph she left unclosed (093),
// and an href without quotes (004, 006).
const GHAZAL = `<div class="verse-entry">
<h3 class="verse-number">{<a href="1_01.html">1,1</a>}</h3>
<p class="verse-text">
  <em class="urdu">naqsh faryaadii hai kis kii sho;xii-e ta;hriir kaa</em>
  <br />
    <em class="urdu">kaa;Ga;zii hai pairahan har paikar-e ta.sviir kaa</em></p>
</div>
<div class="verse-entry">
  <h3 class="verse-number">{<a href="../097/97_02.html">97,2</a>}</h3>
  <p class="verse-text"> <em class="urdu">kab se huu;N kyaa bataa))uu;N jahaan-e
    ;xaraab me;N<br />
    shab'haa-e hijr ko bhii rakhuu;N gar ;hisaab me;N</em></p>
</div>
<div class="verse-entry">
  <h3 class="verse-number">[<a href="../002/2_01.html">2,1</a>]</h3>
  <p class="comment"> in Arshi the verse is a <a href="../apparatus/terms_index.html#fard">fard</a>.</p>
  <p class="verse-text"> <em class="urdu">jaraa;hat tu;hfah<br />mubaarak baad asad</em></p>
</div>
<div class="verse-entry">
<h3 class="verse-number">{<a href=1_06x.html>1,6x</a>}</h3>
<p class="verse-text">
  <em class="urdu">;xisht pusht-e dast-e ((ajz<br />
  pur hu))aa hai sail se</em><em class="urdu"></em></p>
</div>
<div class="verse-entry">
  <h3 class="verse-number">{<a href="../093/93_01.html">93,1</a>}</h3>
  <p class="verse-text"> <em class="urdu">mat mardumak-e diidah me;N<br />
    hai;N jam((a suvaidaa-e dil</em>
  </div>
  <div class="barrier"><h3 class="diamonds"><img src="x.gif" /></h3>`;

describe("ghazal verses", () => {
  test("every {G,V} verse, with its two lines; bracketed quotations skipped", () => {
    expect(parseVerses(GHAZAL)).toEqual([
      {
        verse: 1,
        unpublished: false,
        lines: [ROMAN[0] ?? "", "kaa;Ga;zii hai pairahan har paikar-e ta.sviir kaa"],
      },
      {
        verse: 2,
        unpublished: false,
        lines: [
          "kab se huu;N kyaa bataa))uu;N jahaan-e ;xaraab me;N",
          "shab'haa-e hijr ko bhii rakhuu;N gar ;hisaab me;N",
        ],
      },
      {
        verse: 6,
        unpublished: true,
        lines: [";xisht pusht-e dast-e ((ajz", "pur hu))aa hai sail se"],
      },
      {
        verse: 1,
        unpublished: false,
        lines: ["mat mardumak-e diidah me;N", "hai;N jam((a suvaidaa-e dil"],
      },
    ]);
  });
  test("a {G,V} heading that does not parse is an error, not a lost verse", () => {
    expect(() =>
      parseVerses(
        `${GHAZAL}<h3 class="verse-number">{<a href="/00ghalib/005/5_03.html">5,3</a>}</h3>`,
      ),
    ).toThrow("headings");
  });
  test("a verse without two lines, or a page without verses, is an error", () => {
    expect(() =>
      parseVerses(
        `<h3 class="verse-number">{<a href="5_03.html">5,3</a>}</h3><p class="verse-text">one</p>`,
      ),
    ).toThrow("verse 03");
    expect(() => parseVerses("<h2>Ghazal 5</h2>")).toThrow("no verses");
  });
});

describe("comparing text", () => {
  test("a word's final h is dropped on both sides, so spellings of a final vowel agree", () => {
    // tamaashaa / تماشہ, gilah / گلا, bah ruu-e / بروئے.
    expect(textSkeleton("tamaashaa kar", "roman")).toBe(textSkeleton("تماشہ کر", "urdu"));
    expect(textSkeleton("kaa gilah", "roman")).toBe(textSkeleton("کا گلا", "urdu"));
    expect(textSkeleton("bah ruu-e kaar", "roman")).toBe(textSkeleton("بروئے کار", "urdu"));
    // Exact: ت م ش ک ر, the final h of tamaashah gone.
    expect(textSkeleton("تماشہ کر", "urdu")).toBe("tmSkr");
  });
  test("a wrong letter, a missing word and a missing space still differ", () => {
    const her = "nahii;N hai za;xm ko))ii ba;xye ke dar-;xvur mire tan me;N";
    expect(textSkeleton("نہیں ہے زخم کوئی بخیے کے درخور مرے تن میں", "urdu")).toBe(
      textSkeleton(her, "roman"),
    );
    expect(textSkeleton("نہیں ہے رخم کوئی بخیے کے درخور مرے تن میں", "urdu")).not.toBe(
      textSkeleton(her, "roman"),
    );
    // ہےکس: one word, so ہے keeps its h.
    expect(textSkeleton("ہےکس", "urdu")).not.toBe(textSkeleton("hai kis", "roman"));
  });
  test("each of our lines beside her closest line, wherever it is in the ghazal", () => {
    const verses = parseVerses(GHAZAL);
    const out = compareText(
      [
        "شب ہائے ہجر کو بھی رکھوں گر حساب میں",
        "نقش فریادی ہےکس کی شوخئ تحریر کا",
        "دل ناداں تجھے ہوا کیا ہے",
      ],
      verses,
    );
    expect(out.map((m) => m.at).slice(0, 2)).toEqual(["2.2", "1.1"]);
    expect(out[0]?.score).toBe(1);
    expect(out[1]?.score).toBeLessThan(1);
    expect(out[1]?.score).toBeGreaterThan(0.9);
    expect(out[2]?.score).toBeLessThan(0.5);
    expect(compareText(["x"], [])).toEqual([{ ours: "x", hers: "", at: "", score: 0 }]);
  });
});

describe("matching", () => {
  const entry = { ghazal: 1, first: ROMAN[0] ?? "", second: ROMAN[1] ?? "" };
  const decoy = ["دل ناداں تجھے ہوا کیا ہے", "آخر اس درد کی دوا کیا ہے"];
  test("the poem with the verse wins, even when the verse is not its first", () => {
    const m = matchEntry(
      entry,
      new Map([
        ["d", decoy],
        ["p", ["ایک اور مصرع یہاں", ...URDU]],
      ]),
    );
    expect(m?.poem).toBe("p");
    expect(m?.score).toBe(1);
  });
  test("words in another order still match (ghazal 200 in Wikisource)", () => {
    const e = {
      ghazal: 200,
      first: "kyuu;N nah ho ma;hv-e ta;Gaaful chashm-e butaa;N kyuu;N nah ho",
      second: "ya((nii us biimaar ko na:z:zaare se parhez hai",
    };
    const wikisource = [
      "کیوں نہ ہو چشمِ بُتاں محوِ تغافل ، کیوں نہ ہو؟",
      "یعنی اس بیمار کو نظارے سے پرہیز ہے",
    ];
    expect(
      matchEntry(
        e,
        new Map([
          ["d", decoy],
          ["w", wikisource],
        ]),
      )?.poem,
    ).toBe("w");
  });
  test("two poems with the same verse: no match, since neither leads", () => {
    expect(
      matchEntry(
        entry,
        new Map([
          ["a", URDU],
          ["b", URDU],
        ]),
      ),
    ).toBeNull();
  });
  test("no poem close enough: no match", () => {
    expect(matchEntry(entry, new Map([["d", decoy]]))).toBeNull();
  });
});

describe("ADR-033: metre labels", () => {
  const head = "ghazal\tmetre\tpoem";
  test("a matched ghazal labels its poem; an unmatched one labels nothing", () => {
    expect([...readMetreLabels(`${head}\n1\ta\tp:1\n2\tb\t\n3\ta\tp:3\n`)]).toEqual([
      ["p:1", "a"],
      ["p:3", "a"],
    ]);
  });
  test("a matched poem without a metre, or labelled twice, is an error", () => {
    expect(() => readMetreLabels(`${head}\n1\t\tp:1\n`)).toThrow("p:1 is matched but has no");
    expect(() => readMetreLabels(`${head}\n1\ta\tp:1\n2\ta\tp:1\n`)).toThrow("p:1 is labelled");
    expect(() => readMetreLabels("ghazal\tpoem\n1\tp:1\n")).toThrow("metre column");
  });
});

describe("committed pritchett-ghalib.tsv", () => {
  const text = readFileSync(join(CORPUS, "pritchett-ghalib.tsv"), "utf8");
  const [head, ...lines] = text.trimEnd().split("\n");
  const rows = lines.map((l) => l.split("\t"));
  const ids = new Set(
    readMetres(readFileSync(join(ROOT, "data", "catalogue", "metres.tsv"), "utf8")).map(
      (m) => m.id,
    ),
  );
  const poems = new Set(
    readTable("ghalib", readFileSync(join(CORPUS, "ghalib.tsv"), "utf8"), "ghalib.tsv").map(
      (r) => r.poem,
    ),
  );

  test("header and one row per ghazal, 1 to 234", () => {
    expect(head).toBe("ghazal\tcode\tmetre\tarshi\tfirst_line\tpoem\tscore\turl");
    expect(rows.map((r) => Number(r[0]))).toEqual(Array.from({ length: 234 }, (_, i) => i + 1));
    for (const r of rows) expect(r).toHaveLength(8);
  });
  test("codes are G1 to G23; every metre is a catalogue ID", () => {
    for (const r of rows) {
      expect(r[1]).toMatch(/^G([1-9]|1\d|2[0-3])$/u);
      if (r[2] !== "") expect(ids.has(r[2] ?? "")).toBe(true);
    }
  });
  test("one catalogue metre per code: no code maps to two metres", () => {
    const byCode = new Map<string, Set<string>>();
    for (const r of rows)
      byCode.set(r[1] ?? "", (byCode.get(r[1] ?? "") ?? new Set()).add(r[2] ?? ""));
    for (const [code, set] of byCode) expect([code, set.size]).toEqual([code, 1]);
  });
  test("matched poems are development poems, each matched once, with a score", () => {
    const matched = rows.filter((r) => r[5] !== "");
    expect(new Set(matched.map((r) => r[5])).size).toBe(matched.length);
    for (const r of matched) {
      expect(poems.has(r[5] ?? "")).toBe(true);
      expect(Number(r[6])).toBeGreaterThanOrEqual(0.8);
    }
  });
  test("C-08: 168 of the 200 development poems are labelled; the rest have no label", () => {
    const labels = readMetreLabels(text);
    expect([labels.size, poems.size]).toEqual([168, 200]);
    // Her ghazals 139 (G1) and 163 (G13).
    expect(labels.get("ghalib:40:170")).toBe("ramal-musamman-mahzuf");
    expect(labels.get("ghalib:40:194")).toBe("hazaj-musamman-akhrab-makfuf-mahzuf");
  });
  test("the divan's first ghazal is Wikisource's first poem; ghazal 200 matches despite word order", () => {
    expect(rows[0]?.[5]).toBe("ghalib:29:1");
    expect(rows[199]?.[5]).toBe("ghalib:40:231");
  });
});
