import { matchMerchantRule } from '../merchants';

/**
 * Low-level field normalisers shared by every adapter.
 * Pure functions, no DOM, fully unit tested.
 */

const MONTHS: Record<string, number> = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
};

function fullYear(raw: string): number {
  const n = Number(raw);
  if (raw.length === 4) return n;
  return n < 70 ? 2000 + n : 1900 + n;
}

function extractTime(s: string): { h: number; m: number } {
  const match = s.match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm)?/i);
  if (!match) return { h: 12, m: 0 };
  let h = Number(match[1]);
  const m = Number(match[2]);
  const meridiem = match[3]?.toLowerCase();
  if (meridiem === 'pm' && h < 12) h += 12;
  if (meridiem === 'am' && h === 12) h = 0;
  if (h > 23 || m > 59) return { h: 12, m: 0 };
  return { h, m };
}

function build(y: number, mo: number, d: number, source: string): Date | null {
  if (mo < 0 || mo > 11 || d < 1 || d > 31) return null;
  const { h, m } = extractTime(source);
  const date = new Date(y, mo, d, h, m, 0, 0);
  // Reject roll-overs like 31 Feb.
  if (date.getFullYear() !== y || date.getMonth() !== mo || date.getDate() !== d) {
    return null;
  }
  return date;
}

/**
 * Parses the date formats Indian statements actually use.
 * Day-first is assumed for ambiguous numeric dates (01/02/2026 -> 1 Feb),
 * which is the convention for every Indian bank export; an unambiguous
 * month-first date (12/25/2026) is still read correctly.
 */
export function parseDate(raw: string): Date | null {
  if (!raw) return null;
  const s = String(raw).trim();
  if (!s) return null;

  // 2026-03-14, 2026/03/14
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return build(Number(m[1]), Number(m[2]) - 1, Number(m[3]), s);

  // 14/03/2026, 14-03-26, 14.03.2026
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (m) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    const y = fullYear(m[3]);
    // Day-first unless that's impossible and month-first works.
    if (a > 12 && b <= 12) return build(y, b - 1, a, s);
    if (b > 12 && a <= 12) return build(y, a - 1, b, s);
    return build(y, b - 1, a, s);
  }

  // 14 Mar 2026, 14-Mar-26, 14Mar2026
  m = s.match(/^(\d{1,2})[-\s./]*([A-Za-z]{3,9})[-\s./,]*(\d{2,4})/);
  if (m) {
    const mo = MONTHS[m[2].toLowerCase()];
    if (mo !== undefined) return build(fullYear(m[3]), mo, Number(m[1]), s);
  }

  // Mar 14, 2026
  m = s.match(/^([A-Za-z]{3,9})[-\s./]*(\d{1,2})[-\s./,]*(\d{2,4})/);
  if (m) {
    const mo = MONTHS[m[1].toLowerCase()];
    if (mo !== undefined) return build(fullYear(m[3]), mo, Number(m[2]), s);
  }

  return null;
}

export interface ParsedAmount {
  /** Absolute value. */
  value: number;
  /** 'dr' / 'cr' when the cell itself declared direction, else null. */
  marker: 'dr' | 'cr' | null;
  /** True when the cell was negative (or bracketed). */
  negative: boolean;
}

/**
 * "₹1,24,500.50" -> 124500.5
 * "2,300.00 Dr"  -> { value: 2300, marker: 'dr' }
 * "(450)"        -> { value: 450, negative: true }
 */
export function parseAmount(raw: string): ParsedAmount | null {
  if (raw === null || raw === undefined) return null;
  let s = String(raw).trim();
  if (!s) return null;

  const bracketed = /^\(.*\)$/.test(s);
  s = s.replace(/[()]/g, '');

  const markerMatch = s.match(/\b(dr|cr)\b\.?/i);
  const marker = markerMatch
    ? (markerMatch[1].toLowerCase() as 'dr' | 'cr')
    : null;

  s = s
    .replace(/\b(dr|cr)\b\.?/gi, '')
    .replace(/(inr|rs\.?|₹)/gi, '')
    .replace(/[,\s\u00a0]/g, '');

  if (!/^[+-]?\d*\.?\d+$/.test(s)) return null;

  const n = Number(s);
  if (!Number.isFinite(n)) return null;

  return {
    value: Math.abs(n),
    marker,
    negative: bracketed || n < 0,
  };
}

const NOISE_TOKENS = new Set([
  'upi', 'imps', 'neft', 'rtgs', 'pos', 'atm', 'ach', 'ecs', 'mandate', 'autopay',
  'dr', 'cr', 'db', 'ref', 'refno', 'no', 'txn', 'trf', 'transfer', 'payment', 'paid',
  'via', 'to', 'from', 'by', 'and', 'the', 'for', 'of', 'inr', 'rs',
  'hdfc', 'icici', 'sbi', 'axis', 'kotak', 'yesb', 'idfc', 'paytm', 'ybl', 'okaxis',
  'oksbi', 'okhdfcbank', 'okicici', 'apl', 'ibl', 'airtel', 'bank', 'ltd', 'pvt',
  'india', 'collect', 'request', 'received', 'sent', 'purchase', 'debit', 'credit',
  'reversal', 'charges', 'gst', 'settlement', 'sweep', 'account', 'ac', 'acct',
]);

function titleCase(s: string): string {
  return s
    .toLowerCase()
    .split(/\s+/)
    .map((w) => (w.length > 2 ? w[0].toUpperCase() + w.slice(1) : w.toUpperCase()))
    .join(' ');
}

/**
 * Pulls a human-readable counterparty out of a statement description.
 *
 * 1. If a known merchant appears anywhere in the string, use its canonical
 *    name — the most reliable signal by far.
 * 2. Otherwise strip refs, handles, bank codes and boilerplate, then take the
 *    longest remaining word group.
 */
export function extractMerchant(rawDescription: string): string {
  const raw = (rawDescription ?? '').trim();
  if (!raw) return 'Unknown';

  const known = matchMerchantRule(raw);
  if (known) return known.name;

  const candidates = raw
    // UPI handles: keep the name part of name@bank
    .replace(/([a-z0-9._-]+)@[a-z]+/gi, '$1')
    .split(/[/|\-–—_*:;,()[\]]+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) =>
      part
        .split(/\s+/)
        .filter((w) => {
          const lw = w.toLowerCase().replace(/[^a-z0-9.]/g, '');
          if (!lw) return false;
          if (NOISE_TOKENS.has(lw)) return false;
          if (/^\d+$/.test(lw)) return false; // pure reference numbers
          if (/\d{5,}/.test(lw)) return false; // embedded long refs
          return true;
        })
        .join(' ')
        .trim(),
    )
    .filter((part) => part.replace(/[^a-z]/gi, '').length >= 3);

  if (!candidates.length) return 'Unknown';

  // Prefer the longest alphabetic candidate; it is almost always the name.
  candidates.sort(
    (a, b) => b.replace(/[^a-z]/gi, '').length - a.replace(/[^a-z]/gi, '').length,
  );

  return titleCase(candidates[0]).slice(0, 48);
}

/** Collapses whitespace in a raw description cell. */
export function cleanDescription(raw: string): string {
  return String(raw ?? '').replace(/\s+/g, ' ').trim();
}
