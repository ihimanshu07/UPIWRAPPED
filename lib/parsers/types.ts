import type { Transaction } from '../types';

/** One row of a CSV, keyed by its header. */
export type CsvRow = Record<string, string>;

export interface ParseResult {
  transactions: Transaction[];
  /** Rows the adapter had to skip (no date, no amount, totals row, …). */
  skipped: number;
  /** Which adapter produced this. */
  adapterId: string;
}

/**
 * The adapter contract. Add a bank by adding one file that exports this and
 * registering it in ./index.ts — nothing else changes.
 */
export interface StatementAdapter {
  id: string;
  /** Shown in the UI when this adapter is picked. */
  label: string;
  /** Cheap, header-only check so we can choose an adapter before parsing. */
  detect(headers: string[]): boolean;
  parse(rows: CsvRow[]): ParseResult;
}

export class ParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ParseError';
  }
}
