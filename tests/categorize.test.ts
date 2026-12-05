import { describe, expect, it } from 'vitest';
import { categorize, categorizeAll } from '@/lib/categorize';
import { extractMerchant } from '@/lib/parsers/normalize';
import type { Transaction } from '@/lib/types';

function txn(rawDescription: string, merchant = ''): Transaction {
  return {
    id: 't',
    date: new Date(2026, 2, 14, 12, 0),
    amount: 100,
    type: 'debit',
    merchant: merchant || rawDescription,
    rawDescription,
  };
}

describe('categorize', () => {
  const cases: Array<[string, string]> = [
    ['UPI/123/SWIGGY/PAYMENT', 'Food'],
    ['UPI/123/ZOMATO/PAYMENT', 'Food'],
    ['UPI/123/UBER INDIA/PAYMENT', 'Travel'],
    ['UPI/123/OLA CABS/PAYMENT', 'Travel'],
    ['UPI/123/IRCTC WEB/BOOKING', 'Travel'],
    ['POS AMAZON PAY INDIA', 'Shopping'],
    ['UPI/123/FLIPKART INTERNET', 'Shopping'],
    ['UPI/AUTOPAY/NETFLIX SUBSCRIPTION', 'Subscriptions'],
    ['UPI/AUTOPAY/SPOTIFY INDIA', 'Subscriptions'],
    ['UPI/123/BIGBASKET/ORDER', 'Groceries'],
    ['UPI/123/BLINKIT/ORDER', 'Groceries'],
    ['UPI/123/BESCOM ELECTRICITY BILL', 'Bills'],
    ['UPI/123/BOOKMYSHOW/TICKETS', 'Entertainment'],
    ['UPI/123/APOLLO PHARMACY', 'Health'],
    ['UPI/123/ZERODHA BROKING', 'Investments'],
  ];

  it.each(cases)('maps %s to %s', (description, expected) => {
    expect(categorize(txn(description))).toBe(expected);
  });

  it('recognises a person by their UPI handle', () => {
    expect(categorize(txn('UPI/123/rahul.sharma@okaxis/COLLECT'))).toBe('People');
  });

  it('recognises a person by a plain two-word name', () => {
    expect(categorize(txn('UPI/998877/RAHUL SHARMA/HDFC', 'Rahul Sharma'))).toBe('People');
  });

  it('falls back to Other when nothing matches', () => {
    expect(categorize(txn('UPI/123456/XJ9 TRANSFER'))).toBe('Other');
  });

  it('prefers the longer keyword match', () => {
    // "water bill" (Bills) must not lose to a shorter accidental match
    expect(categorize(txn('MUNICIPAL WATER BILL PAYMENT'))).toBe('Bills');
  });

  it('attaches a category to every transaction without mutating input', () => {
    const input = [txn('UPI/1/SWIGGY'), txn('UPI/2/UBER')];
    const out = categorizeAll(input);
    expect(out.map((t) => t.category)).toEqual(['Food', 'Travel']);
    expect(input[0]).not.toHaveProperty('category');
  });
});

/**
 * Names as a Google Pay statement actually prints them: registered entities
 * rather than brands, and small Indian businesses.
 */
describe('Google Pay statement names', () => {
  const of = (description: string) =>
    categorize({
      id: '1',
      date: new Date(2026, 10, 1),
      amount: 100,
      type: 'debit',
      merchant: extractMerchant(description),
      rawDescription: description,
    });

  it('reads Swiggy through its registered name', () => {
    expect(of('Bundl Technologies pvt Ltd')).toBe('Food');
  });

  it('reads EatSure through Rebel Marketplace', () => {
    expect(of('REBEL MARKETPLACE INDIA PRIVATE LIMITED')).toBe('Food');
  });

  it('categorises small Indian food businesses', () => {
    expect(of('KHAIRA DHABA')).toBe('Food');
    expect(of('Sardar Ji Dhaba')).toBe('Food');
    expect(of('SODHI SWEETS')).toBe('Food');
    expect(of('DEBI MEAT SHOP')).toBe('Food');
    expect(of('SHREE RAM CHAT BHANDAR')).toBe('Food');
    expect(of('DON CLOONEY PIZZERIA AND CAFE')).toBe('Food');
    expect(of('EatSure Foodcourt')).toBe('Food');
  });

  it('does not call a company a person', () => {
    expect(of('Nodwin Gaming Private Limited')).not.toBe('People');
  });

  it('still calls a plain two-word name a person', () => {
    expect(of('Khushbu Sharma')).toBe('People');
  });

  it('puts Google Play and Rentomojo somewhere sensible', () => {
    expect(of('Google Play')).toBe('Subscriptions');
    expect(of('Rentomojo Pvt Ltd')).toBe('Bills');
  });
});
