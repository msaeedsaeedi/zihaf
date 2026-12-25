// SPDX-License-Identifier: GPL-2.0-only
// Made by integrations/metre-feet.ts from the catalogue.
declare module "virtual:zihaf-metre-feet" {
  export const feet: Readonly<Record<string, readonly string[]>>;
  export const names: Readonly<Record<string, readonly [ur: string, en: string]>>;
  export const families: readonly (readonly string[])[];
  export const aliases: Readonly<Record<string, readonly string[]>>;
  export const salim: readonly string[];
  export const mixing: readonly string[];
}
