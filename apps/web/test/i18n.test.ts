// SPDX-License-Identifier: GPL-2.0-only
// FR-UI-01: both languages complete, numbers in the UI language's digits.
import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import { Glob } from "bun";
import {
  DIRECTION,
  formatNumber,
  LANGUAGES,
  messages,
  pickLanguage,
} from "../src/i18n/messages.ts";

const SRC = join(import.meta.dir, "..", "src");
const ARABIC_SCRIPT = /[؀-ۿ]/;

describe("FR-UI-01 messages", () => {
  test("both languages have the same keys, none empty", () => {
    const ur = Object.keys(messages.ur).sort();
    expect(Object.keys(messages.en).sort()).toEqual(ur);
    for (const l of LANGUAGES)
      for (const k of ur) expect(messages[l][k as keyof typeof messages.ur].trim()).not.toBe("");
  });

  test("Urdu strings are in Urdu script; English strings are not, except the switch", () => {
    for (const [k, v] of Object.entries(messages.ur)) {
      if (k === "lang.switch") expect(v).toBe("English");
      else expect(v).toMatch(ARABIC_SCRIPT);
    }
    for (const [k, v] of Object.entries(messages.en)) {
      if (k === "lang.switch") expect(v).toBe("اردو");
      else expect(v).not.toMatch(ARABIC_SCRIPT);
    }
  });

  test("every message is used, by name or by its group", async () => {
    const files = await Array.fromAsync(new Glob("**/*.{ts,tsx}").scan(SRC));
    const code = (
      await Promise.all(
        files.filter((f) => f !== "i18n/messages.ts").map((f) => Bun.file(join(SRC, f)).text()),
      )
    ).join("\n");
    const groups = [...code.matchAll(/`([a-zA-Z.]+\.)\$\{/g)].map((m) => m[1] ?? "?");
    const unused = Object.keys(messages.ur).filter(
      (k) => !code.includes(`"${k}"`) && !groups.some((g) => k.startsWith(g)),
    );
    expect(groups.length).toBeGreaterThan(0);
    expect(unused).toEqual([]);
  });

  test("Urdu is right to left, English left to right", () => {
    expect(DIRECTION).toEqual({ ur: "rtl", en: "ltr" });
  });
});

describe("FR-UI-01 language choice", () => {
  test("a stored language the site has is kept", () => {
    expect(pickLanguage("en")).toBe("en");
    expect(pickLanguage("ur")).toBe("ur");
  });

  test("anything else falls back to Urdu", () => {
    for (const v of [null, undefined, "", "EN", "en-GB", "fa", " en"])
      expect(pickLanguage(v)).toBe("ur");
  });
});

describe("§10 numbers in the UI language's digits", () => {
  test("Urdu uses Extended Arabic-Indic digits", () => {
    expect(formatNumber(0, "ur")).toBe("۰");
    expect(formatNumber(1234567890, "ur")).toBe("۱۲۳۴۵۶۷۸۹۰");
    expect(formatNumber(-3.5, "ur")).toBe("-۳.۵");
  });

  test("English keeps ASCII digits", () => {
    expect(formatNumber(1234567890, "en")).toBe("1234567890");
  });
});
