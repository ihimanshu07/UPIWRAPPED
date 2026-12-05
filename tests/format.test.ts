import { describe, expect, it } from 'vitest';
import {
  formatAmount,
  formatCount,
  formatLongDate,
  formatRupees,
  formatWeekday,
  maskAmount,
  monthLongName,
  monthShortName,
} from '@/lib/format';

describe('currency formatting', () => {
  it('uses Indian digit grouping', () => {
    expect(formatAmount(124500)).toBe('1,24,500');
    expect(formatAmount(1107632)).toBe('11,07,632');
    expect(formatAmount(999)).toBe('999');
    expect(formatAmount(1000)).toBe('1,000');
  });

  it('rounds to whole rupees', () => {
    expect(formatAmount(268.5)).toBe('269');
    expect(formatAmount(268.4)).toBe('268');
  });

  it('prefixes the rupee sign', () => {
    expect(formatRupees(124500)).toBe('₹1,24,500');
  });

  it('formats counts the same way', () => {
    expect(formatCount(802)).toBe('802');
    expect(formatCount(12345)).toBe('12,345');
  });
});

describe('maskAmount', () => {
  it('replaces every digit with a bullet and drops separators', () => {
    expect(maskAmount('11,07,632')).toBe('•••••••');
    expect(maskAmount('420')).toBe('•••');
  });

  it('never reveals the grouping', () => {
    expect(maskAmount('1,24,500')).not.toContain(',');
  });

  it('always returns something', () => {
    expect(maskAmount('')).toBe('•');
  });
});

describe('dates', () => {
  const d = new Date(2026, 1, 14, 12, 0);

  it('formats a long date', () => {
    expect(formatLongDate(d)).toMatch(/14 Feb 2026/);
  });

  it('names the weekday', () => {
    expect(formatWeekday(d)).toBe('Saturday');
  });

  it('names months', () => {
    expect(monthShortName(0)).toBe('Jan');
    expect(monthLongName(11)).toBe('December');
  });
});
