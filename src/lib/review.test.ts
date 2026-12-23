import { describe, expect, it } from 'vitest';
import { emptyData, type AppData, type Transaction } from '../data/types';
import { reviewYears, yearReview } from './review';

const today = new Date(2026, 9, 15);
const tx = (date: string, amount: number, category: string, type: Transaction['type'] = 'expense'): Transaction => ({ id: `${date}${amount}${category}`, date, description: category, amount, type, category, source: 'manual' });

const data: AppData = {
  ...emptyData(),
  incomes: [{ id: 'i', name: 'Salário', amount: 2000, frequency: 'monthly' }],
  expenses: [{ id: 'e', name: 'Renda', category: 'Habitação', amount: 800, frequency: 'monthly' }],
  subscriptions: [{ id: 's', name: 'Ginásio', category: 'Ginásio', amount: 30, frequency: 'monthly', nextRenewal: '', rarelyUsed: true }],
  transactions: [tx('2025-12-10', 100, 'Restauração'), tx('2026-08-03', 300, 'Viagens'), tx('2026-09-03', 50, 'Restauração'), tx('2026-10-01', 1200, 'Compras')],
  wishlist: [{ id: 'w', name: 'Consola', price: 450, category: 'Compras', addedAt: '2026-05-01', status: 'dropped', decidedAt: '2026-06-01' }],
};

describe('yearReview', () => {
  it('sums the months with data and finds the best and worst', () => {
    const r = yearReview(data, 2026, today);
    expect(r.partial).toBe(true);
    expect(r.monthsCounted).toBe(10);
    expect(r.income).toBe(20_000);
    expect(r.spent).toBe(1550);
    expect(r.saved).toBe(20_000 - 8300 - 1550);
    expect(r.worst?.month).toBe('2026-10');
    expect(r.biggest?.amount).toBe(1200);
    expect(r.categories[0]).toMatchObject({ category: 'Compras', amount: 1200, previous: 0 });
    expect(r.categories.find((c) => c.category === 'Restauração')?.previous).toBe(100);
    expect(r.rarelyUsedPerYear).toBe(360);
    expect(r.wishSaved).toBe(450);
  });

  it('lists the years with data', () => {
    expect(reviewYears(data, today)).toEqual([2026, 2025]);
  });
});
