import { describe, expect, it } from 'vitest';
import { emptyData, type WishItem } from '../../data/types';
import { hourlyRate, wishState, wishTotals, workTime } from './wishlist';

const item = (over: Partial<WishItem>): WishItem => ({ id: 'w', name: 'Auscultadores', price: 300, category: 'Compras', addedAt: '2026-10-01', status: 'waiting', ...over });

describe('wishState', () => {
  it('counts down 30 days from when the item was added', () => {
    const s = wishState(item({}), new Date(2026, 9, 21, 15));
    expect(s.decideOn).toBe('2026-10-31');
    expect(s.daysLeft).toBe(10);
    expect(s.ready).toBe(false);
    expect(wishState(item({}), new Date(2026, 9, 31, 8)).ready).toBe(true);
  });
});

describe('work time', () => {
  it('turns prices into hours or days of work from the net income', () => {
    const data = { ...emptyData(), incomes: [{ id: 'i', name: 'Salário', amount: 1733.33, frequency: 'monthly' as const }] };
    const rate = hourlyRate(data)!;
    expect(rate).toBeCloseTo(10, 1);
    expect(workTime(5, rate)).toBe('30 min de trabalho');
    expect(workTime(120, rate)).toBe('12 h de trabalho');
    expect(workTime(300, rate)).toBe('3,8 dias de trabalho');
    expect(hourlyRate(emptyData())).toBeNull();
  });
});

describe('wishTotals', () => {
  it('adds up what is waiting, given up and bought', () => {
    const t = wishTotals([item({ id: 'a' }), item({ id: 'b', status: 'dropped', decidedAt: '2026-10-05', price: 80 }), item({ id: 'c', status: 'bought', decidedAt: '2025-12-01', price: 50 })], 2026);
    expect(t).toEqual({ waiting: 300, waitingCount: 1, saved: 80, savedCount: 1, bought: 0, boughtCount: 0 });
  });
});
