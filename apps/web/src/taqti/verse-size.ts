// SPDX-License-Identifier: GPL-2.0-only
/** The smallest verse, in pixels: a misra too long for it goes on to a second row. */
export const LEAST_VERSE = 16;

/**
 * One size for the verse: the largest at which its longest misra is one row,
 * with a little left over for the gaps that justify it (ADR-042). `widest` is
 * that misra's width at 1 px, `room` the field's width in pixels.
 */
export const verseSize = (widest: number, room: number, phone: boolean): number =>
  Math.max(LEAST_VERSE, Math.min(phone ? 23 : 31, ((room - 12) / widest) * 0.91));
