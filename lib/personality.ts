import type { WrappedData } from './analytics';

/**
 * Rule-based money personality.
 *
 * Each rule has an explicit threshold and a score. Every rule that passes
 * contributes its score; the highest score wins, ties broken by the order
 * below. No randomness, no hidden weights — the reason line always states
 * the number that triggered it.
 */

export interface Personality {
  id: string;
  title: string;
  /** One line, always naming the figure that earned the title. */
  reason: string;
  score: number;
}

export interface PersonalityRule {
  id: string;
  title: string;
  /** Returns the score and reason when it applies, or null. */
  test: (d: WrappedData) => { score: number; reason: string } | null;
}

const pct = (n: number) => `${Math.round(n)}%`;

export const THRESHOLDS = {
  nightOwlPercent: 12,
  nightOwlCount: 30,
  weekendFoodiePercent: 38,
  foodSharePercent: 22,
  subscriptionCount: 4,
  travelSharePercent: 18,
  shoppingSharePercent: 25,
  savedSharePercent: 35,
  smallSpendAverage: 350,
  loyalMerchantCount: 40,
  peopleSharePercent: 20,
} as const;

export const PERSONALITY_RULES: PersonalityRule[] = [
  {
    id: 'night-owl',
    title: 'Night Owl',
    test: (d) => {
      const { count, percent } = d.lateNight;
      if (count < THRESHOLDS.nightOwlCount || percent < THRESHOLDS.nightOwlPercent) {
        return null;
      }
      return {
        score: 60 + percent,
        reason: `${count} payments after 11 PM — ${pct(percent)} of everything you spent.`,
      };
    },
  },
  {
    id: 'weekend-foodie',
    title: 'Weekend Foodie',
    test: (d) => {
      const food = d.categories.find((c) => c.category === 'Food');
      if (!food || food.percent < THRESHOLDS.foodSharePercent) return null;
      if (d.weekday.weekendPercent < THRESHOLDS.weekendFoodiePercent) return null;
      return {
        score: 58 + food.percent,
        reason: `${pct(food.percent)} of your spending was food, and ${pct(
          d.weekday.weekendPercent,
        )} of it landed on a weekend.`,
      };
    },
  },
  {
    id: 'subscription-collector',
    title: 'Subscription Collector',
    test: (d) => {
      const recurring = d.recurring.length;
      if (recurring < THRESHOLDS.subscriptionCount) return null;
      return {
        score: 55 + recurring * 3,
        reason: `${recurring} recurring payments quietly renewed all year.`,
      };
    },
  },
  {
    id: 'always-moving',
    title: 'Always Moving',
    test: (d) => {
      const travel = d.categories.find((c) => c.category === 'Travel');
      if (!travel || travel.percent < THRESHOLDS.travelSharePercent) return null;
      return {
        score: 52 + travel.percent,
        reason: `${pct(travel.percent)} of your money went to getting somewhere else.`,
      };
    },
  },
  {
    id: 'cart-filler',
    title: 'Cart Filler',
    test: (d) => {
      const shopping = d.categories.find((c) => c.category === 'Shopping');
      if (!shopping || shopping.percent < THRESHOLDS.shoppingSharePercent) return null;
      return {
        score: 50 + shopping.percent,
        reason: `${pct(shopping.percent)} of your spending was shopping — ${
          shopping.count
        } separate orders.`,
      };
    },
  },
  {
    id: 'the-group-treasurer',
    title: 'Group Treasurer',
    test: (d) => {
      const people = d.categories.find((c) => c.category === 'People');
      if (!people || people.percent < THRESHOLDS.peopleSharePercent) return null;
      return {
        score: 48 + people.percent,
        reason: `${people.count} payments straight to people — you're the one who settles the bill.`,
      };
    },
  },
  {
    id: 'creature-of-habit',
    title: 'Creature of Habit',
    test: (d) => {
      const top = d.topMerchantByCount;
      if (!top || top.count < THRESHOLDS.loyalMerchantCount) return null;
      return {
        score: 45 + Math.min(20, top.count / 5),
        reason: `${top.count} payments to ${top.merchant} alone. You know what you like.`,
      };
    },
  },
  {
    id: 'small-spender',
    title: 'Tiny Taps',
    test: (d) => {
      if (!d.debitCount || d.average > THRESHOLDS.smallSpendAverage) return null;
      return {
        score: 42,
        reason: `${d.debitCount} payments averaging just ₹${Math.round(
          d.average,
        )} each.`,
      };
    },
  },
  {
    id: 'steady-saver',
    title: 'Steady Saver',
    test: (d) => {
      if (d.totalReceived <= 0) return null;
      const saved = ((d.totalReceived - d.totalSpent) / d.totalReceived) * 100;
      if (saved < THRESHOLDS.savedSharePercent) return null;
      return {
        score: 40 + saved / 2,
        reason: `You kept ${pct(saved)} of everything that came in.`,
      };
    },
  },
];

const FALLBACK: Personality = {
  id: 'balanced',
  title: 'Quietly Balanced',
  reason: 'No single habit ran away with your year. Rare, and underrated.',
  score: 0,
};

export function getPersonality(data: WrappedData): Personality {
  const scored: Personality[] = [];

  for (const rule of PERSONALITY_RULES) {
    const hit = rule.test(data);
    if (hit) {
      scored.push({ id: rule.id, title: rule.title, reason: hit.reason, score: hit.score });
    }
  }

  if (!scored.length) {
    if (!data.debitCount) return FALLBACK;
    const top = data.topCategories[0];
    if (top) {
      return {
        id: `top-${top.category.toLowerCase()}`,
        title: `${top.category} First`,
        reason: `${Math.round(top.percent)}% of your spending went to ${top.category.toLowerCase()}.`,
        score: 1,
      };
    }
    return FALLBACK;
  }

  // Highest score wins; rule order breaks ties because sort is stable.
  return scored.sort((a, b) => b.score - a.score)[0];
}

/** All titles that pass, for a future "you were also…" line. */
export function getRunnersUp(data: WrappedData, n = 2): Personality[] {
  const all = PERSONALITY_RULES.map((rule) => {
    const hit = rule.test(data);
    return hit
      ? { id: rule.id, title: rule.title, reason: hit.reason, score: hit.score }
      : null;
  }).filter((p): p is Personality => p !== null);

  return all.sort((a, b) => b.score - a.score).slice(1, 1 + n);
}
