import { describe, expect, it } from 'vitest';
import { generateSampleTransactions, sampleCsv } from '@/lib/sampleData';
import { WRAPPED_YEAR } from '@/lib/design-tokens';

describe('generateSampleTransactions', () => {
  const txns = generateSampleTransactions();

  it('generates at least the requested number of transactions', () => {
    expect(txns.length).toBeGreaterThanOrEqual(800);
  });

  it('is deterministic for a given seed', () => {
    const a = generateSampleTransactions({ count: 120, seed: 7 });
    const b = generateSampleTransactions({ count: 120, seed: 7 });
    expect(a.map((t) => `${t.date.toISOString()}|${t.amount}|${t.merchant}`)).toEqual(
      b.map((t) => `${t.date.toISOString()}|${t.amount}|${t.merchant}`),
    );
  });

  it('stays inside the wrapped year', () => {
    expect(txns.every((t) => t.date.getFullYear() === WRAPPED_YEAR)).toBe(true);
  });

  it('has positive amounts and unique ids', () => {
    expect(txns.every((t) => t.amount > 0)).toBe(true);
    expect(new Set(txns.map((t) => t.id)).size).toBe(txns.length);
  });

  it('is sorted ascending by date', () => {
    const times = txns.map((t) => t.date.getTime());
    expect([...times].sort((a, b) => a - b)).toEqual(times);
  });

  it('includes both debits and credits, with 12 salary credits', () => {
    expect(txns.some((t) => t.type === 'debit')).toBe(true);
    expect(txns.filter((t) => t.merchant === 'Acme Technologies Salary')).toHaveLength(12);
  });

  it('includes recurring subscriptions every month', () => {
    expect(txns.filter((t) => t.merchant === 'Netflix').length).toBeGreaterThanOrEqual(12);
  });

  it('produces some late-night activity between 23:00 and 04:00', () => {
    const lateNight = txns.filter((t) => {
      const h = t.date.getHours();
      return h >= 23 || h < 4;
    });
    expect(lateNight.length).toBeGreaterThan(20);
  });

  it('exports a CSV with a header and one row per transaction', () => {
    const csv = sampleCsv({ count: 50, seed: 3 });
    const lines = csv.trim().split('\n');
    expect(lines[0]).toBe('Date,Description,Debit,Credit');
    expect(lines.length).toBe(generateSampleTransactions({ count: 50, seed: 3 }).length + 1);
  });
});
