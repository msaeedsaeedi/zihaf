// SPDX-License-Identifier: GPL-2.0-only
// Writes the site's self-hosted fonts into src/fonts/ (§10 "Typography",
// QR-06: Urdu fonts at most 350 KB brotli). Noto Nastaliq Urdu is for all
// Urdu text, Noto Naskh Arabic for Urdu digits alone and Hanken Grotesk for
// Latin text (ADR-042), all under the SIL Open Font License. The sources are
// pinned to one commit of github.com/google/fonts and checked by SHA-256.
// HarfBuzz (subset-font) keeps the weights the site uses and cuts each font to
// its characters (Naskh to digits, Hanken Grotesk to Latin), with the layout
// features that Nastaliq's joining needs. WOFF2 is
// brotli-compressed already, so the file sizes are the download sizes.
// test/fonts.test.ts checks the result.
//
//   bun run --cwd apps/web fonts
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import subsetFont from "subset-font";

const COMMIT = "97b86ff6f36da243cc5de16185f9e82eebec2970";
const BASE = `https://raw.githubusercontent.com/google/fonts/${COMMIT}/ofl`;
const OUT = join(import.meta.dir, "..", "src", "fonts");

/**
 * Code points to keep: Basic Latin for mixed lines, Arabic and Arabic
 * Supplement, joiners and direction marks, dashes and quotes, the dotted
 * circle for lone marks, and the honorific ligatures.
 */
const RANGES: readonly (readonly [number, number])[] = [
  [0x20, 0x7e],
  [0xa0, 0xa0],
  [0xab, 0xab],
  [0xbb, 0xbb],
  [0x600, 0x6ff],
  [0x750, 0x77f],
  [0x200c, 0x200f],
  [0x2010, 0x2014],
  [0x2018, 0x201d],
  [0x2026, 0x2026],
  [0x25cc, 0x25cc],
  [0xfdf2, 0xfdf2],
  [0xfdfa, 0xfdfa],
  [0xfdfd, 0xfdfd],
];

const span = (ranges: readonly (readonly [number, number])[]): string =>
  ranges
    .flatMap(([from, to]) =>
      Array.from({ length: to - from + 1 }, (_, i) => String.fromCodePoint(from + i)),
    )
    .join("");

/** Latin-1, the dashes, quotes and ellipsis, and the marks the notes use. */
const LATIN = span([
  [0x20, 0x7e],
  [0xa0, 0xff],
  [0x2010, 0x2014],
  [0x2018, 0x201d],
  [0x2026, 0x2026],
]);

interface Source {
  family: string;
  path: string;
  sha256: string;
  /** One weight, or the range a variable font keeps. */
  weight: number | { readonly min: number; readonly max: number };
  /** Only these characters, and a name for the file that says so. */
  only?: { readonly name: string; readonly text: string };
}

const SOURCES: readonly Source[] = [
  {
    family: "NotoNastaliqUrdu",
    path: "notonastaliqurdu/NotoNastaliqUrdu%5Bwght%5D.ttf",
    sha256: "98a4787f34eb6fde57fb9a1121a8f216301196ab0da98ea110cad581be8abbcd",
    weight: { min: 400, max: 700 },
  },
  {
    family: "NotoNaskhArabic",
    path: "notonaskharabic/NotoNaskhArabic%5Bwght%5D.ttf",
    sha256: "67b5a525a661b607971fbd3f96a81b89d3a768e74534fca84f18ac97e6fab72f",
    weight: 400,
    // Nastaliq's ۱ reads as alif, so digits are set in Naskh (ADR-042).
    only: { name: "digits", text: "۰۱۲۳۴۵۶۷۸۹" },
  },
  {
    family: "HankenGrotesk",
    path: "hankengrotesk/HankenGrotesk%5Bwght%5D.ttf",
    sha256: "813b3f8fa0965405669a89b38e51bbefd95eef6b8e20d1cb2d8c10cce062662f",
    weight: { min: 400, max: 700 },
    only: { name: "latin", text: LATIN },
  },
];

async function fetchBytes(url: string): Promise<Buffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

const text = span(RANGES);

for (const source of SOURCES) {
  const font = await fetchBytes(`${BASE}/${source.path}`);
  const sha = createHash("sha256").update(font).digest("hex");
  if (sha !== source.sha256)
    throw new Error(`${source.path}: SHA-256 ${sha}, expected ${source.sha256}`);
  const licence = await fetchBytes(`${BASE}/${source.path.split("/")[0]}/OFL.txt`);
  writeFileSync(join(OUT, `OFL-${source.family}.txt`), licence);
  const woff2 = await subsetFont(font, source.only?.text ?? text, {
    targetFormat: "woff2",
    variationAxes: { wght: source.weight },
  });
  const weight = typeof source.weight === "number" ? source.weight : "wght";
  const file = `${source.family}${source.only ? `-${source.only.name}` : ""}-${weight}.woff2`;
  writeFileSync(join(OUT, file), woff2);
  console.log(`src/fonts/${file}: ${woff2.length} bytes`);
}
