import type { AppData, Transaction } from '../data/types';
import { toAnnual } from './finance/frequency';
import { fixedNames, monthKey } from './finance/transactions';
import { normalizeDescription } from './finance/recurring';
import { goalPlan } from './finance/goals';
import { wishTotals } from './finance/wishlist';
import { loanStatus, monthlySummary } from './summary';
import { monthResult, type MonthResult } from './insights';

export interface YearReview {
  year: number;
  /** True while the year is still running (figures are year-to-date). */
  partial: boolean;
  months: (MonthResult | null)[];
  monthsCounted: number;
  income: number;
  fixed: number;
  spent: number;
  saved: number;
  savingsRate: number;
  best: MonthResult | null;
  worst: MonthResult | null;
  categories: { category: string; amount: number; share: number; previous: number | null }[];
  biggest: Transaction | null;
  movements: number;
  subscriptionsPerYear: number;
  rarelyUsedPerYear: number;
  goalsDone: string[];
  goalsSaved: number;
  netWorth: { from: number; to: number; fromMonth: string } | null;
  debtPaid: number;
  wishSaved: number;
  wishCount: number;
}

/** Years that have any data, newest first (always includes the current year). */
export function reviewYears(data: AppData, today = new Date()): number[] {
  const years = new Set<number>([today.getFullYear()]);
  for (const t of data.transactions ?? []) years.add(Number(t.date.slice(0, 4)));
  for (const s of data.snapshots ?? []) years.add(Number(s.month.slice(0, 4)));
  return [...years].filter((y) => y > 1990 && y <= today.getFullYear()).sort((a, b) => b - a);
}

function oneOffSpending(data: AppData, year: number): Map<string, number> {
  const fixed = fixedNames(data);
  const out = new Map<string, number>();
  for (const t of data.transactions ?? []) {
    if (t.type !== 'expense' || !t.date.startsWith(String(year)) || fixed.has(normalizeDescription(t.description))) continue;
    out.set(t.category, (out.get(t.category) ?? 0) + t.amount);
  }
  return out;
}

export function yearReview(data: AppData, year: number, today = new Date()): YearReview {
  const currentKey = monthKey(today);
  const firsts = [...(data.snapshots ?? []).map((s) => s.month), ...(data.transactions ?? []).map((t) => monthKey(t.date))].sort();
  const first = firsts[0] ?? currentKey;
  const months = Array.from({ length: 12 }, (_, i) => {
    const key = `${year}-${String(i + 1).padStart(2, '0')}`;
    return key > currentKey || key < first ? null : monthResult(data, key, today);
  });
  const counted = months.filter((m): m is MonthResult => m !== null);
  const sum = (f: (m: MonthResult) => number) => counted.reduce((a, m) => a + f(m), 0);
  const income = sum((m) => m.income);
  const saved = sum((m) => m.saved);

  const byCat = oneOffSpending(data, year);
  const prevCat = oneOffSpending(data, year - 1);
  const hasPrev = prevCat.size > 0;
  const totalCat = [...byCat.values()].reduce((a, b) => a + b, 0);
  const categories = [...byCat]
    .sort((a, b) => b[1] - a[1])
    .map(([category, amount]) => ({ category, amount, share: totalCat > 0 ? amount / totalCat : 0, previous: hasPrev ? (prevCat.get(category) ?? 0) : null }));

  const yearTx = (data.transactions ?? []).filter((t) => t.date.startsWith(String(year)));
  const biggest = yearTx.filter((t) => t.type === 'expense').reduce<Transaction | null>((max, t) => (!max || t.amount > max.amount ? t : max), null);

  const goals = data.goals ?? [];
  const goalsDone = goals.filter((g) => goalPlan(g, today).status === 'done').map((g) => g.name);

  // Net worth: first snapshot of the year (or the oldest one in it) against the latest figure.
  const snaps = (data.snapshots ?? []).filter((s) => s.month.startsWith(String(year))).sort((a, b) => a.month.localeCompare(b.month));
  const isCurrent = year === today.getFullYear();
  const endValue = isCurrent ? monthlySummary(data, today).netWorth : snaps.at(-1)?.netWorth;
  const netWorth = snaps.length && endValue !== undefined && (snaps.length > 1 || isCurrent) ? { from: snaps[0].netWorth, to: endValue, fromMonth: snaps[0].month } : null;

  // Debt paid: loan balances at the start of the year against the end (or today).
  const startOfYear = new Date(year, 0, 1);
  const endOfYear = isCurrent ? today : new Date(year, 11, 31);
  const debtPaid = data.loans.reduce((a, l) => {
    if (l.startDate > `${year}-12-31`) return a;
    const before = l.startDate.slice(0, 4) >= String(year) ? l.principal : loanStatus(l, startOfYear).balance;
    return a + Math.max(0, before - loanStatus(l, endOfYear).balance);
  }, 0);

  const wish = wishTotals(data.wishlist ?? [], year);

  return {
    year,
    partial: isCurrent,
    months,
    monthsCounted: counted.length,
    income,
    fixed: sum((m) => m.fixed),
    spent: sum((m) => m.spent),
    saved,
    savingsRate: income > 0 ? saved / income : 0,
    best: counted.reduce<MonthResult | null>((b, m) => (!b || m.saved > b.saved ? m : b), null),
    worst: counted.length > 1 ? counted.reduce<MonthResult | null>((w, m) => (!w || m.saved < w.saved ? m : w), null) : null,
    categories,
    biggest,
    movements: yearTx.length,
    subscriptionsPerYear: data.subscriptions.reduce((a, s) => a + toAnnual(s.amount, s.frequency), 0),
    rarelyUsedPerYear: data.subscriptions.filter((s) => s.rarelyUsed).reduce((a, s) => a + toAnnual(s.amount, s.frequency), 0),
    goalsDone,
    goalsSaved: goals.reduce((a, g) => a + g.saved, 0),
    netWorth,
    debtPaid,
    wishSaved: wish.saved,
    wishCount: wish.savedCount,
  };
}
