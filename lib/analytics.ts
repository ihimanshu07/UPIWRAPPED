import { categorizeAll } from './categorize';
import type { Category, CategorizedTransaction, Transaction } from './types';

/**
 * Every number any card shows is computed here, by a pure function, from a
 * Transaction[]. No React, no store, no Date.now(). All of it unit tested.
 *
 * Convention: "spend" always means debits only. Credits are reported
 * separately and never net off against spend.
 */

export const LATE_NIGHT_START_HOUR = 23;
export const LATE_NIGHT_END_HOUR = 4;

export interface CategoryTotal {
  category: Category;
  total: number;
  count: number;
  /** Share of total spend, 0..100. */
  percent: number;
}

export interface MerchantTotal {
  merchant: string;
  total: number;
  count: number;
}

export interface DayTotal {
  /** Local-midnight Date for the day. */
  date: Date;
  total: number;
  count: number;
  /** The single largest debit on that day. */
  largest: CategorizedTransaction | null;
  /** Where most of that day's money went. */
  topCategory: Category | null;
}

export interface MonthTotal {
  /** 0 = January. */
  month: number;
  total: number;
  count: number;
}

export function debitsOf(txns: CategorizedTransaction[]): CategorizedTransaction[] {
  return txns.filter((t) => t.type === 'debit');
}

export function creditsOf(txns: CategorizedTransaction[]): CategorizedTransaction[] {
  return txns.filter((t) => t.type === 'credit');
}

export function sumAmount(txns: Transaction[]): number {
  return txns.reduce((s, t) => s + t.amount, 0);
}

export function totalSpent(txns: CategorizedTransaction[]): number {
  return sumAmount(debitsOf(txns));
}

export function totalReceived(txns: CategorizedTransaction[]): number {
  return sumAmount(creditsOf(txns));
}

/** Card 3. Spend by category, biggest first, with percentage of total spend. */
export function categoryTotals(txns: CategorizedTransaction[]): CategoryTotal[] {
  const debits = debitsOf(txns);
  const total = sumAmount(debits);
  const map = new Map<Category, { total: number; count: number }>();

  for (const t of debits) {
    const entry = map.get(t.category) ?? { total: 0, count: 0 };
    entry.total += t.amount;
    entry.count += 1;
    map.set(t.category, entry);
  }

  return [...map.entries()]
    .map(([category, v]) => ({
      category,
      total: v.total,
      count: v.count,
      percent: total > 0 ? (v.total / total) * 100 : 0,
    }))
    .sort((a, b) => b.total - a.total || a.category.localeCompare(b.category));
}

export function topCategories(
  txns: CategorizedTransaction[],
  n = 3,
): CategoryTotal[] {
  return categoryTotals(txns).slice(0, n);
}

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

