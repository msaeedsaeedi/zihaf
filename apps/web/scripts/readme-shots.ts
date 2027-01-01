// SPDX-License-Identifier: GPL-2.0-only
// Takes the README's two pictures (docs/images/) from the built site:
// `bun run --cwd apps/web readme-shots`, after `bun run build`. Needs Chrome
// (CHROME= to choose one). Not run in CI: run it again when the writing page
// changes its look.
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { launch } from "@zihaf/data/cdp";
import { openPage } from "../perf/run.ts";
import { serve } from "../perf/serve.ts";
import { show } from "../perf/ui.ts";
import { LANG_KEY, THEME_KEY } from "../src/prefs.ts";

const ROOT = join(import.meta.dir, "..");
const SHER = [
  "ہزاروں خواہشیں ایسی کہ ہر خواہش پہ دم نکلے",
  "بہت نکلے مرے ارمان لیکن پھر بھی کم نکلے",
];
const WIDTH = 730;
const HEIGHT = 681;
/** Around the page: its border, and room for the shadow. */
const FRAME = { x: 20, top: 12, bottom: 28 } as const;
const SCALE = 2;
const THEMES = { light: "#d5dcd9", dark: "#39423f" } as const;

const served = await serve(join(ROOT, "dist"));
const cdp = await launch();
try {
  for (const [theme, border] of Object.entries(THEMES)) {
    const page = await openPage(cdp, SHER);
    const send = (method: string, params: Record<string, unknown>) =>
      cdp.send(method, params, page.session);
    const size = (width: number, height: number) =>
      send("Emulation.setDeviceMetricsOverride", {
        width,
        height,
        deviceScaleFactor: SCALE,
        mobile: false,
      });
    const take = async (): Promise<string> =>
      ((await send("Page.captureScreenshot", { format: "png" })) as { data: string }).data;
    await send("Page.addScriptToEvaluateOnNewDocument", {
      source: `localStorage.setItem("${LANG_KEY}","en");localStorage.setItem("${THEME_KEY}","${theme}")`,
    });
    await show(cdp, page, `${served.url}/?mode=live`, WIDTH, SHER.length);
    await send("Emulation.setScrollbarsHidden", { hidden: true });
    await size(WIDTH, HEIGHT);
    // The numbers beside the misras show only under the pointer; the rail
    // would stand on the picture's edge.
    await page.eval(`(() => {
      const css = new CSSStyleSheet();
      css.replaceSync(".misra .nth { opacity: 1 !important; transition: none !important; } .glance { display: none; }");
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, css];
      return document.fonts.ready.then(() => true);
    })()`);
    await Bun.sleep(700);
    const shot = await take();
    await size(WIDTH + 2 * FRAME.x, HEIGHT + FRAME.top + FRAME.bottom);
    await send("Emulation.setDefaultBackgroundColorOverride", {
      color: { r: 0, g: 0, b: 0, a: 0 },
    });
    const { frameTree } = (await send("Page.getFrameTree", {})) as {
      frameTree: { frame: { id: string } };
    };
    await send("Page.navigate", { url: "about:blank" });
    await Bun.sleep(200);
    await send("Page.setDocumentContent", {
      frameId: frameTree.frame.id,
      html: `<!doctype html><style>body { margin: ${FRAME.top}px ${FRAME.x}px; }
img { display: block; width: ${WIDTH}px; height: ${HEIGHT}px; border-radius: 16px; outline: 1px solid ${border}; outline-offset: -1px; box-shadow: 0 6px 18px rgb(0 0 0 / 12%); }
</style><img src="data:image/png;base64,${shot}">`,
    });
    await Bun.sleep(300);
    const file = `write-${theme}.png`;
    await writeFile(
      join(ROOT, "..", "..", "docs", "images", file),
      Buffer.from(await take(), "base64"),
    );
    console.log(`docs/images/${file}`);
    await page.close();
  }
} finally {
  await cdp.close();
  served.stop();
}
