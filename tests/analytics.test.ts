import { describe, expect, it } from 'vitest';
import {
  activeDayCount,
  averageTransaction,
  biggestTransaction,
  buildWrapped,
  categoryTotals,
  dominantYear,
  isLateNight,
  lateNightStats,
  merchantTotals,
  monthExtremes,
  monthTotals,
  mostExpensiveDay,
  recurringMerchants,
  topCategories,
  topMerchantByCount,
  topMerchantByTotal,
  totalReceived,
  totalSpent,
  weekdayStats,
} from '@/lib/analytics';
import { categorizeAll } from '@/lib/categorize';
import { extractMerchant } from '@/lib/parsers/normalize';
import { generateSampleTransactions } from '@/lib/sampleData';
import type { Transaction } from '@/lib/types';

let seq = 0;
function t(
  dateParts: [number, number, number, number?],
  amount: number,
  type: 'debit' | 'credit',
  description: string,
): Transaction {
  const [y, m, d, h = 12] = dateParts;
  seq += 1;
  return {
    id: `t${seq}`,
    date: new Date(y, m, d, h, 0, 0),
    amount,
    type,
    // Mirror the real pipeline: the parser always extracts the merchant.
    merchant: extractMerchant(description),
    rawDescription: description,
  };
}

/**
 * Hand-built fixture. Every expectation below is worked out by hand from
 * exactly these rows, so a wrong total fails loudly.
 *
 * Spend: 1000 (Swiggy) + 500 (Swiggy) + 300 (Swiggy) + 2000 (Amazon)
 *      + 200 (Uber) + 4000 (Croma) = 8000
 * Food 1800 (22.5%), Shopping 6000 (75%), Travel 200 (2.5%)
 * Receive: 50000
 */
const FIXTURE: Transaction[] = [
  t([2026, 0, 5, 13], 1000, 'debit', 'UPI/1/SWIGGY/PAYMENT'),
  t([2026, 0, 5, 23], 500, 'debit', 'UPI/2/SWIGGY/PAYMENT'), // late night
  t([2026, 0, 10, 2], 300, 'debit', 'UPI/3/SWIGGY/PAYMENT'), // late night
  t([2026, 1, 14, 10], 2000, 'debit', 'POS AMAZON PAY INDIA'),
  t([2026, 1, 14, 11], 200, 'debit', 'UPI/4/UBER INDIA/PAYMENT'),
  t([2026, 1, 20, 20], 4000, 'debit', 'UPI/5/CROMA RETAIL/TV'),
  t([2026, 0, 1, 10], 50000, 'credit', 'NEFT CR-ACME TECHNOLOGIES-SALARY'),
];

const FX = categorizeAll(FIXTURE);

describe('totals', () => {
  it('sums debits as spend and credits as received, never netting them', () => {
    expect(totalSpent(FX)).toBe(8000);
    expect(totalReceived(FX)).toBe(50000);
  });

  it('averages over debits only', () => {
    expect(averageTransaction(FX)).toBeCloseTo(8000 / 6, 6);
  });

  it('finds the single biggest debit', () => {
    expect(biggestTransaction(FX)).toMatchObject({ amount: 4000 });
  });

  it('counts distinct days with spending', () => {
    expect(activeDayCount(FX)).toBe(4); // Jan 5, Jan 10, Feb 14, Feb 20
  });

  it('reports the dominant year', () => {
    expect(dominantYear(FX)).toBe(2026);
  });
});

describe('categoryTotals', () => {
  const totals = categoryTotals(FX);

  it('ranks categories by spend', () => {
    expect(totals.map((c) => c.category)).toEqual(['Shopping', 'Food', 'Travel']);
  });

  it('computes shares of total spend that add to 100', () => {
    expect(totals.map((c) => Math.round(c.percent))).toEqual([75, 23, 3]);
    expect(totals.reduce((s, c) => s + c.percent, 0)).toBeCloseTo(100, 6);
  });

  it('counts transactions per category', () => {
    expect(totals.find((c) => c.category === 'Food')!.count).toBe(3);
  });

  it('excludes credits from category spend', () => {
    expect(totals.some((c) => c.total === 50000)).toBe(false);
  });

  it('returns at most three for the card', () => {
    expect(topCategories(FX)).toHaveLength(3);
    expect(topCategories(FX, 2)).toHaveLength(2);
  });
});

describe('mostExpensiveDay', () => {
  const day = mostExpensiveDay(FX)!;

  it('picks the day with the highest total, not the biggest single payment', () => {
    // Feb 20 is a single 4000; Feb 14 is 2000+200=2200; Jan 5 is 1500.
    expect(day.total).toBe(4000);
    expect(day.date.getMonth()).toBe(1);
    expect(day.date.getDate()).toBe(20);
  });

  it('normalises the day to local midnight', () => {
    expect([day.date.getHours(), day.date.getMinutes()]).toEqual([0, 0]);
  });

  it('reports what the money went on', () => {
    expect(day.largest!.merchant).toBe('Croma');
    expect(day.topCategory).toBe('Shopping');
    expect(day.count).toBe(1);
  });

  it('groups multiple payments on one day', () => {
    const feb14 = buildWrapped(FIXTURE).transactions.filter(
      (x) => x.date.getMonth() === 1 && x.date.getDate() === 14,
    );
    expect(feb14).toHaveLength(2);
  });
});

