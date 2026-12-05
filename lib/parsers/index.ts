import Papa from 'papaparse';
import { genericBankAdapter } from './genericBank';
import { ParseError, type CsvRow, type ParseResult, type StatementAdapter } from './types';

export { ParseError } from './types';
export type { CsvRow, ParseResult, StatementAdapter } from './types';
export { parseWithMapping, guessMapping } from './manualMapping';
export type { ColumnMapping } from './manualMapping';

/** Registry. Adding a bank-specific adapter means adding it to this array. */
export const ADAPTERS: StatementAdapter[] = [genericBankAdapter];

export function pickAdapter(headers: string[]): StatementAdapter | null {
  return ADAPTERS.find((a) => a.detect(headers)) ?? null;
}

export interface CsvLoad {
  headers: string[];
  rows: CsvRow[];
}

const MAX_BYTES = 25 * 1024 * 1024;

/**
 * Reads a CSV file into memory. No upload, no fetch — PapaParse runs on a
 * local File object in the browser.
 */
export function loadCsv(
  file: File,
  onProgress?: (fraction: number) => void,
): Promise<CsvLoad> {
  if (file.size > MAX_BYTES) {
    return Promise.reject(
      new ParseError('That file is over 25 MB. Try exporting a single year.'),
    );
  }
  if (file.size === 0) {
    return Promise.reject(new ParseError('That file is empty.'));
  }

  return new Promise((resolve, reject) => {
    const rows: CsvRow[] = [];
    let headers: string[] = [];
    let bytesSeen = 0;

    Papa.parse<CsvRow>(file, {
      header: true,
      skipEmptyLines: 'greedy',
      dynamicTyping: false,
      transformHeader: (h) => h.trim(),
      chunk: (results) => {
        if (!headers.length) headers = results.meta.fields ?? [];
        for (const row of results.data) rows.push(row);
        bytesSeen = results.meta.cursor ?? bytesSeen;
        onProgress?.(Math.min(0.9, bytesSeen / file.size));
      },
      complete: () => {
        if (!headers.length) {
          reject(new ParseError("That file has no header row we could read."));
          return;
        }
        if (!rows.length) {
          reject(new ParseError('That file has a header but no rows.'));
          return;
        }
        onProgress?.(0.95);
        resolve({ headers, rows });
      },
      error: (err: Error) => {
        reject(new ParseError(`That file could not be read: ${err.message}`));
      },
    });
  });
}

/**
 * Parses already-loaded rows with the first matching adapter.
 * Returns null when no adapter claims the file — the caller then shows the
 * column-mapping screen.
 */
/**
 * A header row can match while the columns underneath still do not. If an
 * adapter only salvages a handful of rows out of hundreds, our guess is
 * wrong — and returning that handful is worse than admitting it, because the
 * user ends up with a "year in review" built from one transaction.
 */
const MIN_ROW_YIELD = 0.5;

export function parseWithAdapters(load: CsvLoad): ParseResult | null {
  const adapter = pickAdapter(load.headers);
  if (!adapter) return null;

  const result = adapter.parse(load.rows);

  // Nothing usable at all: a miss, not a success.
  if (!result.transactions.length) return null;

  // Most rows unreadable: also a miss. Fall through to manual mapping so the
  // user can point us at the right columns.
  const yieldRate = result.transactions.length / load.rows.length;
  if (load.rows.length >= 5 && yieldRate < MIN_ROW_YIELD) return null;

  return result;
}

/** Parses a CSV string, for tests and for the PDF path in phase 7. */
export function parseCsvString(csv: string): ParseResult | null {
  const parsed = Papa.parse<CsvRow>(csv, {
    header: true,
    skipEmptyLines: 'greedy',
    dynamicTyping: false,
    transformHeader: (h) => h.trim(),
  });
  return parseWithAdapters({
    headers: parsed.meta.fields ?? [],
    rows: parsed.data,
  });
}
