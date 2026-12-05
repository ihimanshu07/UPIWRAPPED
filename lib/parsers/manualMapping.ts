import type { Transaction } from '../types';
import { cleanDescription, extractMerchant, parseAmount, parseDate } from './normalize';
import type { CsvRow, ParseResult } from './types';

/** What the column-mapping screen collects from the user. */
export interface ColumnMapping {
  date: string;
  description: string;
  /** The money column. If `moneyIn` is also set, this is money out. */
  amount: string;
  /** Optional second column holding incoming amounts. */
  moneyIn?: string | null;
}

/**
 * The fallback path: no adapter matched, so the user told us which column is
 * which. Same normalisers, same output shape.
 */
export function parseWithMapping(
  rows: CsvRow[],
  mapping: ColumnMapping,
): ParseResult {
  const transactions: Transaction[] = [];
  let skipped = 0;

  const signed = rows.some(
    (row) => parseAmount(row[mapping.amount])?.negative === true,
  );

  rows.forEach((row, index) => {
    const date = parseDate(row[mapping.date]);
    if (!date) {
      skipped += 1;
      return;
    }

    const out = parseAmount(row[mapping.amount]);
    const inn = mapping.moneyIn ? parseAmount(row[mapping.moneyIn]) : null;

    let amount: number | null = null;
    let type: Transaction['type'] | null = null;

    if (out?.value) {
      amount = out.value;
      if (mapping.moneyIn) {
        type = 'debit';
      } else if (out.marker) {
        type = out.marker === 'cr' ? 'credit' : 'debit';
      } else if (signed) {
        type = out.negative ? 'debit' : 'credit';
      } else {
        type = 'debit';
      }
    } else if (inn?.value) {
      amount = inn.value;
      type = 'credit';
    }

    if (!amount || !type) {
      skipped += 1;
      return;
    }

    const rawDescription = cleanDescription(row[mapping.description]);

    transactions.push({
      id: `${index}-${date.getTime()}-${amount}`,
      date,
      amount,
      type,
      merchant: extractMerchant(rawDescription),
      rawDescription,
    });
  });

  transactions.sort((a, b) => a.date.getTime() - b.date.getTime());
  return { transactions, skipped, adapterId: 'manual-mapping' };
}

/**
 * Best-effort guesses to pre-select the dropdowns, so the mapping screen is
 * usually one confirming tap rather than four decisions.
 */
export function guessMapping(
  headers: string[],
  rows: CsvRow[],
): Partial<ColumnMapping> {
  const sample = rows.slice(0, 40);
  const score = (header: string, test: (v: string) => boolean) =>
    sample.filter((r) => test(r[header] ?? '')).length / Math.max(1, sample.length);

  const dateCol = headers
    .map((h) => ({ h, s: score(h, (v) => parseDate(v) !== null) }))
    .sort((a, b) => b.s - a.s)[0];

  const numericCols = headers
    .map((h) => ({ h, s: score(h, (v) => parseAmount(v) !== null) }))
    .filter((c) => c.s > 0.3 && c.h !== dateCol?.h)
    .sort((a, b) => b.s - a.s);

  const textCols = headers
    .map((h) => ({ h, s: score(h, (v) => v.replace(/[^a-z]/gi, '').length > 6) }))
    .filter((c) => c.s > 0.3 && c.h !== dateCol?.h)
    .sort((a, b) => b.s - a.s);

  return {
    date: dateCol && dateCol.s > 0.5 ? dateCol.h : undefined,
    description: textCols[0]?.h,
    amount: numericCols[0]?.h,
  };
}
