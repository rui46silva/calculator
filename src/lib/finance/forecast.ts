import type { AppData } from '../../data/types';
import { toMonthly } from './frequency';
import { occurrences, upcomingPayments } from './calendar';
import { averageMonthly, fixedNames } from './transactions';
import { normalizeDescription } from './recurring';

export interface ForecastEvent {
  date: string;
  title: string;
  /** Positive = money in, negative = money out. */
  amount: number;
  kind: 'income' | 'loan' | 'subscription' | 'expense' | 'investment';
}

export interface ForecastDay {
  date: string;
  /** Balance at the end of the day. */
  balance: number;
  events: ForecastEvent[];
}

export interface Forecast {
  /** Estimated balance today (start of the forecast). */
  today: number;
  /** Where the starting balance came from. */
  source: 'typed' | 'accounts' | 'none';
  /** The date the typed balance refers to. */
  since?: string;
  /** Day-to-day spending assumed per day (one-off average + fixed costs with no date). */
  daily: number;
  days: ForecastDay[];
  lowest: ForecastDay;
  firstNegative: ForecastDay | null;
  /** Incomes with no pay day set (assumed to arrive on the 1st). */
  missingPayDay: string[];
}

const DAY = 86_400_000;
const AVG_DAYS_PER_MONTH = 30.44;
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const parse = (s: string) => new Date(`${s}T00:00:00`);

/** Bank-account-like assets, used as the starting balance when none was typed in. */
const CASH_TYPES = new Set(['Conta bancária']);

/** Every dated money movement the plan knows about between two days (inclusive). */
export function plannedEvents(data: AppData, from: Date, to: Date): ForecastEvent[] {
  const events: ForecastEvent[] = upcomingPayments(data, from, to).map((e) => ({ date: e.date, title: e.title, amount: -e.amount, kind: e.kind }));
  let firstPayDay: number | null = null;
  for (const income of data.incomes) {
    if (income.frequency === 'weekly') continue; // spread over the days instead
    const day = Math.min(31, Math.max(1, Math.round(income.payDay ?? 1)));
    firstPayDay ??= day;
    // Anchor on a 31-day month so day 29–31 clamp correctly in shorter months.
    for (const d of occurrences(`2000-01-${String(day).padStart(2, '0')}`, 'monthly', from, to)) {
      events.push({ date: iso(d), title: income.name, amount: toMonthly(income.amount, income.frequency), kind: 'income' });
    }
  }
  // Monthly investments usually leave right after the salary arrives.
  const investing = data.investments.reduce((a, i) => a + (i.monthlyContribution || 0), 0);
  if (investing > 0) {
    for (const d of occurrences(`2000-01-${String(firstPayDay ?? 1).padStart(2, '0')}`, 'monthly', from, to)) {
      events.push({ date: iso(d), title: 'Investimentos mensais', amount: -investing, kind: 'investment' });
    }
  }
  return events.sort((a, b) => a.date.localeCompare(b.date) || b.amount - a.amount);
}

/** Spending that has no date: one-off average, fixed costs without a due date, weekly incomes (as negative). */
function dailyFlow(data: AppData, today: Date): number {
  const oneOff = averageMonthly(data.transactions ?? [], today, fixedNames(data));
  const undatedExpenses = data.expenses.filter((e) => !e.dueDate).reduce((a, e) => a + toMonthly(e.amount, e.frequency), 0);
  const undatedSubs = data.subscriptions.filter((s) => !s.nextRenewal).reduce((a, s) => a + toMonthly(s.amount, s.frequency), 0);
  const weeklyIncome = data.incomes.filter((i) => i.frequency === 'weekly').reduce((a, i) => a + toMonthly(i.amount, i.frequency), 0);
  return (oneOff + undatedExpenses + undatedSubs - weeklyIncome) / AVG_DAYS_PER_MONTH;
}

/** Estimated balance today: the typed balance moved forward by what happened since that day. */
function startingBalance(data: AppData, today: Date): Pick<Forecast, 'today' | 'source' | 'since'> {
  const cb = data.cashBalance;
  if (cb && !Number.isNaN(parse(cb.date).getTime())) {
    const since = parse(cb.date);
    if (since >= today) return { today: cb.amount, source: 'typed', since: cb.date };
    const from = new Date(since.getTime() + DAY);
    const planned = plannedEvents(data, from, today).reduce((a, e) => a + e.amount, 0);
    // Registered movements since then (payments of fixed bills are already in the plan).
    const fixed = fixedNames(data);
    const moved = (data.transactions ?? [])
      .filter((t) => t.date > cb.date && t.date <= iso(today) && !(t.type === 'expense' && fixed.has(normalizeDescription(t.description))))
      .reduce((a, t) => a + (t.type === 'income' ? t.amount : -t.amount), 0);
    return { today: cb.amount + planned + moved, source: 'typed', since: cb.date };
  }
  const accounts = (data.assets ?? []).filter((a) => CASH_TYPES.has(a.type));
  if (accounts.length) return { today: accounts.reduce((a, x) => a + x.value, 0), source: 'accounts' };
  return { today: 0, source: 'none' };
}

/** Day-by-day balance for the next `horizon` days. */
export function forecastBalance(data: AppData, now = new Date(), horizon = 60): Forecast {
  const today = startOfDay(now);
  const start = startingBalance(data, today);
  const daily = dailyFlow(data, today);
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate() + horizon);
  const events = plannedEvents(data, new Date(today.getTime() + DAY), end);
  const byDay = new Map<string, ForecastEvent[]>();
  for (const e of events) byDay.set(e.date, [...(byDay.get(e.date) ?? []), e]);

  let balance = start.today;
  const days: ForecastDay[] = [{ date: iso(today), balance, events: [] }];
  for (let i = 1; i <= horizon; i++) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    const key = iso(d);
    const todays = byDay.get(key) ?? [];
    balance += todays.reduce((a, e) => a + e.amount, 0) - daily;
    days.push({ date: key, balance, events: todays });
  }
  const lowest = days.reduce((min, d) => (d.balance < min.balance ? d : min), days[0]);
  return {
    ...start,
    daily,
    days,
    lowest,
    firstNegative: days.find((d) => d.balance < 0) ?? null,
    missingPayDay: data.incomes.filter((i) => i.frequency !== 'weekly' && !i.payDay).map((i) => i.name),
  };
}
