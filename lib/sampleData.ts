import { WRAPPED_YEAR } from './design-tokens';
import type { Transaction } from './types';

/**
 * Deterministic sample-data generator.
 *
 * Produces ~800 transactions that look like a real year of UPI activity:
 * a monthly salary credit, rent, recurring subscriptions, a heavy tail of
 * small food / travel payments with a weekend and late-night bias, and
 * occasional big-ticket shopping.
 *
 * Seeded so the demo (and its tests) are reproducible.
 */

/** mulberry32 — tiny, fast, good enough for fake data. */
function rng(seed: number) {
  let a = seed >>> 0;
  return function next(): number {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface MerchantSpec {
  name: string;
  /** relative likelihood of being picked */
  weight: number;
  /** [min, max] rupees */
  range: [number, number];
  /** 0..1 extra likelihood on Sat/Sun */
  weekendBias?: number;
  /** 0..1 likelihood this one happens between 23:00 and 04:00 */
  lateNight?: number;
}

const MERCHANTS: MerchantSpec[] = [
  // Food — the long tail, weekend- and night-heavy
  { name: 'Swiggy', weight: 60, range: [180, 760], weekendBias: 0.5, lateNight: 0.3 },
  { name: 'Zomato', weight: 46, range: [160, 820], weekendBias: 0.5, lateNight: 0.32 },
  { name: 'Blinkit', weight: 34, range: [120, 900], lateNight: 0.22 },
  { name: 'Zepto', weight: 22, range: [90, 640], lateNight: 0.26 },
  { name: 'Third Wave Coffee', weight: 18, range: [180, 480], weekendBias: 0.3 },
  { name: 'Starbucks', weight: 10, range: [280, 720], weekendBias: 0.35 },
  { name: 'Dominos Pizza', weight: 12, range: [320, 980], weekendBias: 0.4, lateNight: 0.25 },
  { name: 'Chaayos', weight: 9, range: [120, 360] },
  { name: 'Sharma Tiffin Centre', weight: 26, range: [60, 180] },

  // Travel
  { name: 'Uber', weight: 40, range: [90, 620], lateNight: 0.2 },
  { name: 'Ola', weight: 20, range: [80, 540], lateNight: 0.18 },
  { name: 'Rapido', weight: 18, range: [40, 180] },
  { name: 'IRCTC', weight: 7, range: [420, 2400] },
  { name: 'Indian Oil Petrol Pump', weight: 14, range: [500, 2600] },
  { name: 'Namma Metro Recharge', weight: 16, range: [100, 500] },

  // Shopping
  { name: 'Amazon', weight: 28, range: [240, 6400] },
  { name: 'Flipkart', weight: 18, range: [300, 7800] },
  { name: 'Myntra', weight: 11, range: [600, 4200], weekendBias: 0.3 },
  { name: 'Nykaa', weight: 7, range: [400, 2600] },
  { name: 'Decathlon', weight: 4, range: [900, 5200] },

  // Groceries / household
  { name: 'BigBasket', weight: 16, range: [600, 3400] },
  { name: 'DMart', weight: 12, range: [700, 4100], weekendBias: 0.45 },
  { name: 'Reliance Fresh', weight: 10, range: [250, 1800] },

  // Subscriptions — handled as recurring, light random weight too
  { name: 'Netflix', weight: 2, range: [199, 649] },
  { name: 'Spotify', weight: 2, range: [119, 179] },

  // Bills / utilities
  { name: 'Airtel Recharge', weight: 9, range: [239, 999] },
  { name: 'BESCOM Electricity', weight: 6, range: [700, 3200] },
  { name: 'Jio Fiber', weight: 5, range: [699, 1499] },

  // Entertainment
  { name: 'BookMyShow', weight: 9, range: [250, 1400], weekendBias: 0.6 },
  { name: 'PVR Cinemas', weight: 5, range: [300, 1600], weekendBias: 0.55 },

  // Health
  { name: 'Apollo Pharmacy', weight: 8, range: [150, 1900] },
  { name: 'Cult.fit', weight: 4, range: [600, 2400] },

  // People (P2P)
  { name: 'Rahul Sharma', weight: 20, range: [100, 3000] },
  { name: 'Ananya Iyer', weight: 14, range: [80, 2200] },
  { name: 'Vikram Nair', weight: 10, range: [200, 5000] },
  { name: 'Meera Joshi', weight: 8, range: [100, 1500] },

  // Investments
  { name: 'Zerodha', weight: 6, range: [2000, 20000] },
  { name: 'Groww SIP', weight: 5, range: [1000, 10000] },
];

const TOTAL_WEIGHT = MERCHANTS.reduce((s, m) => s + m.weight, 0);

/** Subscriptions that hit on a fixed day every month. */
const RECURRING: Array<{ name: string; day: number; amount: number }> = [
  { name: 'Netflix', day: 4, amount: 649 },
  { name: 'Spotify', day: 7, amount: 119 },
  { name: 'Amazon Prime', day: 12, amount: 299 },
  { name: 'YouTube Premium', day: 18, amount: 149 },
  { name: 'Hotstar', day: 22, amount: 299 },
  { name: 'Jio Fiber', day: 26, amount: 999 },
];

const DESCRIPTION_TEMPLATES = [
  (m: string, ref: string) => `UPI/${ref}/${m.toUpperCase()}/PAYMENT`,
  (m: string, ref: string) => `UPI-${m.toUpperCase()}-${ref}@ybl-PAID VIA UPI`,
  (m: string, ref: string) => `UPI/DR/${ref}/${m}/HDFC/UPI`,
  (m: string, ref: string) => `${m} UPI Ref No ${ref}`,
];

function pickMerchant(r: () => number, isWeekend: boolean): MerchantSpec {
  // Weighted pick, with weekend-biased merchants temporarily boosted.
  const weightOf = (m: MerchantSpec) =>
    m.weight * (isWeekend && m.weekendBias ? 1 + m.weekendBias : 1);
  const total = isWeekend
    ? MERCHANTS.reduce((s, m) => s + weightOf(m), 0)
    : TOTAL_WEIGHT;

  let roll = r() * total;
  for (const m of MERCHANTS) {
    roll -= weightOf(m);
    if (roll <= 0) return m;
  }
  return MERCHANTS[MERCHANTS.length - 1];
}

function roundish(r: () => number, value: number): number {
  // Real payments cluster on round-ish numbers.
  if (value > 2000) return Math.round(value / 100) * 100;
  if (value > 500) return Math.round(value / 10) * 10;
  return Math.round(value);
}

function ref(r: () => number): string {
  return String(Math.floor(r() * 9e11 + 1e11));
}

export interface SampleDataOptions {
  count?: number;
  year?: number;
  seed?: number;
}

export function generateSampleTransactions(
  options: SampleDataOptions = {},
): Transaction[] {
  const { count = 800, year = WRAPPED_YEAR, seed = 20260101 } = options;
  const r = rng(seed);
  const out: Transaction[] = [];
  let n = 0;
  const nextId = () => `sample-${(n += 1)}`;

  const daysInYear =
    (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86_400_000;

  // 1. Salary credit on the 1st of every month, creeping up after a mid-year raise.
  for (let month = 0; month < 12; month += 1) {
    const base = month < 6 ? 86_000 : 104_000;
    out.push({
      id: nextId(),
      date: new Date(year, month, 1, 10, 12, 0),
      amount: base + Math.round(r() * 1200),
      type: 'credit',
      merchant: 'Acme Technologies Salary',
      rawDescription: `NEFT CR-ACME TECHNOLOGIES PVT LTD-SALARY ${year}${String(
        month + 1,
      ).padStart(2, '0')}`,
    });
  }

  // 2. Rent out on the 3rd.
  for (let month = 0; month < 12; month += 1) {
    out.push({
      id: nextId(),
      date: new Date(year, month, 3, 9, 30, 0),
      amount: 24_500,
      type: 'debit',
      merchant: 'Landlord Rent',
      rawDescription: `UPI/${ref(r)}/RENT ${month + 1}/LANDLORD@okaxis`,
    });
  }

  // 3. Fixed-day subscriptions.
  for (const sub of RECURRING) {
    for (let month = 0; month < 12; month += 1) {
      out.push({
        id: nextId(),
        date: new Date(year, month, sub.day, 6, 15, 0),
        amount: sub.amount,
        type: 'debit',
        merchant: sub.name,
        rawDescription: `UPI/AUTOPAY/${ref(r)}/${sub.name.toUpperCase()} SUBSCRIPTION`,
      });
    }
  }

  // 4. Occasional incoming money from friends (split settlements) and a refund or two.
  const incomingPeople = ['Rahul Sharma', 'Ananya Iyer', 'Vikram Nair', 'Amazon Refund'];
  const incomingCount = Math.max(0, Math.round(count * 0.04));
  for (let i = 0; i < incomingCount; i += 1) {
    const dayOfYear = Math.floor(r() * daysInYear);
    const d = new Date(year, 0, 1 + dayOfYear, 11 + Math.floor(r() * 9), Math.floor(r() * 60));
    const who = incomingPeople[Math.floor(r() * incomingPeople.length)];
    out.push({
      id: nextId(),
      date: d,
      amount: roundish(r, 150 + r() * 3400),
      type: 'credit',
      merchant: who,
      rawDescription: `UPI/CR/${ref(r)}/${who.toUpperCase()}/RECEIVED`,
    });
  }

  // 5. The long tail of everyday debits, filling up to `count`.
  //    December is busier, April quieter — gives the busiest/quietest card something to say.
  const monthMultiplier = [0.9, 0.85, 1.0, 0.7, 0.95, 1.0, 1.05, 1.1, 1.0, 1.15, 1.2, 1.35];
  while (out.length < count) {
    const month = weightedMonth(r, monthMultiplier);
    const dim = new Date(year, month + 1, 0).getDate();
    const day = 1 + Math.floor(r() * dim);
    const d = new Date(year, month, day);
    const isWeekend = d.getDay() === 0 || d.getDay() === 6;
    const m = pickMerchant(r, isWeekend);

    let hour: number;
    if (m.lateNight && r() < m.lateNight) {
      // 23, 0, 1, 2, 3
      const slot = Math.floor(r() * 5);
      hour = slot === 0 ? 23 : slot - 1;
    } else {
      hour = 8 + Math.floor(r() * 14); // 08:00 - 21:59
    }

    const amount = roundish(r, m.range[0] + r() * (m.range[1] - m.range[0]));
    const template = DESCRIPTION_TEMPLATES[Math.floor(r() * DESCRIPTION_TEMPLATES.length)];

    out.push({
      id: nextId(),
      date: new Date(year, month, day, hour, Math.floor(r() * 60), 0),
      amount,
      type: 'debit',
      merchant: m.name,
      rawDescription: template(m.name, ref(r)),
    });
  }

  // 6. One deliberate blow-out day so "most expensive day" has a story.
  const splurgeDay = new Date(year, 9, 18);
  out.push({
    id: nextId(),
    date: new Date(splurgeDay.getFullYear(), 9, 18, 20, 41, 0),
    amount: 42_999,
    type: 'debit',
    merchant: 'Croma',
    rawDescription: `UPI/${ref(r)}/CROMA RETAIL/IPHONE PURCHASE`,
  });
  out.push({
    id: nextId(),
    date: new Date(splurgeDay.getFullYear(), 9, 18, 21, 10, 0),
    amount: 2_480,
    type: 'debit',
    merchant: 'Zomato',
    rawDescription: `UPI/${ref(r)}/ZOMATO/CELEBRATION DINNER`,
  });

  out.sort((a, b) => a.date.getTime() - b.date.getTime());
  return out;
}

function weightedMonth(r: () => number, multipliers: number[]): number {
  const total = multipliers.reduce((s, m) => s + m, 0);
  let roll = r() * total;
  for (let i = 0; i < multipliers.length; i += 1) {
    roll -= multipliers[i];
    if (roll <= 0) return i;
  }
  return 11;
}

/** CSV text for the same sample set — handy for testing the parser end to end. */
export function sampleCsv(options: SampleDataOptions = {}): string {
  const rows = generateSampleTransactions(options);
  const head = 'Date,Description,Debit,Credit';
  const body = rows.map((t) => {
    const d = `${String(t.date.getDate()).padStart(2, '0')}/${String(
      t.date.getMonth() + 1,
    ).padStart(2, '0')}/${t.date.getFullYear()}`;
    const debit = t.type === 'debit' ? t.amount.toFixed(2) : '';
    const credit = t.type === 'credit' ? t.amount.toFixed(2) : '';
    return `${d},"${t.rawDescription.replace(/"/g, '""')}",${debit},${credit}`;
  });
  return [head, ...body].join('\n');
}
