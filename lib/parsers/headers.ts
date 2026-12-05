/** Header-name matching shared by adapters and the column mapper. */

export function normalizeHeader(h: string): string {
  return String(h ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export const SYNONYMS = {
  date: ['date', 'txn date', 'transaction date', 'value date', 'posting date', 'tran date', 'date time', 'timestamp', 'booking date'],
  description: ['description', 'narration', 'particulars', 'remarks', 'details', 'transaction details', 'narrative', 'transaction remarks', 'note', 'merchant', 'payee', 'to from'],
  debit: ['debit', 'withdrawal', 'withdrawal amt', 'withdrawal amount', 'debit amount', 'dr', 'money out', 'paid out', 'amount debited'],
  credit: ['credit', 'deposit', 'deposit amt', 'deposit amount', 'credit amount', 'cr', 'money in', 'paid in', 'amount credited'],
  amount: ['amount', 'amt', 'transaction amount', 'txn amount', 'value'],
  type: ['type', 'dr cr', 'drcr', 'cr dr', 'transaction type', 'txn type', 'debit credit', 'indicator'],
} as const;

export type HeaderRole = keyof typeof SYNONYMS;

/**
 * Finds the header that best fills a role. Exact synonym match beats a
 * substring match, so "Withdrawal Amt." wins over "Amount" for `debit`.
 */
export function findHeader(headers: string[], role: HeaderRole): string | null {
  const terms = SYNONYMS[role] as readonly string[];
  const normalized = headers.map((h) => ({ raw: h, norm: normalizeHeader(h) }));

  for (const term of terms) {
    const exact = normalized.find((h) => h.norm === term);
    if (exact) return exact.raw;
  }
  for (const term of terms) {
    const partial = normalized.find(
      (h) => h.norm.includes(term) && h.norm.length < term.length + 14,
    );
    if (partial) return partial.raw;
  }
  return null;
}

/** Everything the generic adapter needs to know about a header row. */
export interface HeaderMap {
  date: string | null;
  description: string | null;
  debit: string | null;
  credit: string | null;
  amount: string | null;
  type: string | null;
}

export function mapHeaders(headers: string[]): HeaderMap {
  const debit = findHeader(headers, 'debit');
  const credit = findHeader(headers, 'credit');
  let amount = findHeader(headers, 'amount');

  // Don't let a generic "Amount" column double as the debit column.
  if (amount && (amount === debit || amount === credit)) amount = null;

  return {
    date: findHeader(headers, 'date'),
    description: findHeader(headers, 'description'),
    debit,
    credit,
    amount,
    type: findHeader(headers, 'type'),
  };
}
