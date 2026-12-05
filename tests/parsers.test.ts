import { describe, expect, it } from 'vitest';
import {
  guessMapping,
  parseCsvString,
  parseWithMapping,
  pickAdapter,
} from '@/lib/parsers';
import { genericBankAdapter } from '@/lib/parsers/genericBank';
import { mapHeaders } from '@/lib/parsers/headers';
import { sampleCsv } from '@/lib/sampleData';
import type { CsvRow } from '@/lib/parsers/types';

const HDFC_STYLE = `Date,Narration,Withdrawal Amt.,Deposit Amt.,Closing Balance
14/03/2026,UPI-SWIGGY-9988@ybl-PAID VIA UPI,420.00,,54210.00
15/03/2026,UPI/998877/RAHUL SHARMA/HDFC,,1500.00,55710.00
16/03/2026,UPI/112233/UBER INDIA/PAYMENT,268.50,,55441.50`;

const AXIS_STYLE = `Txn Date,Particulars,Amount,DR/CR
14-03-2026,UPI/432199/ZOMATO/PAYMENT,"1,240.00",DR
15-03-2026,NEFT CR-ACME TECHNOLOGIES-SALARY,"86,000.00",CR`;

const SIGNED_STYLE = `date,description,amount
2026-03-14,Swiggy order,-420
2026-03-15,Salary credit,86000
2026-03-16,Uber ride,-268.5`;

const SPENDS_ONLY = `date,description,amount
2026-03-14,Swiggy order,420
2026-03-16,Uber ride,268.5`;

const UNRECOGNISABLE = `col_a,col_b,col_c
14/03/2026,Swiggy order,420
15/03/2026,Uber ride,268.5`;

describe('header mapping', () => {
  it('prefers a withdrawal column over a generic amount column', () => {
    const m = mapHeaders(['Date', 'Narration', 'Withdrawal Amt.', 'Deposit Amt.']);
    expect(m.date).toBe('Date');
    expect(m.description).toBe('Narration');
    expect(m.debit).toBe('Withdrawal Amt.');
    expect(m.credit).toBe('Deposit Amt.');
    expect(m.amount).toBeNull();
  });

  it('finds a DR/CR type column', () => {
    expect(mapHeaders(['Txn Date', 'Particulars', 'Amount', 'DR/CR']).type).toBe('DR/CR');
  });
});

describe('adapter detection', () => {
  it('claims recognisable statements', () => {
    expect(pickAdapter(['Date', 'Narration', 'Withdrawal Amt.', 'Deposit Amt.'])?.id).toBe(
      'generic-bank-csv',
    );
    expect(pickAdapter(['date', 'description', 'amount'])?.id).toBe('generic-bank-csv');
  });

  it('declines a statement with no date column', () => {
    expect(pickAdapter(['col_a', 'col_b', 'col_c'])).toBeNull();
    expect(genericBankAdapter.detect(['Narration', 'Amount'])).toBe(false);
  });
});

describe('genericBankAdapter', () => {
  it('reads separate debit and credit columns', () => {
    const result = parseCsvString(HDFC_STYLE)!;
    expect(result.transactions).toHaveLength(3);
    expect(result.transactions[0]).toMatchObject({
      amount: 420,
      type: 'debit',
      merchant: 'Swiggy',
    });
    expect(result.transactions[1]).toMatchObject({ amount: 1500, type: 'credit' });
    expect(result.transactions[2]).toMatchObject({ amount: 268.5, type: 'debit' });
  });

  it('reads a single amount column with a DR/CR column', () => {
    const result = parseCsvString(AXIS_STYLE)!;
    expect(result.transactions.map((t) => t.type)).toEqual(['debit', 'credit']);
    expect(result.transactions[1].amount).toBe(86000);
  });

  it('uses sign as direction when the amount column is signed', () => {
    const result = parseCsvString(SIGNED_STYLE)!;
    expect(result.transactions.map((t) => t.type)).toEqual(['debit', 'credit', 'debit']);
  });

  it('treats an all-positive amount column as spend, not income', () => {
    const result = parseCsvString(SPENDS_ONLY)!;
    expect(result.transactions.every((t) => t.type === 'debit')).toBe(true);
  });

  it('skips header junk, totals and blank rows instead of failing', () => {
    const messy = `Date,Narration,Withdrawal Amt.,Deposit Amt.
Statement of account,,,
14/03/2026,UPI-SWIGGY-9988@ybl,420.00,
,,,
TOTAL,,420.00,
16/03/2026,UPI/112233/UBER INDIA,268.50,`;
    const result = parseCsvString(messy)!;
    expect(result.transactions).toHaveLength(2);
    expect(result.skipped).toBeGreaterThanOrEqual(2);
  });

  it('returns transactions sorted by date with unique ids', () => {
    const result = parseCsvString(sampleCsv({ count: 200, seed: 11 }))!;
    const times = result.transactions.map((t) => t.date.getTime());
    expect([...times].sort((a, b) => a - b)).toEqual(times);
    expect(new Set(result.transactions.map((t) => t.id)).size).toBe(
      result.transactions.length,
    );
  });

  it('round-trips the generated sample CSV', () => {
    const result = parseCsvString(sampleCsv({ count: 300, seed: 5 }))!;
    expect(result.transactions.length).toBeGreaterThan(290);
    expect(result.transactions.some((t) => t.type === 'credit')).toBe(true);
    expect(result.transactions.some((t) => t.merchant === 'Swiggy')).toBe(true);
  });

  it('returns null when nothing is recognisable, so the UI can ask the user', () => {
    expect(parseCsvString(UNRECOGNISABLE)).toBeNull();
  });
});

