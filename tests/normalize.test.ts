import { describe, expect, it } from 'vitest';
import {
  cleanDescription,
  extractMerchant,
  parseAmount,
  parseDate,
} from '@/lib/parsers/normalize';

describe('parseDate', () => {
  const cases: Array<[string, [number, number, number]]> = [
    ['2026-03-14', [2026, 2, 14]],
    ['2026/03/14', [2026, 2, 14]],
    ['14/03/2026', [2026, 2, 14]],
    ['14-03-2026', [2026, 2, 14]],
    ['14.03.2026', [2026, 2, 14]],
    ['14/03/26', [2026, 2, 14]],
    ['01/02/2026', [2026, 1, 1]], // day-first: 1 Feb, not 2 Jan
    ['12/25/2026', [2026, 11, 25]], // unambiguously month-first
    ['14 Mar 2026', [2026, 2, 14]],
    ['14-Mar-26', [2026, 2, 14]],
    ['14 March 2026', [2026, 2, 14]],
    ['Mar 14, 2026', [2026, 2, 14]],
  ];

  it.each(cases)('parses %s', (input, [y, m, d]) => {
    const parsed = parseDate(input);
    expect(parsed).not.toBeNull();
    expect([parsed!.getFullYear(), parsed!.getMonth(), parsed!.getDate()]).toEqual([y, m, d]);
  });

  it('reads an embedded time', () => {
    const d = parseDate('14/03/2026 23:40:11')!;
    expect(d.getHours()).toBe(23);
    expect(d.getMinutes()).toBe(40);
  });

  it('reads a 12-hour time with meridiem', () => {
    expect(parseDate('14/03/2026 11:30 PM')!.getHours()).toBe(23);
    expect(parseDate('14/03/2026 12:15 AM')!.getHours()).toBe(0);
  });

  it('defaults to midday when there is no time, so no row drifts a day', () => {
    expect(parseDate('14/03/2026')!.getHours()).toBe(12);
  });

  it('rejects junk and impossible dates', () => {
    expect(parseDate('')).toBeNull();
    expect(parseDate('Opening Balance')).toBeNull();
    expect(parseDate('31/02/2026')).toBeNull();
    expect(parseDate('14/13/2026')).toBeNull();
  });
});

describe('parseAmount', () => {
  it('strips symbols, grouping and spaces', () => {
    expect(parseAmount('₹1,24,500.50')).toMatchObject({ value: 124500.5 });
    expect(parseAmount('INR 2 300')).toMatchObject({ value: 2300 });
    expect(parseAmount('Rs. 450')).toMatchObject({ value: 450 });
  });

  it('reads Dr / Cr markers', () => {
    expect(parseAmount('2,300.00 Dr')).toMatchObject({ value: 2300, marker: 'dr' });
    expect(parseAmount('86,000.00 CR')).toMatchObject({ value: 86000, marker: 'cr' });
  });

  it('treats brackets and minus as negative, and returns absolute value', () => {
    expect(parseAmount('(450)')).toMatchObject({ value: 450, negative: true });
    expect(parseAmount('-450')).toMatchObject({ value: 450, negative: true });
    expect(parseAmount('450')).toMatchObject({ value: 450, negative: false });
  });

  it('returns null for blanks and non-numbers', () => {
    expect(parseAmount('')).toBeNull();
    expect(parseAmount('   ')).toBeNull();
    expect(parseAmount('-')).toBeNull();
    expect(parseAmount('TOTAL')).toBeNull();
  });
});

describe('extractMerchant', () => {
  it('recognises known brands in any format', () => {
    expect(extractMerchant('UPI/432199887766/SWIGGY/PAYMENT')).toBe('Swiggy');
    expect(extractMerchant('UPI-ZOMATO-9988@ybl-PAID VIA UPI')).toBe('Zomato');
    expect(extractMerchant('UPI/DR/5566/Uber India/HDFC/UPI')).toBe('Uber');
    expect(extractMerchant('POS 4411 AMAZON PAY INDIA')).toBe('Amazon');
  });

  it('falls back to the longest meaningful segment', () => {
    expect(extractMerchant('UPI/998877665544/RAHUL SHARMA/HDFC')).toBe('Rahul Sharma');
  });

  it('keeps the name half of a UPI handle', () => {
    expect(extractMerchant('UPI/112233/anita.verma@okaxis/COLLECT')).toContain('Anita');
  });

  it('never returns an empty string', () => {
    expect(extractMerchant('')).toBe('Unknown');
    expect(extractMerchant('UPI/123456789/HDFC')).toBe('Unknown');
  });
});

describe('cleanDescription', () => {
  it('collapses whitespace', () => {
    expect(cleanDescription('  UPI/123   /SWIGGY \n PAID ')).toBe('UPI/123 /SWIGGY PAID');
  });
});
