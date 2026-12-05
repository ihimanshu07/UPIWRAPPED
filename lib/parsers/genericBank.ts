import type { Transaction } from '../types';
import { cleanDescription, extractMerchant, parseAmount, parseDate } from './normalize';
import { mapHeaders } from './headers';
import type { CsvRow, ParseResult, StatementAdapter } from './types';

/**
 * The one built-in adapter. Handles the three shapes virtually every Indian
 * bank / UPI CSV export takes:
 *
 *   a) Date, Narration, Withdrawal Amt, Deposit Amt     (HDFC/ICICI style)
 *   b) Date, Description, Amount, Type(Dr/Cr)           (Axis/Kotak style)
 *   c) Date, Description, Amount  (negative = money out) (app exports)
 */
export const genericBankAdapter: StatementAdapter = {
  id: 'generic-bank-csv',
  label: 'Generic bank CSV',

  detect(headers: string[]): boolean {
    const m = mapHeaders(headers);
    const hasDate = Boolean(m.date);
    const hasMoney = Boolean(m.debit || m.credit || m.amount);
    return hasDate && hasMoney;
  },

  parse(rows: CsvRow[]): ParseResult {
    const headers = Object.keys(rows[0] ?? {});
    const m = mapHeaders(headers);
    const transactions: Transaction[] = [];
    let skipped = 0;

    // Decide the sign convention once, for the whole file, rather than per row.
    // If a single "Amount" column ever goes negative, the sign is meaningful
    // (negative = money out). If it never does, this is a spends-only export
    // and every row is a debit unless a Dr/Cr column says otherwise.
    const signedAmountColumn = Boolean(
      m.amount &&
        rows.some((row) => {
          const parsed = parseAmount(row[m.amount as string]);
          return parsed?.negative === true;
        }),
    );

    rows.forEach((row, index) => {
      const date = m.date ? parseDate(row[m.date]) : null;
      if (!date) {
        skipped += 1;
        return;
      }

      const rawDescription = cleanDescription(
        m.description ? row[m.description] : '',
      );

      const debit = m.debit ? parseAmount(row[m.debit]) : null;
      const credit = m.credit ? parseAmount(row[m.credit]) : null;
      const generic = m.amount ? parseAmount(row[m.amount]) : null;

      let amount: number | null = null;
      let type: Transaction['type'] | null = null;

      if (debit?.value) {
        amount = debit.value;
        type = 'debit';
      } else if (credit?.value) {
        amount = credit.value;
        type = 'credit';
      } else if (generic?.value) {
        amount = generic.value;
        type = resolveType(generic, m.type ? row[m.type] : undefined, signedAmountColumn);
      }

      if (!amount || !type) {
        skipped += 1;
        return;
      }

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
    return { transactions, skipped, adapterId: genericBankAdapter.id };
  },
};

function resolveType(
  parsed: NonNullable<ReturnType<typeof parseAmount>>,
  typeCell: string | undefined,
  signedAmountColumn: boolean,
): Transaction['type'] {
  // An explicit Dr/Cr column wins.
  const cell = (typeCell ?? '').trim().toLowerCase();
  if (cell) {
    if (/^(cr|credit|c|deposit|in|received)/.test(cell)) return 'credit';
    if (/^(dr|debit|d|withdrawal|out|paid|sent)/.test(cell)) return 'debit';
  }
  // Then a Dr/Cr marker inside the amount cell itself.
  if (parsed.marker === 'cr') return 'credit';
  if (parsed.marker === 'dr') return 'debit';
  // Then the sign, but only if this column actually uses signs.
  if (signedAmountColumn) return parsed.negative ? 'debit' : 'credit';
  // No signal at all: a bare positive amount is money out.
  return 'debit';
}