/** Card 4. The day the most money left the account. */
export function dayTotals(txns: CategorizedTransaction[]): DayTotal[] {
  const groups = new Map<string, CategorizedTransaction[]>();
  for (const t of debitsOf(txns)) {
    const key = dayKey(t.date);
    const list = groups.get(key);
    if (list) list.push(t);
    else groups.set(key, [t]);
  }

  return [...groups.values()]
    .map((list) => {
      const total = sumAmount(list);
      const largest = list.reduce(
        (max: CategorizedTransaction | null, t) =>
          !max || t.amount > max.amount ? t : max,
        null,
      );
      const byCategory = new Map<Category, number>();
      for (const t of list) {
        byCategory.set(t.category, (byCategory.get(t.category) ?? 0) + t.amount);
      }
      const topCategory =
        [...byCategory.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
      const first = list[0].date;

      return {
        date: new Date(first.getFullYear(), first.getMonth(), first.getDate()),
        total,
        count: list.length,
        largest,
        topCategory,
      };
    })
    .sort((a, b) => b.total - a.total || a.date.getTime() - b.date.getTime());
}

export function mostExpensiveDay(txns: CategorizedTransaction[]): DayTotal | null {
  return dayTotals(txns)[0] ?? null;
}

/** True for 23:00–03:59 local time. */
export function isLateNight(d: Date): boolean {
  const h = d.getHours();
  return h >= LATE_NIGHT_START_HOUR || h < LATE_NIGHT_END_HOUR;
}

export interface LateNightStats {
  count: number;
  total: number;
  /** Share of all debits, 0..100. */
  percent: number;
  /** Who they pay most often after 11 PM. */
  topMerchant: MerchantTotal | null;
  /** The single latest-hour transaction, for the supporting line. */
  peakHour: number | null;
}

/** Card 5. */
export function lateNightStats(txns: CategorizedTransaction[]): LateNightStats {
  const debits = debitsOf(txns);
  const late = debits.filter((t) => isLateNight(t.date));
  const byHour = new Map<number, number>();
  for (const t of late) {
    byHour.set(t.date.getHours(), (byHour.get(t.date.getHours()) ?? 0) + 1);
  }
  const peakHour =
    [...byHour.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? null;

  return {
    count: late.length,
    total: sumAmount(late),
    percent: debits.length ? (late.length / debits.length) * 100 : 0,
    topMerchant: merchantTotals(late)[0] ?? null,
    peakHour,
  };
}

/** Card 6. Spend grouped by counterparty. */
export function merchantTotals(txns: CategorizedTransaction[]): MerchantTotal[] {
  const map = new Map<string, { total: number; count: number }>();
  for (const t of debitsOf(txns)) {
    const entry = map.get(t.merchant) ?? { total: 0, count: 0 };
    entry.total += t.amount;
    entry.count += 1;
    map.set(t.merchant, entry);
  }
  return [...map.entries()]
    .map(([merchant, v]) => ({ merchant, ...v }))
    .sort((a, b) => b.count - a.count || b.total - a.total || a.merchant.localeCompare(b.merchant));
}

/** Most-paid by number of payments — "most paid" reads as frequency, not size. */
export function topMerchantByCount(txns: CategorizedTransaction[]): MerchantTotal | null {
  return merchantTotals(txns)[0] ?? null;
}

export function topMerchantByTotal(txns: CategorizedTransaction[]): MerchantTotal | null {
  return [...merchantTotals(txns)].sort((a, b) => b.total - a.total)[0] ?? null;
}

/** Card 7. Always 12 entries, so the chart never has gaps. */
export function monthTotals(txns: CategorizedTransaction[]): MonthTotal[] {
  const months: MonthTotal[] = Array.from({ length: 12 }, (_, month) => ({
    month,
    total: 0,
    count: 0,
  }));
  for (const t of debitsOf(txns)) {
    const m = months[t.date.getMonth()];
    m.total += t.amount;
    m.count += 1;
  }
  return months;
}

export interface MonthExtremes {
  months: MonthTotal[];
  busiest: MonthTotal | null;
  quietest: MonthTotal | null;
}

/** Busiest / quietest by number of transactions; empty months are ignored. */
export function monthExtremes(txns: CategorizedTransaction[]): MonthExtremes {
  const months = monthTotals(txns);
  const active = months.filter((m) => m.count > 0);
  if (!active.length) return { months, busiest: null, quietest: null };

  const busiest = active.reduce((a, b) => (b.count > a.count ? b : a));
  const quietest = active.reduce((a, b) => (b.count < a.count ? b : a));
  return { months, busiest, quietest };
}

export interface WeekdayStats {
  /** 0 = Sunday, matching Date.getDay(). */
  counts: number[];
  totals: number[];
  weekendSpend: number;
  weekdaySpend: number;
  /** Share of spend falling on Sat/Sun, 0..100. */
  weekendPercent: number;
}

export function weekdayStats(txns: CategorizedTransaction[]): WeekdayStats {
  const counts = Array(7).fill(0) as number[];
  const totals = Array(7).fill(0) as number[];
  for (const t of debitsOf(txns)) {
    const d = t.date.getDay();
    counts[d] += 1;
    totals[d] += t.amount;
  }
  const weekendSpend = totals[0] + totals[6];
  const weekdaySpend = totals.reduce((s, v) => s + v, 0) - weekendSpend;
  const all = weekendSpend + weekdaySpend;
  return {
    counts,
    totals,
    weekendSpend,
    weekdaySpend,
    weekendPercent: all > 0 ? (weekendSpend / all) * 100 : 0,
  };
}

/** Merchants charged on 6+ distinct months at a similar amount — i.e. subscriptions. */
export function recurringMerchants(txns: CategorizedTransaction[]): MerchantTotal[] {
  const byMerchant = new Map<string, CategorizedTransaction[]>();
  for (const t of debitsOf(txns)) {
    const list = byMerchant.get(t.merchant);
    if (list) list.push(t);
    else byMerchant.set(t.merchant, [t]);
  }

  const out: MerchantTotal[] = [];
  for (const [merchant, list] of byMerchant) {
    const months = new Set(list.map((t) => t.date.getMonth()));
    if (months.size < 6) continue;
    const amounts = list.map((t) => t.amount);
    const mean = amounts.reduce((s, v) => s + v, 0) / amounts.length;
    const spread = Math.max(...amounts) - Math.min(...amounts);
    // Charged most months, always about the same size.
    if (mean > 0 && spread <= mean * 0.25) {
      out.push({ merchant, total: sumAmount(list), count: list.length });
    }
  }
  return out.sort((a, b) => b.total - a.total);
}

export function biggestTransaction(
  txns: CategorizedTransaction[],
): CategorizedTransaction | null {
  return debitsOf(txns).reduce(
    (max: CategorizedTransaction | null, t) => (!max || t.amount > max.amount ? t : max),
    null,
  );
}

export function averageTransaction(txns: CategorizedTransaction[]): number {
  const debits = debitsOf(txns);
  return debits.length ? sumAmount(debits) / debits.length : 0;
}

export function activeDayCount(txns: CategorizedTransaction[]): number {
  return new Set(debitsOf(txns).map((t) => dayKey(t.date))).size;
}

export function dateRange(
  txns: CategorizedTransaction[],
): { from: Date; to: Date } | null {
  if (!txns.length) return null;
  const times = txns.map((t) => t.date.getTime());
  return { from: new Date(Math.min(...times)), to: new Date(Math.max(...times)) };
}

/** The year the statement is mostly about — whichever year has the most rows. */
export function dominantYear(txns: CategorizedTransaction[]): number | null {
  if (!txns.length) return null;
  const counts = new Map<number, number>();
  for (const t of txns) {
    const y = t.date.getFullYear();
    counts.set(y, (counts.get(y) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0];
}

/** How much calendar the statement actually covers. */
export type PeriodKind = 'year' | 'months' | 'month';

export interface Period {
  kind: PeriodKind;
  /** "2026", "Nov 2026", "Jan - Mar 2026" — whatever is true of the data. */
  label: string;
  /** Distinct calendar months that contain at least one transaction. */
  monthCount: number;
  /** Month indices present, ascending. */
  months: number[];
}

/**
 * A statement is not always a year. Describe what it really covers so the
 * cards can say "Your November" instead of pretending to be a year in review.
 */
export function describePeriod(txns: CategorizedTransaction[]): Period {
  if (!txns.length) {
    return { kind: 'year', label: '', monthCount: 0, months: [] };
  }

  const present = [...new Set(txns.map((t) => t.date.getMonth()))].sort((a, b) => a - b);
  const year = dominantYear(txns);
  const yearLabel = year === null ? '' : String(year);

  if (present.length >= 10) {
    return { kind: 'year', label: yearLabel, monthCount: present.length, months: present };
  }

  if (present.length === 1) {
    const name = new Intl.DateTimeFormat('en-IN', { month: 'long' }).format(
      new Date(year ?? 2026, present[0], 1),
    );
    return {
      kind: 'month',
      label: `${name} ${yearLabel}`.trim(),
      monthCount: 1,
      months: present,
    };
  }

  const short = (m: number) =>
    new Intl.DateTimeFormat('en-IN', { month: 'short' }).format(new Date(year ?? 2026, m, 1));

  return {
    kind: 'months',
    label: `${short(present[0])} - ${short(present[present.length - 1])} ${yearLabel}`.trim(),
    monthCount: present.length,
    months: present,
  };
}

/** Busiest / quietest weekday, for statements too short for a month chart. */
export interface WeekdayExtremes {
  busiest: number | null;
  quietest: number | null;
}

export function weekdayExtremes(txns: CategorizedTransaction[]): WeekdayExtremes {
  const { counts } = weekdayStats(txns);
  const active = counts
    .map((count, day) => ({ count, day }))
    .filter((d) => d.count > 0);
  if (!active.length) return { busiest: null, quietest: null };
  return {
    busiest: active.reduce((a, b) => (b.count > a.count ? b : a)).day,
    quietest: active.reduce((a, b) => (b.count < a.count ? b : a)).day,
  };
}

/**
 * Everything the story needs, computed once.
 * Cards read fields off this object; they never recompute.
 */
export interface WrappedData {
  transactions: CategorizedTransaction[];
  year: number | null;
  /** What the statement actually covers: a year, a few months, or one month. */
  period: Period;
  transactionCount: number;
  debitCount: number;
  creditCount: number;
  totalSpent: number;
  totalReceived: number;
  categories: CategoryTotal[];
  topCategories: CategoryTotal[];
  mostExpensiveDay: DayTotal | null;
  lateNight: LateNightStats;
  topMerchantByCount: MerchantTotal | null;
  topMerchantByTotal: MerchantTotal | null;
  merchants: MerchantTotal[];
  months: MonthTotal[];
  busiestMonth: MonthTotal | null;
  quietestMonth: MonthTotal | null;
  weekday: WeekdayStats;
  weekdayExtremes: WeekdayExtremes;
  recurring: MerchantTotal[];
  biggest: CategorizedTransaction | null;
  average: number;
  activeDays: number;
  uniqueMerchants: number;
  range: { from: Date; to: Date } | null;
}

export function buildWrapped(transactions: Transaction[]): WrappedData {
  const categorized = categorizeAll(transactions);
  const extremes = monthExtremes(categorized);
  const merchants = merchantTotals(categorized);

  return {
    transactions: categorized,
    year: dominantYear(categorized),
    period: describePeriod(categorized),
    transactionCount: categorized.length,
    debitCount: debitsOf(categorized).length,
    creditCount: creditsOf(categorized).length,
    totalSpent: totalSpent(categorized),
    totalReceived: totalReceived(categorized),
    categories: categoryTotals(categorized),
    topCategories: topCategories(categorized, 3),
    mostExpensiveDay: mostExpensiveDay(categorized),
    lateNight: lateNightStats(categorized),
    topMerchantByCount: merchants[0] ?? null,
    topMerchantByTotal: topMerchantByTotal(categorized),
    merchants,
    months: extremes.months,
    busiestMonth: extremes.busiest,
    quietestMonth: extremes.quietest,
    weekday: weekdayStats(categorized),
    weekdayExtremes: weekdayExtremes(categorized),
    recurring: recurringMerchants(categorized),
    biggest: biggestTransaction(categorized),
    average: averageTransaction(categorized),
    activeDays: activeDayCount(categorized),
    uniqueMerchants: merchants.length,
    range: dateRange(categorized),
  };
}
