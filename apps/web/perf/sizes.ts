// SPDX-License-Identifier: GPL-2.0-only
// What the built site makes a browser download (WP-QA-04, QR-06, QR-15):
// the engine as the site ships it (the engine worker's script, the engine
// and its loader bundled), the lexicon artefact, the fonts and the whole
// first visit, each after brotli at the settings the site is served with,
// and the number of files deployed. The build fails over a budget.
import { brotliCompressSync, constants } from "node:zlib";

/** QR-06 and QR-15 budgets: brotli bytes, and files deployed (BM-SIZ-01..04). */
export const BUDGET = {
  engine: 60_000,
  lexicon: 1_200_000,
  fonts: 350 * 1024,
  files: 400,
} as const;

export interface BuiltFile {
  readonly path: string;
  readonly bytes: Uint8Array;
}

export interface SiteSizes {
  /**
   * BM-SIZ-01: the engine worker's script, which carries the engine and its
   * loader and imports nothing. The page's small host chunk that starts the
   * worker is not counted.
   */
  readonly engine: number;
  /** BM-SIZ-02: the lexicon artefact. */
  readonly lexicon: number;
  /** BM-SIZ-03: every font file. WOFF2 is brotli inside: its size is its download. */
  readonly fonts: number;
  /** BM-SIZ-04: files deployed. */
  readonly files: number;
  /**
   * Every file a first visit to the home page can download: all but the 404
   * page, the host's headers file, the deploy's files.json, the licence texts,
   * which only the credits page links to, and the agent files (INT-07), which
   * no page asks for. An upper
   * bound: a browser fetches a font only when the page needs it.
   */
  readonly firstVisit: number;
}

/** Brotli quality 11, window 2^24: as packages/data measures (BM-SIZ-01/02). */
export const brotli = (b: Uint8Array): number =>
  brotliCompressSync(b, {
    params: {
      [constants.BROTLI_PARAM_QUALITY]: 11,
      [constants.BROTLI_PARAM_LGWIN]: 24,
      [constants.BROTLI_PARAM_SIZE_HINT]: b.length,
    },
  }).length;

const NOT_VISITED: ReadonlySet<string> = new Set([
  "404.html",
  "_headers",
  "files.json",
  "licences.txt",
  "llms.txt",
  "llms-full.txt",
  "metres.json",
]);
const FONT = /\.(woff2?|ttf|otf)$/i;
/** Files a browser gets compressed; fonts and images are compressed already. */
const COMPRESSIBLE = /\.(html|css|js|json|bin|svg|txt)$/i;
const ENGINE = /^assets\/worker-[\w-]+\.js$/;

/** Download size of a file: brotli where the server compresses it. */
export const downloadSize = (f: BuiltFile): number =>
  COMPRESSIBLE.test(f.path) ? brotli(f.bytes) : f.bytes.length;

/**
 * The sizes, or a problem when the build does not look as the checks expect
 * (no engine worker, no single lexicon): a check that measures nothing must
 * not pass.
 */
export function siteSizes(files: readonly BuiltFile[]): SiteSizes | string {
  const engines = files.filter((f) => ENGINE.test(f.path));
  const lexicons = files.filter((f) => /^artefacts\/lexicon\.[\w]+\.bin$/.test(f.path));
  if (engines.length !== 1) return `expected one engine worker script, found ${engines.length}`;
  if (lexicons.length !== 1) return `expected one lexicon artefact, found ${lexicons.length}`;
  const firstVisit = files
    .filter((f) => !NOT_VISITED.has(f.path))
    .reduce((n, f) => n + downloadSize(f), 0);
  return {
    engine: brotli((engines[0] as BuiltFile).bytes),
    lexicon: brotli((lexicons[0] as BuiltFile).bytes),
    fonts: files.filter((f) => FONT.test(f.path)).reduce((n, f) => n + f.bytes.length, 0),
    files: files.length,
    firstVisit,
  };
}

/** Each budget the sizes break. */
export function overBudget(s: SiteSizes): string[] {
  return (["engine", "lexicon", "fonts", "files"] as const)
    .filter((k) => s[k] > BUDGET[k])
    .map((k) => `${k}: ${s[k]} is over its budget of ${BUDGET[k]}`);
}
