// SPDX-License-Identifier: GPL-2.0-only
// What @zihaf/engine publishes on npm (WP-OPS-06): the engine, its
// operations, and the types of what they take and give (INT-01). The
// workspace's own packages import index.ts, which has the parts as well; a
// name added here is kept for a whole major version (§7, "Versioning").

export {
  DEFAULT_CONFIG,
  type EngineConfig,
  LANGUAGES,
  type Language,
  MAX_OWN_FEET,
  MAX_OWN_WORDS,
  type OwnWord,
  PROFILES,
  type Profile,
} from "./api/config.ts";
export type { Costs } from "./api/costs.ts";
export {
  type ChosenReading,
  createEngine,
  type Engine,
  type EngineArtefacts,
  ENGINE_VERSION,
  type FixedReading,
  type GivenWeights,
  type PoemFixedReading,
  type RefusedIzafat,
} from "./api/engine.ts";
export {
  type Channel,
  CHANNELS,
  checkLimits,
  type GetMetreInput,
  type IslahInput,
  type Limits,
  type ListMetresInput,
  type Operation,
  type OperationName,
  OPERATIONS,
  type ScanInput,
  type VersionInput,
  type Violation,
} from "./api/operations.ts";
export type * from "./api/result.ts";
export {
  METRE_FREQUENCIES,
  METRE_GROUPS,
  METRE_VARIANTS,
  type MetreFrequency,
  type MetreGroup,
  type MetreVariant,
} from "./catalogue/artefact.ts";
