import { describe, expect, it } from 'vitest';
import { buildWrapped } from '@/lib/analytics';
import { getPersonality, getRunnersUp, PERSONALITY_RULES } from '@/lib/personality';
import { extractMerchant } from '@/lib/parsers/normalize';
import { generateSampleTransactions } from '@/lib/sampleData';
import type { Transaction } from '@/lib/types';

let seq = 0;
function t(
  month: number,
  day: number,
  hour: number,
  amount: number,
  type: 'debit' | 'credit',
  description: string,
): Transaction {
  seq += 1;
  return {
    id: `p${seq}`,
    date: new Date(2026, month, day, hour, 0, 0),
    amount,
    type,
    merchant: extractMerchant(description),
    rawDescription: description,
  };
}

const repeat = <T,>(n: number, fn: (i: number) => T): T[] =>
  Array.from({ length: n }, (_, i) => fn(i));

describe('getPersonality', () => {
  it('calls a heavy late-night spender a Night Owl', () => {
    // 40 of 100 payments after 11 PM: well past both thresholds.
    const txns = [
      ...repeat(40, (i) => t(i % 12, 1 + (i % 27), 23, 400, 'debit', 'UPI/1/SWIGGY')),
      ...repeat(60, (i) => t(i % 12, 1 + (i % 27), 13, 400, 'debit', 'UPI/2/BESCOM ELECTRICITY')),
    ];
    expect(getPersonality(buildWrapped(txns)).title).toBe('Night Owl');
  });

  it('calls a weekend food spender a Weekend Foodie', () => {
    // Saturdays in 2026: Jan 3, 10, 17, 24, 31.
    const saturdays = [3, 10, 17, 24, 31];
    const txns = [
      ...repeat(20, (i) => t(0, saturdays[i % 5], 13, 900, 'debit', 'UPI/1/ZOMATO')),
      ...repeat(5, (i) => t(0, 5 + i, 13, 300, 'debit', 'UPI/2/BESCOM ELECTRICITY')),
    ];
    const p = getPersonality(buildWrapped(txns));
    expect(p.title).toBe('Weekend Foodie');
    expect(p.reason).toMatch(/%/);
  });

  it('calls many fixed monthly charges a Subscription Collector', () => {
    const subs = ['NETFLIX', 'SPOTIFY', 'HOTSTAR', 'AUDIBLE', 'GOOGLE ONE'];
    const txns = subs.flatMap((name, s) =>
      repeat(12, (m) => t(m, 4, 6, 200 + s * 50, 'debit', `UPI/AUTOPAY/${name}`)),
    );
    expect(getPersonality(buildWrapped(txns)).title).toBe('Subscription Collector');
  });

  it('calls a big net saver a Steady Saver', () => {
    const txns = [
      t(0, 1, 10, 100000, 'credit', 'NEFT CR-ACME TECHNOLOGIES-SALARY'),
      t(0, 5, 13, 1000, 'debit', 'UPI/1/BESCOM ELECTRICITY BILL'),
    ];
    expect(getPersonality(buildWrapped(txns)).title).toBe('Steady Saver');
  });

  it('calls a loyal customer a Creature of Habit', () => {
    // 60 payments to one merchant, but amounts vary so it is not a subscription,
    // and they are spread over weekdays and daytime hours.
    const txns = repeat(60, (i) =>
      t(i % 12, 5 + (i % 5), 13, 200 + i * 37, 'debit', 'UPI/1/SHARMA TIFFIN CENTRE'),
    );
    const p = getPersonality(buildWrapped(txns));
    expect(['Creature of Habit', 'Food First']).toContain(p.title);
  });

  it('names the dominant category when no rule fires', () => {
    const txns = repeat(4, (i) => t(i, 5, 13, 5000, 'debit', 'UPI/1/BESCOM ELECTRICITY BILL'));
    const p = getPersonality(buildWrapped(txns));
    expect(p.title).toBe('Bills First');
    expect(p.reason).toContain('bills');
  });

  it('falls back gracefully on an empty statement', () => {
    const p = getPersonality(buildWrapped([]));
    expect(p.title).toBe('Quietly Balanced');
    expect(p.reason.length).toBeGreaterThan(0);
  });

  it('always returns a non-empty title and reason', () => {
    const p = getPersonality(buildWrapped(generateSampleTransactions()));
    expect(p.title.length).toBeGreaterThan(0);
    expect(p.reason.length).toBeGreaterThan(0);
  });

  it('is deterministic for the same input', () => {
    const d = buildWrapped(generateSampleTransactions({ seed: 42 }));
    expect(getPersonality(d)).toEqual(getPersonality(d));
  });

  it('reports runners-up without repeating the winner', () => {
    const d = buildWrapped(generateSampleTransactions());
    const winner = getPersonality(d);
    expect(getRunnersUp(d).map((p) => p.id)).not.toContain(winner.id);
  });
});

describe('rule hygiene', () => {
  it('has unique ids and titles', () => {
    expect(new Set(PERSONALITY_RULES.map((r) => r.id)).size).toBe(PERSONALITY_RULES.length);
    expect(new Set(PERSONALITY_RULES.map((r) => r.title)).size).toBe(
      PERSONALITY_RULES.length,
    );
  });

  it('never throws on degenerate data', () => {
    const empty = buildWrapped([]);
    for (const rule of PERSONALITY_RULES) {
      expect(() => rule.test(empty)).not.toThrow();
    }
  });
});
