// SPDX-License-Identifier: GPL-2.0-only
// Types for subset-font 2.10 (the package ships none, and @types/subset-font
// stops at 2.3, before variationAxes): only what scripts/fonts.ts uses.
declare module "subset-font" {
  interface Options {
    targetFormat?: "sfnt" | "woff" | "woff2";
    variationAxes?: Record<string, number | { min: number; max: number; default?: number }>;
  }
  export default function subsetFont(
    font: Buffer,
    text: string,
    options?: Options,
  ): Promise<Buffer>;
}
