import type { AppData, WishItem } from '../../data/types';
import { toMonthly } from './frequency';

/** Days an item waits before the "do you still want it?" question. */
export const WAIT_DAYS = 30;
export const DEFAULT_WORK_HOURS = 40;
const WEEKS_PER_MONTH = 52 / 12;
const DAY = 86_400_000;

const parse = (s: string) => new Date(`${s}T00:00:00`);
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** Net monthly income per hour worked. Null when there is no income. */
export function hourlyRate(data: AppData): number | null {
  const income = data.incomes.reduce((a, i) => a + toMonthly(i.amount, i.frequency), 0);
  const hours = (data.workHoursPerWeek || DEFAULT_WORK_HOURS) * WEEKS_PER_MONTH;
  return income > 0 && hours > 0 ? income / hours : null;
}

/** How long a price takes to earn, e.g. "12 h" or "3 dias de trabalho". */
export function workTime(price: number, rate: number | null, hoursPerWeek = DEFAULT_WORK_HOURS): string | null {
  if (!rate || price <= 0) return null;
  const hours = price / rate;
  const perDay = hoursPerWeek / 5;
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} min de trabalho`;
  if (hours < perDay * 2) return `${Math.round(hours * 10) / 10} h de trabalho`.replace('.', ',');
  return `${Math.round((hours / perDay) * 10) / 10} dias de trabalho`.replace('.', ',');
}

export interface WishState {
  /** Date the question is asked (YYYY-MM-DD). */
  decideOn: string;
  daysLeft: number;
  /** 0–1 share of the waiting period already passed. */
  progress: number;
  ready: boolean;
}

export function wishState(item: WishItem, today = new Date()): WishState {
  const added = parse(item.addedAt);
  const decide = new Date(added.getTime() + WAIT_DAYS * DAY);
  const daysLeft = Math.max(0, Math.ceil((decide.getTime() - startOfDay(today).getTime()) / DAY));
  const iso = `${decide.getFullYear()}-${String(decide.getMonth() + 1).padStart(2, '0')}-${String(decide.getDate()).padStart(2, '0')}`;
  return { decideOn: iso, daysLeft, progress: Math.min(1, (WAIT_DAYS - daysLeft) / WAIT_DAYS), ready: daysLeft === 0 };
}

export interface WishTotals {
  waiting: number;
  waitingCount: number;
  /** Money not spent on things the user decided they didn't want. */
  saved: number;
  savedCount: number;
  bought: number;
  boughtCount: number;
}

export function wishTotals(items: WishItem[], year?: number): WishTotals {
  const inYear = (i: WishItem) => year === undefined || (i.decidedAt ?? i.addedAt).startsWith(String(year));
  const sum = (xs: WishItem[]) => xs.reduce((a, i) => a + i.price, 0);
  const waiting = items.filter((i) => i.status === 'waiting');
  const dropped = items.filter((i) => i.status === 'dropped' && inYear(i));
  const bought = items.filter((i) => i.status === 'bought' && inYear(i));
  return { waiting: sum(waiting), waitingCount: waiting.length, saved: sum(dropped), savedCount: dropped.length, bought: sum(bought), boughtCount: bought.length };
}
