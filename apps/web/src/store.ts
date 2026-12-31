// SPDX-License-Identifier: GPL-2.0-only
// A value that components share and code outside React sets: the engine's
// status, the language, whether an update is ready.
import { useSyncExternalStore } from "react";

export interface Store<T> {
  value: T;
  /** Calls `fn` after each change, until the returned function is called. */
  readonly subscribe: (fn: (value: T) => void) => () => void;
}

export function createStore<T>(initial: T): Store<T> {
  let now = initial;
  const listeners = new Set<(value: T) => void>();
  return {
    get value() {
      return now;
    },
    set value(next) {
      if (Object.is(next, now)) return;
      now = next;
      for (const fn of listeners) fn(next);
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => void listeners.delete(fn);
    },
  };
}

/**
 * The store's value, kept up to date. `built` is what the page was built
 * with: the first render in the browser must match it.
 */
export const useStore = <T>(store: Store<T>, built: T = store.value): T =>
  useSyncExternalStore(
    store.subscribe,
    () => store.value,
    () => built,
  );
