// SPDX-License-Identifier: GPL-2.0-only
// Browser storage that may be blocked: then a choice lasts for the visit.
export function load(key: string): string | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage.getItem(key);
  } catch {
    return null;
  }
}
export function save(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Blocked or full: nothing to do.
  }
}
