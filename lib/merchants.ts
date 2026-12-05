/**
 * Canonical merchant dictionary.
 *
 * One list, two jobs:
 *  - lib/parsers/normalize.ts uses it to pull a clean merchant name out of a
 *    messy UPI description ("UPI/4324/SWIGGY/PAYMENT" -> "Swiggy").
 *  - lib/categorize.ts uses the same entries for category rules.
 *
 * To extend: add one entry. `match` terms are lowercased substrings.
 */

import type { Category } from './types';

export interface MerchantRule {
  /** The name shown in the UI. */
  name: string;
  category: Category;
  /** Lowercase substrings that identify this merchant in a description. */
  match: string[];
}

export const MERCHANT_RULES: MerchantRule[] = [
  // Food & delivery
  // Google Pay prints the registered entity, not the brand: a Swiggy order
  // shows up as "Bundl Technologies pvt Ltd".
  { name: 'Swiggy', category: 'Food', match: ['swiggy', 'bundl technologies'] },
  { name: 'Zomato', category: 'Food', match: ['zomato'] },
  { name: 'Blinkit', category: 'Groceries', match: ['blinkit', 'grofers'] },
  { name: 'Zepto', category: 'Groceries', match: ['zepto'] },
  { name: 'Dominos Pizza', category: 'Food', match: ['dominos', "domino's"] },
  { name: 'Starbucks', category: 'Food', match: ['starbucks'] },
  { name: 'Third Wave Coffee', category: 'Food', match: ['third wave'] },
  { name: 'Chaayos', category: 'Food', match: ['chaayos'] },
  { name: 'Chai Point', category: 'Food', match: ['chai point'] },
  { name: 'McDonalds', category: 'Food', match: ['mcdonald', 'mcd '] },
  { name: 'KFC', category: 'Food', match: ['kfc'] },
  { name: 'Burger King', category: 'Food', match: ['burger king'] },
  { name: 'Haldirams', category: 'Food', match: ['haldiram'] },
  { name: 'EatSure', category: 'Food', match: ['eatsure', 'faasos', 'behrouz', 'rebel marketplace', 'rebel foods'] },
  { name: 'Sharma Tiffin Centre', category: 'Food', match: ['tiffin'] },

  // Travel
  { name: 'Uber', category: 'Travel', match: ['uber'] },
  { name: 'Ola', category: 'Travel', match: ['ola cabs', 'olacabs', 'ola money', 'ola '] },
  { name: 'Rapido', category: 'Travel', match: ['rapido'] },
  { name: 'IRCTC', category: 'Travel', match: ['irctc', 'indian railway'] },
  { name: 'MakeMyTrip', category: 'Travel', match: ['makemytrip', 'make my trip'] },
  { name: 'Goibibo', category: 'Travel', match: ['goibibo'] },
  { name: 'IndiGo', category: 'Travel', match: ['indigo', 'interglobe'] },
  { name: 'Air India', category: 'Travel', match: ['air india'] },
  { name: 'RedBus', category: 'Travel', match: ['redbus'] },
  { name: 'Namma Metro Recharge', category: 'Travel', match: ['namma metro', 'metro recharge', 'dmrc'] },
  { name: 'Indian Oil Petrol Pump', category: 'Travel', match: ['indian oil', 'indianoil', 'petrol', 'hp fuel', 'bharat petroleum'] },
  { name: 'FASTag Recharge', category: 'Travel', match: ['fastag'] },

  // Shopping
  { name: 'Amazon', category: 'Shopping', match: ['amazon', 'amzn'] },
  { name: 'Flipkart', category: 'Shopping', match: ['flipkart'] },
  { name: 'Myntra', category: 'Shopping', match: ['myntra'] },
  { name: 'Ajio', category: 'Shopping', match: ['ajio'] },
  { name: 'Nykaa', category: 'Shopping', match: ['nykaa'] },
  { name: 'Meesho', category: 'Shopping', match: ['meesho'] },
  { name: 'Croma', category: 'Shopping', match: ['croma'] },
  { name: 'Reliance Digital', category: 'Shopping', match: ['reliance digital'] },
  { name: 'Decathlon', category: 'Shopping', match: ['decathlon'] },
  { name: 'IKEA', category: 'Shopping', match: ['ikea'] },
  { name: 'Lenskart', category: 'Shopping', match: ['lenskart'] },

  // Groceries
  { name: 'BigBasket', category: 'Groceries', match: ['bigbasket', 'big basket'] },
  { name: 'DMart', category: 'Groceries', match: ['dmart', 'd mart', 'avenue supermart'] },
  { name: 'Reliance Fresh', category: 'Groceries', match: ['reliance fresh', 'reliance smart', 'jiomart'] },
  { name: 'Licious', category: 'Groceries', match: ['licious'] },
  { name: 'Country Delight', category: 'Groceries', match: ['country delight'] },

  // Subscriptions
  { name: 'Netflix', category: 'Subscriptions', match: ['netflix'] },
  { name: 'Spotify', category: 'Subscriptions', match: ['spotify'] },
  { name: 'Amazon Prime', category: 'Subscriptions', match: ['amazon prime', 'prime video'] },
  { name: 'YouTube Premium', category: 'Subscriptions', match: ['youtube', 'google youtube'] },
  { name: 'Hotstar', category: 'Subscriptions', match: ['hotstar', 'jiocinema', 'jio cinema'] },
  { name: 'Apple', category: 'Subscriptions', match: ['apple.com', 'itunes', 'apple services'] },
  { name: 'Google One', category: 'Subscriptions', match: ['google one', 'google storage'] },
  { name: 'Google Play', category: 'Subscriptions', match: ['google play'] },
  { name: 'ChatGPT', category: 'Subscriptions', match: ['openai', 'chatgpt'] },
  { name: 'Audible', category: 'Subscriptions', match: ['audible'] },
  { name: 'Cult.fit', category: 'Health', match: ['cult.fit', 'cultfit', 'curefit'] },

  // Bills & utilities
  { name: 'Airtel Recharge', category: 'Bills', match: ['airtel'] },
  { name: 'Rentomojo', category: 'Bills', match: ['rentomojo'] },
  { name: 'Jio Recharge', category: 'Bills', match: ['jio prepaid', 'reliance jio', 'jio recharge'] },
  { name: 'Jio Fiber', category: 'Bills', match: ['jio fiber', 'jiofiber'] },
  { name: 'Vi Recharge', category: 'Bills', match: ['vodafone', 'vi recharge', 'idea cellular'] },
  { name: 'BESCOM Electricity', category: 'Bills', match: ['bescom', 'electricity', 'mseb', 'tneb', 'adani electricity'] },
  { name: 'Gas Bill', category: 'Bills', match: ['indane', 'hp gas', 'bharat gas', 'gas bill'] },
  { name: 'Landlord Rent', category: 'Bills', match: ['rent', 'landlord'] },
  { name: 'LIC Premium', category: 'Bills', match: ['lic of india', 'lic premium'] },

  // Entertainment
  { name: 'BookMyShow', category: 'Entertainment', match: ['bookmyshow', 'book my show'] },
  { name: 'PVR Cinemas', category: 'Entertainment', match: ['pvr', 'inox'] },
  { name: 'Steam', category: 'Entertainment', match: ['steam games', 'valve'] },
  { name: 'Dream11', category: 'Entertainment', match: ['dream11'] },

  // Health
  { name: 'Apollo Pharmacy', category: 'Health', match: ['apollo'] },
  { name: 'PharmEasy', category: 'Health', match: ['pharmeasy'] },
  { name: '1mg', category: 'Health', match: ['1mg', 'tata 1mg'] },
  { name: 'Practo', category: 'Health', match: ['practo'] },
  { name: 'Dr Lal PathLabs', category: 'Health', match: ['pathlab', 'lal path'] },

  // Investments
  { name: 'Zerodha', category: 'Investments', match: ['zerodha'] },
  { name: 'Groww SIP', category: 'Investments', match: ['groww'] },
  { name: 'Upstox', category: 'Investments', match: ['upstox'] },
  { name: 'Coin / Mutual Fund', category: 'Investments', match: ['mutual fund', 'sip ', 'bse ltd', 'nse clearing'] },
];

/** Lowercased description -> canonical rule, or null. Longest match wins. */
export function matchMerchantRule(description: string): MerchantRule | null {
  const haystack = ` ${description.toLowerCase()} `;
  let best: MerchantRule | null = null;
  let bestLength = 0;

  for (const rule of MERCHANT_RULES) {
    for (const term of rule.match) {
      if (haystack.includes(term) && term.length > bestLength) {
        best = rule;
        bestLength = term.length;
      }
    }
  }

  return best;
}
