import { describe, expect, it } from 'vitest';
import { gpayLinesToRows, isGooglePayStatement } from '@/lib/parsers/gpayPdf';
import type { TextLine } from '@/lib/parsers/pdfLines';

/**
 * Google Pay statements, driven from grouped lines rather than fixture PDFs.
 *
 * Both plausible groupings are exercised: the usual one, where the date,
 * counterparty and amount share a baseline and merge into a single line, and
 * the split one, where they do not.
 */

const line = (text: string): TextLine => ({ y: 0, fragments: [], text });

/** A transaction as it normally groups: three printed lines. */
function block(
  date: string,
  time: string,
  party: string,
  amount: string,
  reference = '667121560101',
  funding = 'Paid by State Bank of India 3654',
): TextLine[] {
  return [
    line(`${date} ${party} ${amount}`),
    line(`${time} UPI Transaction ID: ${reference}`),
    line(funding),
  ];
}

const PAGE_FURNITURE = [
  line('Transaction statement'),
  line('8115832782,'),
  line('Note: This statement reflects payments made by you on the Google Pay app.'),
  line('Page 2 of 13'),
  line('Date & time Transaction details Amount'),
];

const COVER = [
  line('Transaction statement'),
  line('Transaction statement period'),
  line('01 November 2026 - 30 November 2026'),
  line('Sent ₹22,699.75'),
  line('Received ₹24,821'),
  line('Date & time Transaction details Amount'),
];

describe('isGooglePayStatement', () => {
  it('recognises a Google Pay statement', () => {
    const lines = [
      ...COVER,
      ...block('01 Nov, 2026', '02:32 PM', 'Paid to DEBI MEAT SHOP', '₹270'),
      ...block('02 Nov, 2026', '01:23 AM', 'Paid to SWIGGY', '₹142'),
    ];
    expect(isGooglePayStatement(lines)).toBe(true);
  });

  it('does not claim an ordinary bank statement', () => {
    const lines = [
      line('Date Narration Withdrawal Amt. Deposit Amt. Closing Balance'),
      line('14/03/2026 UPI-SWIGGY-998@ybl-PAID VIA UPI 420.00 12,340.00'),
      line('15/03/2026 UPI-SALARY-ACME 85,000.00 97,340.00'),
    ];
    expect(isGooglePayStatement(lines)).toBe(false);
  });
});

describe('gpayLinesToRows', () => {
  it('reads a debit', () => {
    const rows = gpayLinesToRows(
      block('01 Nov, 2026', '02:32 PM', 'Paid to DEBI MEAT SHOP', '₹270'),
    );
    expect(rows).toEqual([
      {
        Date: '01 Nov, 2026 02:32 PM',
        Description: 'DEBI MEAT SHOP',
        Debit: '270',
        Credit: '',
      },
    ]);
  });

  it('reads a credit, and is not fooled by the funding line saying "Paid to"', () => {
    // This is the trap: a received payment's third line reads "Paid to State
    // Bank of India 3654". Reading direction off it inverts every credit.
    const rows = gpayLinesToRows(
      block(
        '01 Nov, 2026',
        '02:03 PM',
        'Received from DAMINI MAHOUR',
        '₹500',
        '667147564411',
        'Paid to State Bank of India 3654',
      ),
    );
    expect(rows).toEqual([
      {
        Date: '01 Nov, 2026 02:03 PM',
        Description: 'DAMINI MAHOUR',
        Debit: '',
        Credit: '500',
      },
    ]);
  });

  it('keeps amounts that have no decimals or grouping', () => {
    const rows = gpayLinesToRows(
      block('01 Nov, 2026', '08:19 PM', 'Paid to Bhagwandas Pachauri', '₹5'),
    );
    expect(rows[0].Debit).toBe('5');
  });

  it('reads grouped and fractional amounts', () => {
    const rows = gpayLinesToRows([
      ...block('04 Nov, 2026', '03:24 PM', 'Received from Shivam Singh', '₹17,350'),
      ...block('07 Nov, 2026', '01:16 AM', 'Paid to SHIVAM SINGH', '₹179.09'),
      ...block('20 Nov, 2026', '05:12 PM', 'Paid to Airtel Prepaid', '₹380.90'),
    ]);
    expect(rows.map((r) => r.Credit || r.Debit)).toEqual(['17350', '179.09', '380.90']);
  });

  it('ignores the cover summary and repeated page furniture', () => {
    const rows = gpayLinesToRows([
      ...COVER,
      ...block('01 Nov, 2026', '02:32 PM', 'Paid to DEBI MEAT SHOP', '₹270'),
      ...PAGE_FURNITURE,
      ...block('02 Nov, 2026', '01:23 AM', 'Paid to SWIGGY', '₹142'),
    ]);
    // Sent ₹22,699.75 and Received ₹24,821 must not become transactions.
    expect(rows).toHaveLength(2);
    expect(rows.map((r) => r.Debit)).toEqual(['270', '142']);
  });

  it('handles the layout where date, name and amount do not share a line', () => {
    const rows = gpayLinesToRows([
      line('01 Nov, 2026'),
      line('02:03 PM'),
      line('Received from DAMINI MAHOUR'),
      line('UPI Transaction ID: 667147564411'),
      line('Paid to State Bank of India 3654'),
      line('₹500'),
    ]);
    expect(rows).toEqual([
      {
        Date: '01 Nov, 2026 02:03 PM',
        Description: 'DAMINI MAHOUR',
        Debit: '',
        Credit: '500',
      },
    ]);
  });

  it('does not mistake the statement period for a transaction', () => {
    const rows = gpayLinesToRows([
      line('Transaction statement period'),
      line('01 November 2026 - 30 November 2026'),
    ]);
    expect(rows).toEqual([]);
  });

  it('keeps a long company name intact', () => {
    const rows = gpayLinesToRows(
      block(
        '19 Nov, 2026',
        '12:58 AM',
        'Paid to REBEL MARKETPLACE INDIA PRIVATE LIMITED',
        '₹497',
      ),
    );
    expect(rows[0].Description).toBe('REBEL MARKETPLACE INDIA PRIVATE LIMITED');
  });

  it('skips a block with no amount', () => {
    const rows = gpayLinesToRows([
      line('01 Nov, 2026 Paid to SOMEONE'),
      line('02:32 PM UPI Transaction ID: 1'),
    ]);
    expect(rows).toEqual([]);
  });
});
