import { WRAPPED_YEAR } from './design-tokens';

const inr = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
});

/** 124500 -> "1,24,500" (no symbol; the glyph is rendered separately). */
export function formatAmount(n: number): string {
  return inr.format(Math.round(n));
}

/** 124500 -> "₹1,24,500" */
export function formatRupees(n: number): string {
  return `₹${formatAmount(n)}`;
}

/** 800 -> "800" with Indian grouping for big counts. */
export function formatCount(n: number): string {
  return inr.format(Math.round(n));
}

/** Date -> "14 Feb 2026" */
export function formatLongDate(d: Date): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

/** Date -> "Saturday" */
export function formatWeekday(d: Date): string {
  return new Intl.DateTimeFormat('en-IN', { weekday: 'long' }).format(d);
}

/** 0 -> "Jan" */
export function monthShortName(monthIndex: number): string {
  return new Intl.DateTimeFormat('en-IN', { month: 'short' }).format(
    new Date(WRAPPED_YEAR, monthIndex, 1),
  );
}

/** 0 -> "January" */
export function monthLongName(monthIndex: number): string {
  return new Intl.DateTimeFormat('en-IN', { month: 'long' }).format(
    new Date(WRAPPED_YEAR, monthIndex, 1),
  );
}

/**
 * "Hide amounts" mode. Separators are dropped as well as digits: keeping the
 * grouping would still announce the magnitude, and a clean run of bullets
 * sits on one baseline instead of leaving commas hanging below it.
 */
export function maskAmount(formatted: string): string {
  const digits = formatted.replace(/\D/g, '').length;
  return '•'.repeat(Math.max(1, digits));
}

/**
 * Advance width, in em, of each glyph the big display number can contain, as
 * measured in Geist Sans Semibold. Geist's digits are proportional, not
 * tabular, so "1" is barely two-thirds the width of "0" and guessing an
 * average is off by a lot on a number like ₹11,07,632.
 */
const DISPLAY_ADVANCE: Record<string, number> = {
  '0': 0.683,
  '1': 0.427,
  '2': 0.642,
  '3': 0.637,
  '4': 0.643,
  '5': 0.656,
  '6': 0.615,
  '7': 0.538,
  '8': 0.644,
  '9': 0.618,
  ',': 0.225,
  '.': 0.225,
  '₹': 0.7,
  '•': 0.345,
  ' ': 0.26,
  '%': 0.84,
};

/** Width of `text` in em at the display weight. Unknown glyphs bill as "0". */
export function displayWidthEm(text: string): number {
  let em = 0;
  for (const ch of text) em += DISPLAY_ADVANCE[ch] ?? DISPLAY_ADVANCE['0'];
  return Math.max(em, 0.5);
}
