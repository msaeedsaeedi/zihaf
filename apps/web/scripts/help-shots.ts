// SPDX-License-Identifier: GPL-2.0-only
// Takes the How to use page's screenshots (WP-OPS-03) from the built site:
// `bun run --cwd apps/web shots`, after `bun run build`; then build again, so
// that the page has them. Needs Chrome (CHROME= to choose one). Each is taken
// at a phone's width in both languages and themes, and written to public/help/
// with its size in src/pages/help-shots.json.
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { launch } from "@zihaf/data/cdp";
import { openPage, type Page } from "../perf/run.ts";
import { serve } from "../perf/serve.ts";
import { show } from "../perf/ui.ts";
import { LANGUAGES } from "../src/i18n/messages.ts";
import { BROKEN, SHER, type Shot, SHOTS, shotFile } from "../src/pages/help-example.ts";
import { LANG_KEY, THEME_KEY } from "../src/prefs.ts";

const ROOT = join(import.meta.dir, "..");
const WIDTH = 390;
/** Pixels to a CSS pixel: sharp on a phone, and still small. */
const SCALE = 2;
const QUALITY = 80;

interface How {
  readonly lines: readonly string[];
  readonly mode: "live" | "check";
  /** Run in the page before it is taken. */
  readonly press?: string;
  /** The first and last thing in the picture; from the top of the page if no first. */
  readonly from?: string;
  readonly to: string;
}
const HOW: Readonly<Record<Shot, How>> = {
  taqti: { lines: SHER, mode: "check", to: ".btn.solid" },
  fits: { lines: SHER, mode: "live", to: ".misra:nth-child(2)" },
  broken: { lines: BROKEN, mode: "live", from: ".misra:nth-child(2)", to: ".misra:nth-child(2)" },
  report: {
    lines: BROKEN,
    mode: "live",
    press: `document.querySelector(".misra:nth-child(2) .sign").click()`,
    from: ".misra:nth-child(2)",
    to: ".misra:nth-child(2)",
  },
};

const edge = (page: Page, of: string, side: "top" | "bottom"): Promise<number> =>
  page.eval<number>(`(() => {
    const e = document.querySelector(${JSON.stringify(of)});
    if (!e) throw new Error(${JSON.stringify(`nothing at ${of}`)});
    return e.getBoundingClientRect().${side} + scrollY;
  })()`);

const served = await serve(join(ROOT, "dist"));
const cdp = await launch();
const sizes: Record<string, Record<string, [number, number]>> = {};
try {
  await mkdir(join(ROOT, "public", "help"), { recursive: true });
  for (const shot of SHOTS) {
    const how = HOW[shot];
    const taken = await Promise.all(
      LANGUAGES.flatMap((lang) =>
        (["light", "dark"] as const).map(async (theme) => {
          const page = await openPage(cdp, how.lines);
          await cdp.send(
            "Page.addScriptToEvaluateOnNewDocument",
            {
              source: `localStorage.setItem("${LANG_KEY}","${lang}");localStorage.setItem("${THEME_KEY}","${theme}")`,
            },
            page.session,
          );
          const lines = how.mode === "live" ? how.lines.length : 0;
          await show(cdp, page, `${served.url}/?mode=${how.mode}`, WIDTH, lines);
          await cdp.send(
            "Emulation.setDeviceMetricsOverride",
            { width: WIDTH, height: 844, deviceScaleFactor: SCALE, mobile: true },
            page.session,
          );
          await page.eval("document.fonts.ready.then(() => true)");
          if (how.press) await page.eval(how.press);
          await Bun.sleep(700);
          const top = how.from ? Math.floor(await edge(page, how.from, "top")) - 8 : 0;
          const height = Math.ceil(await edge(page, how.to, "bottom")) + 16 - top;
          const { data } = (await cdp.send(
            "Page.captureScreenshot",
            {
              format: "webp",
              quality: QUALITY,
              clip: { x: 0, y: top, width: WIDTH, height, scale: 1 },
            },
            page.session,
          )) as { data: string };
          await writeFile(
            join(ROOT, "public", shotFile(shot, lang, theme)),
            Buffer.from(data, "base64"),
          );
          await page.close();
          return [`${lang}-${theme}`, [WIDTH, height]] as const;
        }),
      ),
    );
    sizes[shot] = Object.fromEntries(taken.map(([k, [w, h]]) => [k, [w, h]]));
  }
  await writeFile(
    join(ROOT, "src", "pages", "help-shots.json"),
    `${JSON.stringify(sizes, null, 2)}\n`,
  );
  console.log(`${SHOTS.length * 4} screenshots in public/help/`);
} finally {
  await cdp.close();
  served.stop();
}
