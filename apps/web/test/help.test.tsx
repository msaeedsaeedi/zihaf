// SPDX-License-Identifier: GPL-2.0-only
// The How to use page (WP-OPS-03): what it says of its example is what the
// engine finds, its labels are the site's own, and its screenshots are there
// for both languages and themes, outside the first visit and the offline copy.
import { beforeAll, describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { createEngine, type Engine } from "@zihaf/engine";
import { renderToString } from "react-dom/server";
import { metreModule } from "../integrations/metre-feet.ts";
import { shellBuild } from "../integrations/service-worker.ts";
import { loadArtefacts } from "../src/engine/loader.ts";
import { messages } from "../src/i18n/messages.ts";
import { catalogueDir, loadMetres } from "../src/metres/catalogue.ts";
import { Help, HELP } from "../src/pages/Help.tsx";
import { BAHR, BROKEN, FOOT, RIGHT, SAYS, SHER, SHOTS, WRONG } from "../src/pages/help-example.ts";
import { brokenText, wordTexts } from "../src/taqti/faults.ts";
import { Start } from "../src/taqti/Start.tsx";
import { type Catalogue, lineView, needsIslah, poemView } from "../src/taqti/view.ts";
import { BASE, fakeSite } from "./engine-fakes.ts";

const PUBLIC = join(import.meta.dir, "..", "public");
const html = renderToString(<Help />);
const words = HELP.flatMap((s) => [...(s.heading ? [s.heading] : []), ...s.paras.flat()]);
const en = words.map((w) => w.en).join("");
const ur = words.map((w) => w.ur).join("");

let engine: Engine;
let cat: Catalogue;
beforeAll(async () => {
  const site = await fakeSite();
  engine = createEngine((await loadArtefacts(BASE, { fetch: site.fetch })).artefacts);
  cat = {
    metres: new Map(engine.metres().map((m) => [m.id, m])),
    ...metreModule(loadMetres(catalogueDir())),
  };
});

const nothing = (): void => {};
const start = (): string =>
  renderToString(
    <Start onMode={nothing} onTry={nothing} recent={[]} onOpen={nothing} onForget={nothing} />,
  );

/** A poem's lines as the editor ends up showing them. */
function show(lines: readonly string[]) {
  const r = engine.scanPoem([...lines]);
  const poem = poemView(r, null, cat);
  const none = new Map<number, number>();
  return {
    metre: poem.metreId,
    views: lines.map((_, i) =>
      lineView(
        r,
        i,
        poem,
        cat,
        none,
        needsIslah(r, i, poem, none) ? engine.islah([...lines], i, {}) : undefined,
      ),
    ),
  };
}

describe("WP-OPS-03 the example is what the engine finds", () => {
  test("both misras fit the bahr it names, in four feet of one short and three long", () => {
    const { metre, views } = show(SHER);
    expect(metre).toBe(BAHR.id);
    for (const line of SHER)
      expect(engine.scanLine(line).matches.map((m) => m.metreId)).toContain(BAHR.id);
    for (const v of views) {
      expect(v?.breaks).toEqual([]);
      expect(v?.taqti?.cols.map((c) => c.need).join("")).toBe(FOOT.weights.repeat(4));
      expect(v?.taqti?.cols.map((c) => c.has).join("")).toBe(FOOT.weights.repeat(4));
    }
  });

  test("one word changed breaks the second misra only, at that word, in the words quoted", () => {
    expect(BROKEN[1]).not.toBe(SHER[1]);
    expect(BROKEN[1].replace(WRONG, RIGHT)).toBe(SHER[1]);
    const { metre, views } = show(BROKEN);
    expect(metre).toBe(BAHR.id);
    expect(views[0]?.breaks).toEqual([]);
    const v = views[1];
    if (!v) throw new Error("no view");
    for (const lang of ["ur", "en"] as const) {
      const said = [...wordTexts(v, (k) => messages[lang][k], lang).values()];
      expect(said).toEqual([SAYS[lang]]);
    }
  });
});

describe("FR-UI-01 a verdict that is a guess", () => {
  test("reads as one sentence in each language", () => {
    const say = (lang: "ur" | "en", hedged = true) => brokenText(hedged, (k) => messages[lang][k]);
    expect(say("en")).toBe("Perhaps does not fit");
    expect(say("ur")).toBe("شاید وزن میں نہیں");
    expect(say("en", false)).toBe("Does not fit");
  });
});

describe("WP-OPS-03 the page", () => {
  test("has its parts, in this order", () => {
    expect(HELP.map((s) => s.id)).toEqual(["ways", "example", "signs", "broken", "report"]);
  });

  test("no Urdu word in the English runs into a number, which would swap their places", () => {
    for (const w of words) expect(w.en).not.toMatch(/[\u0600-\u06ff][^a-z]*[0-9]/iu);
  });

  test("names each control by the site's own label", () => {
    for (const k of [
      "mode.live",
      "mode.check",
      "draft.run",
      "tools.menu",
      "tools.key",
      "do.report",
      "do.accept",
    ] as const) {
      expect(ur).toContain(messages.ur[k]);
      expect(en).toContain(messages.en[k]);
    }
  });

  test("claims no repairs, explanations, accuracy figure, API or MCP", () => {
    expect(`${en}${ur}`).not.toMatch(/[%٪]|percent|فیصد/iu);
    expect(en).not.toMatch(/accura|repair|explain|explanation|\bAPI\b|\bMCP\b/iu);
  });

  test("the start screen links to it", () => {
    expect(start()).toContain('href="/help/"');
  });
});

describe("WP-OPS-03 QR-06 the screenshots", () => {
  const imgs = [...html.matchAll(/<img\b[^>]*>/gu)].map((m) => m[0]);
  const attr = (img: string, name: string) => new RegExp(` ${name}="([^"]*)"`, "u").exec(img)?.[1];

  test("each is there in both languages and themes, described in its language, and sized", () => {
    expect(imgs.length).toBe(SHOTS.length * 4);
    for (const img of imgs) {
      const src = attr(img, "src") ?? "";
      expect(src).toMatch(/^\/help\/[a-z]+-(ur|en)-(light|dark)\.webp$/u);
      expect(existsSync(join(PUBLIC, src))).toBe(true);
      expect((attr(img, "alt") ?? "").length).toBeGreaterThan(20);
      const lang = /-(ur|en)-/u.exec(src)?.[1];
      expect(attr(img, "lang")).toBe(lang);
      expect(/[a-z]/iu.test(attr(img, "alt") ?? "")).toBe(lang === "en");
      expect(Number(attr(img, "width"))).toBeGreaterThan(300);
      expect(Number(attr(img, "height"))).toBeGreaterThan(50);
    }
  });

  test("a hidden one is not fetched: all are lazy", () => {
    for (const img of imgs) expect(attr(img, "loading")).toBe("lazy");
  });

  test("none is in the offline copy or on the start screen, and together they are small", async () => {
    const bytes = new Uint8Array();
    const files = imgs.map((i) => ({ path: (attr(i, "src") ?? "").slice(1), bytes }));
    expect(shellBuild([...files, { path: "help/index.html", bytes }]).precache).toEqual(["/help/"]);
    expect(start()).not.toContain(".webp");
    // What one reader fetches: one language, one theme.
    for (const v of ["ur-light", "ur-dark", "en-light", "en-dark"]) {
      let sum = 0;
      for (const s of SHOTS) sum += Bun.file(join(PUBLIC, "help", `${s}-${v}.webp`)).size;
      expect(sum).toBeGreaterThan(0);
      expect(sum).toBeLessThan(200 * 1024);
    }
  });
});