describe('late night', () => {
  it('treats 23:00-03:59 as late night', () => {
    expect(isLateNight(new Date(2026, 0, 1, 23, 0))).toBe(true);
    expect(isLateNight(new Date(2026, 0, 1, 0, 30))).toBe(true);
    expect(isLateNight(new Date(2026, 0, 1, 3, 59))).toBe(true);
    expect(isLateNight(new Date(2026, 0, 1, 4, 0))).toBe(false);
    expect(isLateNight(new Date(2026, 0, 1, 22, 59))).toBe(false);
  });

  it('counts and totals late-night spend', () => {
    const stats = lateNightStats(FX);
    expect(stats.count).toBe(2);
    expect(stats.total).toBe(800);
    expect(stats.percent).toBeCloseTo((2 / 6) * 100, 6);
    expect(stats.topMerchant!.merchant).toBe('Swiggy');
  });
});

describe('merchants', () => {
  it('ranks by payment count for "most paid"', () => {
    expect(topMerchantByCount(FX)).toMatchObject({
      merchant: 'Swiggy',
      count: 3,
      total: 1800,
    });
  });

  it('ranks by value separately', () => {
    expect(topMerchantByTotal(FX)).toMatchObject({ merchant: 'Croma', total: 4000 });
  });

  it('counts unique merchants from debits only', () => {
    expect(merchantTotals(FX).map((m) => m.merchant).sort()).toEqual([
      'Amazon',
      'Croma',
      'Swiggy',
      'Uber',
    ]);
  });
});

describe('months', () => {
  it('always returns 12 buckets', () => {
    const months = monthTotals(FX);
    expect(months).toHaveLength(12);
    expect(months[0]).toMatchObject({ month: 0, total: 1800, count: 3 });
    expect(months[1]).toMatchObject({ month: 1, total: 6200, count: 3 });
    expect(months[5]).toMatchObject({ month: 5, total: 0, count: 0 });
  });

  it('ignores empty months when picking extremes', () => {
    const { busiest, quietest } = monthExtremes(FX);
    expect(busiest!.count).toBe(3);
    expect(quietest!.count).toBe(3);
    expect(quietest!.count).toBeGreaterThan(0);
  });

  it('separates busiest from quietest when counts differ', () => {
    const extra = [...FIXTURE, t([2026, 1, 25, 10], 100, 'debit', 'UPI/9/ZOMATO')];
    const { busiest, quietest } = monthExtremes(categorizeAll(extra));
    expect(busiest!.month).toBe(1);
    expect(busiest!.count).toBe(4);
    expect(quietest!.month).toBe(0);
    expect(quietest!.count).toBe(3);
  });
});

describe('weekdayStats', () => {
  it('splits weekend from weekday spend', () => {
    // 2026: Jan 5 = Monday, Jan 10 = Saturday, Feb 14 = Saturday, Feb 20 = Friday
    const w = weekdayStats(FX);
    expect(w.counts).toHaveLength(7);
    expect(w.weekendSpend).toBe(300 + 2000 + 200); // Jan 10 + Feb 14
    expect(w.weekdaySpend).toBe(8000 - 2500);
    expect(w.weekendPercent).toBeCloseTo((2500 / 8000) * 100, 6);
  });
});

describe('recurringMerchants', () => {
  it('finds a fixed monthly charge across the year', () => {
    const subs: Transaction[] = Array.from({ length: 12 }, (_, m) =>
      t([2026, m, 4, 6], 649, 'debit', 'UPI/AUTOPAY/NETFLIX'),
    );
    const found = recurringMerchants(categorizeAll(subs));
    expect(found.map((r) => r.merchant)).toContain('Netflix');
    expect(found[0].total).toBe(649 * 12);
  });

  it('ignores a merchant whose amounts swing wildly', () => {
    const noisy: Transaction[] = Array.from({ length: 12 }, (_, m) =>
      t([2026, m, 4, 6], 100 + m * 500, 'debit', 'UPI/1/SWIGGY'),
    );
    expect(recurringMerchants(categorizeAll(noisy))).toHaveLength(0);
  });

  it('ignores a merchant seen in only a few months', () => {
    const sparse: Transaction[] = [0, 1, 2].map((m) =>
      t([2026, m, 4, 6], 649, 'debit', 'UPI/AUTOPAY/NETFLIX'),
    );
    expect(recurringMerchants(categorizeAll(sparse))).toHaveLength(0);
  });
});

