import { describe, expect, it } from 'vitest';
import { emptyData, type AppData } from '../../data/types';
import { forecastBalance, plannedEvents } from './forecast';

const today = new Date(2026, 9, 15); // 15 Oct 2026

const base = (): AppData => ({
  ...emptyData(),
  incomes: [{ id: 'i', name: 'Salário', amount: 2000, frequency: 'monthly', payDay: 25 }],
  expenses: [{ id: 'e', name: 'Renda', category: 'Habitação', amount: 800, frequency: 'monthly', dueDate: '2026-01-08' }],
  cashBalance: { amount: 500, date: '2026-10-15' },
});

describe('plannedEvents', () => {
  it('places salaries on their pay day and bills on their due day', () => {
    const ev = plannedEvents(base(), new Date(2026, 9, 16), new Date(2026, 10, 30));
    expect(ev.map((e) => [e.date, e.amount])).toEqual([
      ['2026-10-25', 2000],
      ['2026-11-08', -800],
      ['2026-11-25', 2000],
    ]);
  });

  it('clamps day 31 to short months', () => {
    const data = { ...base(), incomes: [{ id: 'i', name: 'Salário', amount: 1000, frequency: 'monthly' as const, payDay: 31 }] };
    expect(plannedEvents(data, new Date(2026, 10, 1), new Date(2026, 10, 30)).find((e) => e.kind === 'income')?.date).toBe('2026-11-30');
  });
});

describe('forecastBalance', () => {
  it('runs the balance forward and finds the lowest point and first negative day', () => {
    const data: AppData = { ...base(), cashBalance: { amount: 100, date: '2026-10-15' }, expenses: [{ id: 'e', name: 'Renda', category: 'Habitação', amount: 800, frequency: 'monthly', dueDate: '2026-01-20' }] };
    const f = forecastBalance(data, today, 30);
    expect(f.today).toBe(100);
    expect(f.daily).toBe(0);
    expect(f.lowest.date).toBe('2026-10-20');
    expect(f.lowest.balance).toBe(-700);
    expect(f.firstNegative?.date).toBe('2026-10-20');
    expect(f.days.at(-1)?.balance).toBe(1300);
  });

  it('moves an older typed balance forward with what happened since', () => {
    const data: AppData = {
      ...base(),
      cashBalance: { amount: 1000, date: '2026-10-05' },
      transactions: [{ id: 't', date: '2026-10-10', description: 'Jantar', amount: 50, type: 'expense', category: 'Restaurantes', source: 'manual' }],
    };
    // 1000 − rent on the 8th − 50 dinner
    expect(forecastBalance(data, today, 10).today).toBe(150);
  });

  it('spreads average one-off spending over the days and flags incomes with no pay day', () => {
    const data: AppData = {
      ...base(),
      incomes: [{ id: 'i', name: 'Salário', amount: 2000, frequency: 'monthly' }],
      transactions: [{ id: 't', date: '2026-09-20', description: 'Compras', amount: 304.4, type: 'expense', category: 'Compras', source: 'manual' }],
    };
    const f = forecastBalance(data, today, 5);
    expect(f.daily).toBeCloseTo(304.4 / 3 / 30.44, 5);
    expect(f.missingPayDay).toEqual(['Salário']);
  });
});
