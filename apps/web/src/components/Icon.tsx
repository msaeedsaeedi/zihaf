// SPDX-License-Identifier: GPL-2.0-only
// The site's icons (ADR-042): one line-drawn set, inline, so nothing is
// fetched. An icon never stands for an action alone: a visible word is beside
// it, and the icon is hidden from screen readers.
const PATHS = {
  globe: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
  list: "M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1",
  pen: "M4 20l1-4L16 5l3 3L8 19l-4 1zM14 7l3 3",
} as const;
export type IconName = keyof typeof PATHS;

export function Icon({ name }: { readonly name: IconName }) {
  return (
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