describe('buildWrapped', () => {
  it('assembles every field the story needs', () => {
    const d = buildWrapped(FIXTURE);
    expect(d.transactionCount).toBe(7);
    expect(d.debitCount).toBe(6);
    expect(d.creditCount).toBe(1);
    expect(d.totalSpent).toBe(8000);
    expect(d.totalReceived).toBe(50000);
    expect(d.topCategories).toHaveLength(3);
    expect(d.uniqueMerchants).toBe(4);
    expect(d.year).toBe(2026);
    expect(d.range!.from.getMonth()).toBe(0);
    expect(d.range!.to.getMonth()).toBe(1);
  });

  it('survives an empty statement without throwing', () => {
    const d = buildWrapped([]);
    expect(d.transactionCount).toBe(0);
    expect(d.totalSpent).toBe(0);
    expect(d.topCategories).toEqual([]);
    expect(d.mostExpensiveDay).toBeNull();
    expect(d.busiestMonth).toBeNull();
    expect(d.lateNight.count).toBe(0);
    expect(d.lateNight.percent).toBe(0);
    expect(d.average).toBe(0);
    expect(d.year).toBeNull();
  });

  it('survives a credits-only statement', () => {
    const d = buildWrapped([t([2026, 0, 1, 10], 5000, 'credit', 'SALARY')]);
    expect(d.totalSpent).toBe(0);
    expect(d.topCategories).toEqual([]);
    expect(d.topMerchantByCount).toBeNull();
  });

  it('runs on the full 800-row sample set with coherent numbers', () => {
    const d = buildWrapped(generateSampleTransactions());
    expect(d.transactionCount).toBeGreaterThanOrEqual(800);
    expect(d.totalSpent).toBeGreaterThan(0);
    expect(d.topCategories).toHaveLength(3);
    expect(d.months.reduce((s, m) => s + m.count, 0)).toBe(d.debitCount);
    expect(d.categories.reduce((s, c) => s + c.total, 0)).toBeCloseTo(d.totalSpent, 4);
    expect(d.merchants.reduce((s, m) => s + m.count, 0)).toBe(d.debitCount);
    expect(d.lateNight.count).toBeGreaterThan(0);
    expect(d.busiestMonth!.count).toBeGreaterThanOrEqual(d.quietestMonth!.count);
  });
});

describe('describePeriod', () => {
  const one = (month: number, day: number) =>
    t([2026, month, day, 12], 100, 'debit', 'UPI/1/SWIGGY');

  it('calls a full year a year', () => {
    const txns = Array.from({ length: 12 }, (_, m) => one(m, 5));
    const p = buildWrapped(txns).period;
    expect(p.kind).toBe('year');
    expect(p.label).toBe('2026');
    expect(p.monthCount).toBe(12);
  });

  it('names a single-month statement by its month', () => {
    const txns = [one(10, 2), one(10, 9), one(10, 24)];
    const p = buildWrapped(txns).period;
    expect(p.kind).toBe('month');
    expect(p.label).toBe('November 2026');
    expect(p.monthCount).toBe(1);
  });

  it('describes a few months as a range', () => {
    const txns = [one(0, 5), one(1, 5), one(2, 5)];
    const p = buildWrapped(txns).period;
    expect(p.kind).toBe('months');
    expect(p.label).toBe('Jan - Mar 2026');
    expect(p.monthCount).toBe(3);
  });

  it('survives an empty statement', () => {
    const p = buildWrapped([]).period;
    expect(p.kind).toBe('year');
    expect(p.monthCount).toBe(0);
  });

  it('works from a single transaction', () => {
    const d = buildWrapped([one(5, 14)]);
    expect(d.period.kind).toBe('month');
    expect(d.period.label).toBe('June 2026');
    expect(d.transactionCount).toBe(1);
    expect(d.topCategories).toHaveLength(1);
  });
});

describe('weekdayExtremes', () => {
  it('finds the busiest and quietest active weekday', () => {
    // 2026: Jan 5 Mon, Jan 6 Tue. Three Mondays, one Tuesday.
    const txns = [
      t([2026, 0, 5, 12], 100, 'debit', 'UPI/1/SWIGGY'),
      t([2026, 0, 12, 12], 100, 'debit', 'UPI/1/SWIGGY'),
      t([2026, 0, 19, 12], 100, 'debit', 'UPI/1/SWIGGY'),
      t([2026, 0, 6, 12], 100, 'debit', 'UPI/1/SWIGGY'),
    ];
    const e = buildWrapped(txns).weekdayExtremes;
    expect(e.busiest).toBe(1); // Monday
    expect(e.quietest).toBe(2); // Tuesday
  });

  it('returns nulls with no spending', () => {
    expect(buildWrapped([]).weekdayExtremes).toEqual({ busiest: null, quietest: null });
  });
});
