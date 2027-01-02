// SPDX-License-Identifier: GPL-2.0-only
// The review batches (WP-QA-06, ADR-029, #116): what the expert reads, and
// how each item maps back to the data. Checked against the data files and
// fixed strings, not against the builder's own output.
import { describe, expect, test } from "bun:test";
import { type Batch, list } from "../src/batch.ts";
import { broken, coverage, marked } from "../src/batches.ts";
import { table } from "../src/data.ts";
import { html } from "../src/render.ts";

/** What a reader sees: the text with tags and attributes removed. */
const text = (h: string) =>
  h
    .replace(/<[^>]*>/g, " ")
    .replace(
      /&(quot|amp|lt|gt);/g,
      (_, e: string) => ({ quot: '"', amp: "&", lt: "<", gt: ">" })[e] ?? e,
    )
    .replace(/\s+/g, " ")
    .trim();

const all: Batch[] = [coverage(), broken()];

describe("WP-QA-06: what the expert reads", () => {
  test("no English and no internal ID reaches an item", () => {
    for (const b of all)
      for (const it of b.items) {
        const seen = text(`${it.body} ${it.ask} ${Object.values(it.labels).join(" ")}`);
        expect(seen, `${b.id} ${it.code}`).not.toMatch(/[A-Za-z]/);
        expect(seen).not.toContain(it.ref.split(" ")[0] ?? "");
      }
  });

  test("the overview page names no internal ID; only Acrobat's name is Latin", () => {
    for (const b of all) {
      const page = text(html(b).split('<section class="page">')[1] ?? "");
      expect(page.replace("Adobe Acrobat Reader", "")).not.toMatch(/[A-Za-z]/);
    }
  });

  test("every item has its answer fields, and codes are unique in a batch", () => {
    for (const b of all) {
      const page = html(b);
      expect(new Set(b.items.map((i) => i.code)).size).toBe(b.items.length);
      for (const it of b.items) {
        const values = [
          ...page.matchAll(
            new RegExp(`data-field="${it.code}\\.answer"[^>]*data-value="(\\w+)"`, "g"),
          ),
        ].map((m) => m[1]);
        expect(values, it.code).toEqual(
          it.labels.confirm ? ["confirm", "correct", "unsure"] : ["correct", "unsure"],
        );
        expect(page).toContain(`data-field="${it.code}.fix"`);
        expect(page).toContain(`data-field="${it.code}.note"`);
      }
    }
  });

  test("the list maps each number to its code and data row", () => {
    const b = broken();
    const rows = list(b).trimEnd().split("\n");
    expect(rows[0]).toBe("code\tnumber\tref\tcandidate");
    expect(rows[1]).toBe("B-001\t1\tbroken:1\tbroken");
    expect(rows).toHaveLength(b.items.length + 1);
  });
});

describe("WP-QA-06: the broken-line batch", () => {
  test("marks the words one line has and the other lacks", () => {
    expect(marked("الف ب ج", "الف د ج")).toBe("الف <mark>ب</mark> ج");
    // A removed word is marked in the original; the broken line has nothing to mark.
    expect(marked("الف ب ج", "الف ج")).toBe("الف <mark>ب</mark> ج");
    expect(marked("الف ج", "الف ب ج")).toBe("الف ج");
    expect(marked("<ب>", "الف")).toBe("<mark>&lt;ب&gt;</mark>");
    // A word counts as kept only where it lines up with the other line,
    // so a repeated or moved word is marked too.
    expect(marked("الف ب الف", "الف ب")).toBe("الف ب <mark>الف</mark>");
    expect(marked("الف ب ب", "الف ب ج")).toBe("الف ب <mark>ب</mark>");
    expect(marked("الف ب", "ب الف")).not.toBe("الف ب");
  });

  test("asks about the sample rows, the broken line first and the original under it", () => {
    // Read here from the corpus, not through the builder.
    const corpus = new Map(table("data/corpus/broken.tsv").map((r) => [r["id"], r]));
    const verse = new Map(
      table("data/corpus/ghalib.tsv").map((r) => [`${r["poem"]}:${r["n"]}`, r["text"]]),
    );
    const b = broken();
    // The committed list of the batch names the same rows, in the same order.
    const listed = table("tools/review/batches/broken.tsv").map((r) => r["ref"] ?? "");
    expect(listed).toHaveLength(21);
    expect(b.items.map((i) => i.ref)).toEqual(listed);
    for (const it of b.items) {
      const row = corpus.get(it.ref);
      const [top, under] = it.body.split('<div class="small muted">');
      expect(text(top ?? "")).toBe(row?.["text"] ?? "");
      expect(text(under ?? "")).toBe(`اصل مصرع: ${verse.get(row?.["from"] ?? "")}`);
      expect(it.body).toContain("<mark>");
    }
  });
});

describe("WP-QA-06: the words batch", () => {
  test("covers exactly the rows added unreviewed, n:1 to n:96, once each", () => {
    const ids = coverage().items.flatMap((i) => i.ref.split(" "));
    expect(ids.toSorted()).toEqual(Array.from({ length: 96 }, (_, i) => `n:${i + 1}`).toSorted());
  });

  test("asks once per word, with the weight the sheet drafted", () => {
    const rows = table("data/lexicon/review/coverage.tsv");
    for (const it of coverage().items)
      for (const id of it.ref.split(" ")) {
        const row = rows.find((r) => r["note"]?.startsWith(`added as ${id},`));
        expect(row?.["vazn"], id).toBe(it.candidate);
      }
    const keys = coverage().items.map((i) => text(i.body).split(" ")[0]);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("WP-QA-06: syllables as taqti shows them", () => {
  /** The cells of a word's item: each syllable with its weight, in order. */
  const cells = (key: string) => {
    const it = coverage().items.find((i) => text(i.body).startsWith(`${key} `));
    return [...(it?.body ?? "").matchAll(/<span><b>(.*?)<\/b><i>(.*?)<\/i><\/span>/g)].map(
      (m) => `${m[1]}:${text(m[2] ?? "")}`,
    );
  };

  test("a syllable weighing 21 is split before its last letter", () => {
    expect(cells("خموش")).toEqual(["خَ:۱", "مو:۲", "ش:۱"]);
    expect(cells("نامور")).toEqual(["نا:۲", "م:۱", "وَر:۲"]);
    expect(cells("آگیا")).toEqual(["آ:۲", "گ:۱", "یا:۲"]);
    expect(cells("زار")).toEqual(["زا:۲", "ر:۱"]);
  });

  test("senses that differ only in a diacritic share their split, without it", () => {
    expect(cells("سہی")).toEqual(["س:۱", "ہی:۲"]);
    expect(cells("مردن")).toEqual(["مر:۲", "دن:۲"]);
  });

  test("every word in the batch shows its syllables", () => {
    for (const it of coverage().items) expect(it.body, it.code).toContain('class="syl"');
  });
});
