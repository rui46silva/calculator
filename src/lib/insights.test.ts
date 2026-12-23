import { describe, expect, it } from 'vitest';
import { emptyData, type AppData, type Transaction } from '../data/types';
import { financialHealth, monthResult, safeToSpend, savingTips, yearByMonth } from './insights';

const today = new Date(2026, 9, 15); // 15 Oct 2026

const tx = (date: string, amount: number, category = 'Restaurantes', type: Transaction['type'] = 'expense', description = category): Transaction => ({
  id: `${date}-${amount}-${category}`,
  date,
  description,
  amount,
  type,
  category,
  source: 'manual',
});

const base = (): AppData => ({
  ...emptyData(),
  updatedAt: 1,
  incomes: [{ id: 'i', name: 'Salário', amount: 2000, frequency: 'monthly' }],
  expenses: [{ id: 'e', name: 'Renda', category: 'Habitação', amount: 800, frequency: 'monthly' }],
  subscriptions: [{ id: 's', name: 'Ginásio', category: 'Ginásio', amount: 40, frequency: 'monthly', nextRenewal: '', rarelyUsed: true }],
});

describe('monthResult', () => {
  it('adds registered movements to the fixed plan and skips payments of fixed bills', () => {
    const data = { ...base(), transactions: [tx('2026-10-02', 60), tx('2026-10-05', 100, 'Extra', 'income'), tx('2026-10-03', 40, 'Ginásio', 'expense', 'Ginásio')] };
    const r = monthResult(data, '2026-10', today);
    expect(r.income).toBe(2100);
    expect(r.fixed).toBe(840);
    expect(r.spent).toBe(60);
    expect(r.saved).toBe(1200);
  });
});

describe('yearByMonth', () => {
  it('leaves months before the first data and future months empty', () => {
    const data = { ...base(), transactions: [tx('2026-08-10', 50)] };
    const months = yearByMonth(data, today);
    expect(months.slice(0, 7).every((m) => m === null)).toBe(true);
    expect(months[7]?.saved).toBe(2000 - 840 - 50);
    expect(months[9]?.saved).toBe(1160);
    expect(months[10]).toBeNull();
  });
});

describe('safeToSpend', () => {
  it('subtracts fixed costs, investments, goals and what was already spent', () => {
    const data: AppData = {
      ...base(),
      investments: [{ id: 'v', name: 'ETF', assetClass: 'ETF', invested: 0, currentValue: 0, monthlyContribution: 200 }],
      goals: [{ id: 'g', name: 'Férias', icon: '🏖', target: 1000, saved: 0, targetDate: '2027-02-15' }],
      transactions: [tx('2026-10-02', 160)],
    };
    const s = safeToSpend(data, today);
    expect(s.saving).toBe(450); // 200 + 1000 over 4 months
    expect(s.left).toBe(2000 - 840 - 450 - 160);
    expect(s.daysLeft).toBe(17);
    expect(s.perDay).toBeCloseTo(550 / 17, 5);
  });
});

describe('financialHealth', () => {
  it('needs an income', () => {
    expect(financialHealth(emptyData(), today).score).toBeNull();
  });

  it('scores a solid situation high and a stretched one low', () => {
    const solid: AppData = {
      ...base(),
      assets: [{ id: 'a', name: 'Conta', type: 'Conta bancária', value: 6000 }],
      investments: [{ id: 'v', name: 'ETF', assetClass: 'ETF', invested: 0, currentValue: 0, monthlyContribution: 250 }],
    };
    const stretched: AppData = {
      ...base(),
      loans: [{ id: 'l', name: 'Casa', type: 'Habitação', principal: 200_000, annualRate: 0.04, months: 240, startDate: '2024-01-01' }],
    };
    const good = financialHealth(solid, today);
    const bad = financialHealth(stretched, today);
    expect(good.score).toBeGreaterThanOrEqual(80);
    expect(bad.score).toBeLessThan(40);
    expect(bad.pillars.find((p) => p.key === 'effort')!.score).toBeLessThan(0.5);
  });
});

describe('savingTips', () => {
  it('ranks rarely used subscriptions and above-average categories by monthly impact', () => {
    const data: AppData = {
      ...base(),
      transactions: [tx('2026-07-10', 100), tx('2026-08-10', 100), tx('2026-09-10', 100), tx('2026-10-05', 220)],
    };
    const tips = savingTips(data, today);
    expect(tips[0].title).toContain('Restaurantes');
    expect(tips[0].monthly).toBeCloseTo(120, 0);
    expect(tips[1].title).toContain('subscrição');
    expect(tips[1].monthly).toBe(40);
  });
});
