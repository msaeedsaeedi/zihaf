// SPDX-License-Identifier: GPL-2.0-only
import { describe, expect, it } from "bun:test";
import { effectiveReading, prosodyRuleKey } from "../src/taqti/Panels.tsx";
import type { View } from "../src/taqti/view.ts";

describe("Sprint 1: WordPanel cross-word prosody fidelity", () => {
  it("uses scanned syllables and weights when a cross-word rule (R-CRW-010) splits a word", () => {
    const view = {
      text: "دلِ ناداں",
      result: {
        input: "دلِ ناداں",
        words: [
          {
            surface: "دلِ",
            key: "دل",
            confidence: "lexicon",
            readings: [{ weights: "=", syllables: ["دِل"], rules: [] }],
          },
        ],
      },
      taqti: {
        cols: [
          { need: "=", has: "=", edit: null, word: 0, letters: "دِ", foot: 0, joined: true },
          { need: "-", has: "-", edit: null, word: 0, letters: "لِ", foot: 0, joined: true },
        ],
        feet: [{ ur: "فاعلاتن", en: "faailaatun" }],
        words: [
          {
            word: 0,
            surface: "دلِ",
            cells: [
              {
                at: 0,
                weight: "=",
                flexible: false,
                foot: 0,
                letters: "دِ",
                joined: true,
                byRule: false,
                edit: null,
                needs: null,
              },
              {
                at: 1,
                weight: "-",
                flexible: false,
                foot: 0,
                letters: "لِ",
                joined: true,
                byRule: false,
                edit: null,
                needs: null,
              },
            ],
            rules: ["R-CRW-010"],
            reading: 0,
            readings: 1,
            guessed: false,
          },
        ],
      },
      zers: [],
      chosen: new Map(),
      breaks: [],
      doubts: new Set(),
      notes: [],
      fits: [],
      near: [],
      level: "fits",
      metreId: "khafif",
      hedged: false,
      reason: null,
    } as unknown as View;

    const eff = effectiveReading(view, 0, false);
    expect(eff.weights).toBe("=-");
    expect(eff.letters).toEqual(["دِ", "لِ"]);
  });

  it("maps internal engine rule IDs to human prosody label keys", () => {
    expect(prosodyRuleKey("R-CRW-010")).toBe("rule.izafat");
    expect(prosodyRuleKey("R-CRW-011")).toBe("rule.izafat");
    expect(prosodyRuleKey("R-CRW-012")).toBe("rule.izafatImplied");
    expect(prosodyRuleKey("R-CRW-013")).toBe("rule.doubledJoin");
    expect(prosodyRuleKey("R-CRW-020")).toBe("rule.ataf");
    expect(prosodyRuleKey("R-CRW-030")).toBe("rule.alifWasl");
    expect(prosodyRuleKey("R-CRW-040")).toBe("rule.arabicArticle");
    expect(prosodyRuleKey("R-WGT-020")).toBe("rule.flexFinal");
    expect(prosodyRuleKey("R-WGT-030")).toBe("rule.finalCluster");
    expect(prosodyRuleKey("R-WGT-050")).toBe("rule.noonGhunna");
    expect(prosodyRuleKey("R-WGT-070")).toBe("rule.tashdid");
    expect(prosodyRuleKey("R-WGT-080")).toBe("rule.glide");
    expect(prosodyRuleKey("R-LEX-010")).toBe("rule.diacritics");
    expect(prosodyRuleKey("R-LEX-020")).toBe("rule.derived");
    expect(prosodyRuleKey("R-LEX-025")).toBe("rule.derived");
    expect(prosodyRuleKey("R-LEX-026")).toBe("rule.derived");
    expect(prosodyRuleKey("R-LEX-030")).toBe("rule.compound");
    expect(prosodyRuleKey("R-LEX-040")).toBe("rule.spelling");
    expect(prosodyRuleKey("R-LEX-050")).toBe("rule.monosyllable");
    expect(prosodyRuleKey("R-LEX-060")).toBe("rule.alifFinal");
    expect(prosodyRuleKey("R-LEX-070")).toBe("rule.userWeight");
    expect(prosodyRuleKey("R-NRM-013")).toBe("rule.aspirateHe");
    expect(prosodyRuleKey("R-NRM-014")).toBe("rule.izafat");
    expect(prosodyRuleKey("R-NRM-016")).toBe("rule.izafat");
    expect(prosodyRuleKey("R-G2P-001")).toBe("rule.guessed");
    expect(prosodyRuleKey("R-UNKNOWN")).toBeNull();
  });
});
