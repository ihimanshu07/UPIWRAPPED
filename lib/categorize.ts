import { MERCHANT_RULES, matchMerchantRule } from './merchants';
import type { Category, CategorizedTransaction, Transaction } from './types';

/**
 * Keyword-rule categorisation.
 *
 * The rules live in lib/merchants.ts so a merchant's display name and its
 * category are declared once, together. Extra keyword rules that aren't tied
 * to a single brand go in EXTRA_RULES below.
 */

const EXTRA_RULES: Array<{ category: Category; match: string[] }> = [
  { category: 'People', match: ['@okaxis', '@oksbi', '@okhdfcbank', '@okicici', '@ybl', '@paytm', '@apl', '@ibl', 'upi/p2p', 'p2p'] },
  { category: 'Bills', match: ['insurance', 'premium', 'emi', 'loan', 'maintenance', 'society', 'water bill', 'broadband', 'postpaid', 'recharge'] },
  { category: 'Travel', match: ['toll', 'parking', 'cab', 'taxi', 'flight', 'airlines', 'bus ticket', 'train'] },
  { category: 'Food', match: ['restaurant', 'cafe', 'bakery', 'hotel ', 'dhaba', 'biryani', 'pizza', 'pizzeria', 'juice', 'sweets', 'foodcourt', 'food court', 'bhandar', 'meat', 'chicken', 'fish '] },
  { category: 'Groceries', match: ['kirana', 'supermarket', 'provision', 'vegetable', 'dairy', 'milk'] },
  { category: 'Health', match: ['hospital', 'clinic', 'pharma', 'medical', 'diagnostic', 'gym', 'fitness'] },
  { category: 'Shopping', match: ['store', 'retail', 'mart ', 'fashion', 'electronics', 'stationery', 'stationary'] },
  { category: 'Investments', match: ['mutual', 'equity', 'broking', 'demat', 'nps', 'ppf', 'rd '] },
  { category: 'Entertainment', match: ['cinema', 'movie', 'tickets', 'gaming', 'concert', 'event'] },
  { category: 'Subscriptions', match: ['subscription', 'autopay', 'membership', 'renewal'] },
];

/** The one text-matching routine both paths share. */
export function categorize(transaction: Transaction): Category {
  const haystack = ` ${transaction.rawDescription} ${transaction.merchant} `.toLowerCase();

  // 1. A known brand is the strongest signal.
  const brand = matchMerchantRule(haystack);
  if (brand) return brand.category;

  // 2. Generic keyword rules, longest match wins so "water bill" beats "bill".
  let best: Category | null = null;
  let bestLength = 0;
  for (const rule of EXTRA_RULES) {
    for (const term of rule.match) {
      if (haystack.includes(term) && term.length > bestLength) {
        best = rule.category;
        bestLength = term.length;
      }
    }
  }
  if (best) return best;

  // 3. A two-or-three-word person-looking name with no other signal is a person.
  if (looksLikePersonName(transaction.merchant)) return 'People';

  return 'Other';
}

function looksLikePersonName(merchant: string): boolean {
  const words = merchant.trim().split(/\s+/);
  if (words.length < 2 || words.length > 3) return false;
  return words.every((w) => /^[A-Z][a-z]{1,15}$/.test(w));
}

export function categorizeAll(transactions: Transaction[]): CategorizedTransaction[] {
  return transactions.map((t) => ({ ...t, category: categorize(t) }));
}

/** Every category the UI may need to render, in a stable display order. */
export const CATEGORY_ORDER: Category[] = [
  'Food',
  'Groceries',
  'Travel',
  'Shopping',
  'Subscriptions',
  'Bills',
  'Entertainment',
  'Health',
  'People',
  'Investments',
  'Other',
];

/** Exposed so a future settings screen can list what is recognised. */
export const KNOWN_MERCHANT_COUNT = MERCHANT_RULES.length;
