// SPDX-License-Identifier: GPL-2.0-only
// The panel of a word that breaks its misra (#142): what to do about it comes
// before the weights. On real scans of the built artefacts.
import { beforeAll, describe, expect, test } from "bun:test";
import { createEngine, type Engine, type IslahResult } from "@zihaf/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { metreModule } from "../integrations/metre-feet.ts";
import { loadArtefacts } from "../src/engine/loader.ts";
import { catalogueDir, loadMetres } from "../src/metres/catalogue.ts";
import { NO_CHOICES } from "../src/taqti/own.ts";
import { WordPanel } from "../src/taqti/Panels.tsx";
import { type Catalogue, lineView, poemView, type View } from "../src/taqti/view.ts";
import { BASE, fakeSite } from "./engine-fakes.ts";

const KHAFIF = "khafif-musaddas-makhbun-mahzuf";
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

function show(text: string, closeWords?: IslahResult["closeWords"]): View {
  const r = engine.scanPoem([text], { metre: KHAFIF });
  const islah = engine.islah([text], 0, { metre: KHAFIF });
  if (!islah) throw new Error("no diagnosis");
  const said = closeWords ? { ...islah, closeWords } : islah;
  return lineView(r, 0, poemView(r, KHAFIF, cat), cat, new Map(), said);
}
const panel = (view: View, word: number, accepted = false): string =>
  renderToStaticMarkup(
    <WordPanel
      view={view}
      word={word}
      accepted={accepted}
      inFree={false}
      choices={NO_CHOICES}
      onChoose={() => {}}
      onEverywhere={() => {}}
      onZer={() => {}}
      onReport={() => {}}
      onPut={() => {}}
      onAccept={() => {}}
      onClose={() => {}}
    />,
  );
const EXTRA = "آخر اس بہت درد کی دوا کیا ہے";

describe("#142: the panel of a word that breaks the misra", () => {
  test("leads with what can be done, above its weight", () => {
    const v = show(EXTRA);
    const at = v.breaks[0]?.at ?? -1;
    expect(at).toBeGreaterThanOrEqual(0);
    const html = panel(v, at);
    const fixes = html.indexOf('class="fixes"');
    expect(fixes).toBeGreaterThan(0);
    expect(fixes).toBeLessThan(html.indexOf('class="own-weight"'));
    // The misra may be right as it is, or the engine wrong.
    expect(html).toContain("accept");
    expect(html).toContain("report-btn");
  });
  test("R-ISL-040: a close word is offered on the word it replaces, and on no other", () => {
    // The slip may be in another word than the one the break is found in.
    const text = EXTRA.replace("درد", "دور");
    const v = show(EXTRA, [{ words: [3], spelling: "دور", text, metreIds: [KHAFIF] }]);
    expect(v.breaks.map((b) => b.at)).not.toContain(3);
    expect(v.notes[0]).toEqual({ kind: "close", words: "دور", text, at: [3] });
    expect(panel(v, 3)).toMatch(/class="put".*دور/s);
    for (const other of [0, 1, 2, 4]) expect(panel(v, other)).not.toContain('class="put"');
  });
  test("a word that breaks nothing has none, and an accepted misra can be checked again", () => {
    const v = show(EXTRA);
    const at = v.breaks[0]?.at ?? -1;
    const fine = v.result.words.findIndex(
      (_, i) => i !== at && !v.doubts.has(i) && !v.notes.some((n) => n.at?.includes(i)),
    );
    expect(panel(v, fine)).not.toContain("fixes");
    expect(panel(v, at, true)).toContain("دوبارہ جانچیں");
  });
});
