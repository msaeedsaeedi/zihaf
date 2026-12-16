// SPDX-License-Identifier: GPL-2.0-only
// Messages between the page and the engine worker (INT-03, WP-WEB-02). The
// worker is one more channel over the operation table (ADR-021): a request
// names an operation and carries its input, and the worker checks the
// table's ceilings for the `worker` channel before it runs it.
import type {
  IslahInput,
  IslahResult,
  MetreEntry,
  PoemResult,
  ScanInput,
  Versions,
} from "@zihaf/engine";

/** The operations the page runs in the worker. */
export interface Operations {
  scanPoem: { input: ScanInput; result: PoemResult };
  islah: { input: IslahInput; result: IslahResult };
}
export type Op = keyof Operations;

/** The manifest's SHA-256 of each artefact the engine was created from. */
export interface ArtefactHashes {
  readonly catalogue: string;
  readonly lexicon: string;
  /** Null when the manifest names no unknown-word model. */
  readonly g2p: string | null;
}

export type Request =
  /** Start loading the artefacts; `base` is the site's root URL. Sent once. */
  | { readonly type: "init"; readonly base: string }
  /**
   * Run an operation. Latest request wins: a newer `run` supersedes any
   * still waiting or running, which gets an error with code `superseded`.
   */
  | {
      readonly type: "run";
      readonly id: number;
      readonly op: Op;
      readonly input: ScanInput | IslahInput;
    }
  /** Drop a waiting or running request; it gets an error with code `cancelled`. */
  | { readonly type: "cancel"; readonly id: number };

export type ErrorCode =
  /** A newer request replaced this one. */
  | "superseded"
  | "cancelled"
  /** The input is over a ceiling of the operation table or is malformed. */
  | "input"
  /** The artefacts could not be loaded; every later request gets this too. */
  | "load"
  /** The engine threw: a bug or a corrupt artefact. */
  | "internal";

export type Reply =
  /** Loading progress, in uncompressed artefact bytes. */
  | {
      readonly type: "update";
      readonly state: "loading";
      readonly loaded: number;
      readonly total: number;
    }
  /**
   * Ready, with the catalogue's metres for the metre pin: sent once here, so
   * listing them never takes the place of a scan (latest request wins).
   */
  | {
      readonly type: "update";
      readonly state: "ready";
      readonly versions: Versions;
      readonly metres: readonly MetreEntry[];
      /** SHA-256 of each artefact loaded, for the hourly update check (WP-WEB-07). */
      readonly artefacts: ArtefactHashes;
    }
  | {
      readonly type: "result";
      readonly id: number;
      readonly op: Op;
      readonly result: PoemResult | IslahResult;
      /** Lines computed for this request; the rest came from the line cache. */
      readonly computed: number;
    }
  | {
      readonly type: "error";
      /** Null for a load failure that no request caused. */
      readonly id: number | null;
      readonly code: ErrorCode;
      readonly message: string;
    };
