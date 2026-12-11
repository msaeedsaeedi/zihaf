// SPDX-License-Identifier: GPL-2.0-only
// Reads the character map of a WOFF2 font (W3C WOFF2 §5, OpenType cmap
// formats 4 and 12), so the tests can check the subset against the letters
// Urdu needs without fonttools. Only what the tests need: no glyph data.
import { brotliDecompressSync } from "node:zlib";

const KNOWN_TAGS = [
  "cmap",
  "head",
  "hhea",
  "hmtx",
  "maxp",
  "name",
  "OS/2",
  "post",
  "cvt ",
  "fpgm",
  "glyf",
  "loca",
  "prep",
];

function base128(b: Uint8Array, at: { i: number }): number {
  let v = 0;
  for (let n = 0; n < 5; n++) {
    const byte = b[at.i++] ?? 0;
    v = v * 128 + (byte & 0x7f);
    if ((byte & 0x80) === 0) return v;
  }
  throw new Error("bad UIntBase128");
}

export function codepoints(file: Uint8Array): Set<number> {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  if (view.getUint32(0) !== 0x774f4632) throw new Error("not WOFF2");
  const numTables = view.getUint16(12);
  const compressedSize = view.getUint32(20);
  const at = { i: 48 };
  let offset = 0;
  let cmap: { offset: number; length: number } | undefined;
  for (let t = 0; t < numTables; t++) {
    const flags = file[at.i++] ?? 0;
    let tag = KNOWN_TAGS[flags & 0x3f];
    if ((flags & 0x3f) === 63) {
      tag = String.fromCharCode(...file.subarray(at.i, at.i + 4));
      at.i += 4;
    }
    const version = flags >> 6;
    const origLength = base128(file, at);
    const glyfOrLoca = tag === "glyf" || tag === "loca";
    const transformed = glyfOrLoca ? version !== 3 : version !== 0;
    const length = transformed ? base128(file, at) : origLength;
    if (tag === "cmap") cmap = { offset, length };
    offset += length;
  }
  if (cmap === undefined) throw new Error("no cmap");
  const data = brotliDecompressSync(file.subarray(at.i, at.i + compressedSize));
  const c = new DataView(data.buffer, data.byteOffset + cmap.offset, cmap.length);
  const out = new Set<number>();
  const n = c.getUint16(2);
  for (let s = 0; s < n; s++) {
    const sub = c.getUint32(4 + s * 8 + 4);
    const format = c.getUint16(sub);
    if (format === 4) {
      const segX2 = c.getUint16(sub + 6);
      const ends = sub + 14;
      const starts = ends + segX2 + 2;
      const deltas = starts + segX2;
      const ranges = deltas + segX2;
      for (let k = 0; k < segX2 / 2; k++) {
        const end = c.getUint16(ends + 2 * k);
        const start = c.getUint16(starts + 2 * k);
        const delta = c.getInt16(deltas + 2 * k);
        const range = c.getUint16(ranges + 2 * k);
        for (let cp = start; cp <= end && cp !== 0xffff; cp++) {
          const glyph =
            range === 0
              ? (cp + delta) & 0xffff
              : c.getUint16(ranges + 2 * k + range + 2 * (cp - start));
          if (glyph !== 0) out.add(cp);
        }
      }
    } else if (format === 12) {
      const groups = c.getUint32(sub + 12);
      for (let g = 0; g < groups; g++) {
        const start = c.getUint32(sub + 16 + g * 12);
        const end = c.getUint32(sub + 20 + g * 12);
        for (let cp = start; cp <= end; cp++) out.add(cp);
      }
    }
  }
  return out;
}
