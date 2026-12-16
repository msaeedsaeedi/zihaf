// SPDX-License-Identifier: GPL-2.0-only
// Weights (WP-ENG-03): the build-time port of the legacy weight assignment.
export {
  assignCode,
  csTrim,
  type AssignInput,
  guessCode,
  isVowelPlusH,
  LegacyFault,
  lengthFiveScan,
  lengthFourScan,
  lengthOneScan,
  lengthThreeScan,
  lengthTwoScan,
  removeAraab,
  removeTashdid,
} from "./legacy.ts";
export { lettersByWeight } from "./letters.ts";
