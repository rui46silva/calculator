import { describe, expect, it } from 'vitest';
import { emptyData, type AppData } from '../data/types';
import { remindersFor } from './reminders';

describe('remindersFor', () => {
  it('lists bills coming up, budgets at 80%+ and overdue goals', () => {
    const today = new Date(2026, 9, 10, 9);
    const data: AppData = {
      ...emptyData(),
      subscriptions: [
        { id: 's1', name: 'Netflix', category: 'Streaming', amount: 15.99, frequency: 'monthly', nextRenewal: '2026-10-11', rarelyUsed: false },
        { id: 's2', name: 'Spotify', category: 'Música', amount: 10.99, frequency: 'monthly', nextRenewal: '2026-10-20', rarelyUsed: false },
      ],
      transactions: [{ id: 't', date: '2026-10-03', description: 'Jantar', amount: 90, type: 'expense', category: 'Restauração', source: 'manual' }],
      categoryBudgets: { Restauração: 100, Compras: 50 },
      goals: [{ id: 'g', name: 'Carro', icon: '🚗', target: 1000, saved: 100, targetDate: '2026-09-01' }],
    };
    const r = remindersFor(data, today);
    expect(r.map((x) => x.title)).toEqual(['Netflix vence amanhã', 'Perto do limite: Restauração', 'Meta fora de prazo: Carro']);
    expect(new Set(r.map((x) => x.key)).size).toBe(3);
  });

  it('warns the chosen number of days ahead and again on the day', () => {
    const data: AppData = {
      ...emptyData(),
      expenses: [{ id: 'e', name: 'Luz', category: 'Habitação', amount: 60, frequency: 'monthly', dueDate: '2026-01-15' }],
    };
    const at = (d: number, lead?: number) => remindersFor({ ...data, notifyDaysBefore: lead }, new Date(2026, 9, d, 9));
    expect(at(11)).toEqual([]);
    expect(at(12)[0]).toMatchObject({ title: 'Luz vence daqui a 3 dias', key: 'pay:e:2026-10-15:soon', level: 'soon' });
    expect(at(14)[0].key).toBe('pay:e:2026-10-15:soon'); // same key: not shown twice
    expect(at(15)[0]).toMatchObject({ title: 'Pagar hoje: Luz', key: 'pay:e:2026-10-15:due', level: 'urgent' });
    expect(at(8, 7)[0].title).toBe('Luz vence daqui a 7 dias');
  });

  it('warns when the forecast balance goes negative', () => {
    const data: AppData = {
      ...emptyData(),
      cashBalance: { amount: 100, date: '2026-10-10' },
      expenses: [{ id: 'e', name: 'Renda', category: 'Habitação', amount: 700, frequency: 'monthly', dueDate: '2026-01-20' }],
    };
    expect(remindersFor(data, new Date(2026, 9, 10, 9)).map((r) => r.key)).toContain('balance:2026-10-20');
  });
});