describe('manual column mapping', () => {
  const rows: CsvRow[] = [
    { col_a: '14/03/2026', col_b: 'Swiggy order', col_c: '420' },
    { col_a: '15/03/2026', col_b: 'Salary', col_c: '', col_d: '86000' },
    { col_a: 'nonsense', col_b: 'junk', col_c: '12' },
  ];

  it('parses with a user-chosen mapping', () => {
    const result = parseWithMapping(rows, {
      date: 'col_a',
      description: 'col_b',
      amount: 'col_c',
    });
    expect(result.transactions).toHaveLength(1);
    expect(result.transactions[0]).toMatchObject({ amount: 420, merchant: 'Swiggy' });
    expect(result.skipped).toBe(2);
  });

  it('uses a separate money-in column when given one', () => {
    const result = parseWithMapping(rows, {
      date: 'col_a',
      description: 'col_b',
      amount: 'col_c',
      moneyIn: 'col_d',
    });
    expect(result.transactions.map((t) => t.type)).toEqual(['debit', 'credit']);
  });

  it('guesses the right columns for an unlabelled file', () => {
    const guess = guessMapping(['col_a', 'col_b', 'col_c'], [
      { col_a: '14/03/2026', col_b: 'UPI/123/SWIGGY/PAYMENT', col_c: '420' },
      { col_a: '15/03/2026', col_b: 'UPI/456/UBER INDIA/PAYMENT', col_c: '268' },
      { col_a: '16/03/2026', col_b: 'UPI/789/ZOMATO/PAYMENT', col_c: '910' },
    ]);
    expect(guess.date).toBe('col_a');
    expect(guess.description).toBe('col_b');
    expect(guess.amount).toBe('col_c');
  });
});

describe('low-yield files fall back to manual mapping', () => {
  it('rejects a file where the adapter only salvages a couple of rows', () => {
    // Header matches, but almost every date cell is in a format we cannot read,
    // so only two rows survive. Returning those two would produce a "year in
    // review" built from two transactions.
    const header = 'Date,Narration,Withdrawal Amt.,Deposit Amt.';
    const good = ['14/03/2026,UPI-SWIGGY-01@ybl,420.00,', '15/03/2026,UPI-UBER-02@ybl,268.00,'];
    const unreadable = Array.from(
      { length: 40 },
      (_, i) => `(not a date ${i}),UPI-SOMETHING-${i}@ybl,100.00,`,
    );
    expect(parseCsvString([header, ...good, ...unreadable].join('\n'))).toBeNull();
  });

  it('still accepts a short statement where every row parses', () => {
    const csv = `Date,Narration,Withdrawal Amt.,Deposit Amt.
01/11/2026,UPI-SWIGGY-01@ybl,420.00,
03/11/2026,UPI-UBER-02@ybl,268.00,
07/11/2026,UPI-ZOMATO-03@ybl,910.00,`;
    const result = parseCsvString(csv)!;
    expect(result.transactions).toHaveLength(3);
  });

  it('tolerates the handful of junk rows a real export carries', () => {
    const rows = Array.from(
      { length: 30 },
      (_, i) => `${String((i % 28) + 1).padStart(2, '0')}/06/2026,UPI-SWIGGY-${i}@ybl,420.00,`,
    );
    const csv = [
      'Date,Narration,Withdrawal Amt.,Deposit Amt.',
      'Statement of account,,,',
      ...rows,
      'TOTAL,,12600.00,',
    ].join('\n');
    const result = parseCsvString(csv)!;
    expect(result.transactions).toHaveLength(30);
  });
});
