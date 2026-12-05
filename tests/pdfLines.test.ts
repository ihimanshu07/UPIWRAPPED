import { describe, expect, it } from 'vitest';
import {
  detectColumns,
  groupIntoLines,
  linesToRows,
  type TextFragment,
} from '@/lib/parsers/pdfLines';
import { parseWithAdapters } from '@/lib/parsers';
import { PDF_ROW_HEADERS } from '@/lib/parsers/pdfLines';

/** Builds fragments the way pdfjs reports them: x, y in PDF space. */
function frag(text: string, x: number, y: number): TextFragment {
  return { text, x, y };
}

/**
 * A synthetic two-column statement page:
 *   Date(60)  Narration(130)  Withdrawal(360)  Deposit(440)  Balance(520)
 */
const COLUMNED: TextFragment[] = [
  frag('Date', 60, 700),
  frag('Narration', 130, 700),
  frag('Withdrawal Amt.', 360, 700),
  frag('Deposit Amt.', 440, 700),
  frag('Closing Balance', 520, 700),

  frag('14/03/2026', 60, 680),
  frag('UPI-SWIGGY-9988@ybl', 130, 680),
  frag('420.00', 360, 680),
  frag('54,210.00', 520, 680),

  frag('15/03/2026', 60, 660),
  frag('NEFT CR-ACME TECHNOLOGIES-SALARY', 130, 660),
  frag('86,000.00', 440, 660),
  frag('1,40,210.00', 520, 660),

  frag('16/03/2026', 60, 640),
  frag('UPI/112233/UBER INDIA/PAYMENT', 130, 640),
  frag('268.50', 360, 640),
  frag('1,39,941.50', 520, 640),

  // Footer noise that must not become a transaction.
  frag('Page 1 of 4', 60, 60),
  frag('Statement generated on 01/04/2026', 60, 40),
];

describe('groupIntoLines', () => {
  it('groups fragments by vertical position, top to bottom', () => {
    const lines = groupIntoLines(COLUMNED);
    expect(lines[0].text).toContain('Date');
    expect(lines[1].text).toContain('SWIGGY');
    expect(lines[1].y).toBeGreaterThan(lines[2].y);
  });

  it('orders fragments on a line left to right', () => {
    const lines = groupIntoLines([frag('second', 200, 100), frag('first', 10, 100)]);
    expect(lines[0].text).toBe('first second');
  });

  it('tolerates small vertical jitter within a line', () => {
    const lines = groupIntoLines([frag('a', 10, 100), frag('b', 50, 101.4)]);
    expect(lines).toHaveLength(1);
  });

  it('keeps clearly separate lines apart', () => {
    const lines = groupIntoLines([frag('a', 10, 100), frag('b', 10, 90)]);
    expect(lines).toHaveLength(2);
  });
});

describe('detectColumns', () => {
  it('reads the money column positions off the header row', () => {
    const columns = detectColumns(groupIntoLines(COLUMNED));
    expect(columns.debitX).toBe(360);
    expect(columns.creditX).toBe(440);
    expect(columns.balanceX).toBe(520);
  });

  it('returns nulls when there is no recognisable header', () => {
    const columns = detectColumns(groupIntoLines([frag('Hello', 10, 100)]));
    expect(columns).toEqual({ debitX: null, creditX: null, balanceX: null });
  });
});

describe('linesToRows', () => {
  it('assigns amounts to the right column using x positions', () => {
    const rows = linesToRows(groupIntoLines(COLUMNED));
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({ Date: '14/03/2026', Debit: '420', Credit: '' });
    expect(rows[1]).toMatchObject({ Date: '15/03/2026', Debit: '', Credit: '86000' });
    expect(rows[2]).toMatchObject({ Date: '16/03/2026', Debit: '268.5', Credit: '' });
  });

  it('keeps the description between the date and the first figure', () => {
    const rows = linesToRows(groupIntoLines(COLUMNED));
    expect(rows[0].Description).toContain('SWIGGY');
    expect(rows[0].Description).not.toContain('420');
    expect(rows[0].Description).not.toContain('14/03/2026');
  });

  it('ignores page footers and lines with no figures', () => {
    const rows = linesToRows(groupIntoLines(COLUMNED));
    expect(rows.some((r) => r.Description.includes('Page 1'))).toBe(false);
    expect(rows.some((r) => r.Date === '01/04/2026')).toBe(false);
  });

  it('treats the last figure as a running balance when there is no header', () => {
    const noHeader: TextFragment[] = [
      frag('14/03/2026', 60, 680),
      frag('UPI-SWIGGY-9988', 130, 680),
      frag('420.00', 360, 680),
      frag('54,210.00', 520, 680),
    ];
    const rows = linesToRows(groupIntoLines(noHeader));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ Debit: '420', Credit: '' });
  });

  it('honours a Cr marker when falling back', () => {
    const credited: TextFragment[] = [
      frag('15/03/2026', 60, 680),
      frag('NEFT SALARY CR', 130, 680),
      frag('86,000.00', 360, 680),
      frag('1,40,210.00', 520, 680),
    ];
    const rows = linesToRows(groupIntoLines(credited));
    expect(rows[0]).toMatchObject({ Credit: '86000', Debit: '' });
  });

  it('produces rows the existing CSV adapter can parse unchanged', () => {
    const rows = linesToRows(groupIntoLines(COLUMNED));
    const result = parseWithAdapters({ headers: PDF_ROW_HEADERS, rows })!;
    expect(result.transactions).toHaveLength(3);
    expect(result.transactions[0]).toMatchObject({
      amount: 420,
      type: 'debit',
      merchant: 'Swiggy',
    });
    expect(result.transactions[1]).toMatchObject({ amount: 86000, type: 'credit' });
  });

  it('returns nothing for a page with no dated rows', () => {
    const prose = [frag('Dear customer, your statement is enclosed.', 60, 680)];
    expect(linesToRows(groupIntoLines(prose))).toEqual([]);
  });
});
