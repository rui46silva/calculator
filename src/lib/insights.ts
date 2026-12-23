import type { AppData } from '../data/types';
import { toMonthly } from './finance/frequency';
import { goalPlan } from './finance/goals';
import { averageMonthlyByCategory, fixedNames, monthKey } from './finance/transactions';
import { normalizeDescription } from './finance/recurring';
import { loanStatus, monthlySummary } from './summary';

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const clamp01 = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0));

/** Asset types that can be used at short notice (count towards the emergency fund). */
export const LIQUID_TYPES = new Set(['Conta bancária', 'Depósito a prazo', 'Certificados de aforro']);

/** Fixed monthly commitments: bills, subscriptions and active loan instalments. */
export function fixedMonthly(data: AppData, today = new Date()): number {
  const expenses = sum(data.expenses.map((e) => toMonthly(e.amount, e.frequency)));
  const subs = sum(data.subscriptions.map((s) => toMonthly(s.amount, s.frequency)));
  const debt = sum(data.loans.map((l) => loanStatus(l, today)).filter((s) => s.active).map((s) => s.payment));
  return expenses + subs + debt;
}

/** One-off movements of a month (transactions that are not a fixed bill or subscription already counted). */
function oneOffs(data: AppData, key: string) {
  const fixed = fixedNames(data);
  return (data.transactions ?? []).filter((t) => monthKey(t.date) === key && !(t.type === 'expense' && fixed.has(normalizeDescription(t.description))));
}

export interface MonthResult {
  month: string;
  income: number;
  fixed: number;
  spent: number;
  /** income − fixed − spent */
  saved: number;
}

/** What a month actually looked like: planned income and fixed costs plus the movements registered in it. */
export function monthResult(data: AppData, key: string, today = new Date()): MonthResult {
  const s = monthlySummary(data, today);
  const moves = oneOffs(data, key);
  const received = sum(moves.filter((t) => t.type === 'income').map((t) => t.amount));
  const spent = sum(moves.filter((t) => t.type === 'expense').map((t) => t.amount));
  const income = s.income + received;
  const fixed = fixedMonthly(data, today);
  return { month: key, income, fixed, spent, saved: income - fixed - spent };
}

/** First month with any data: the oldest snapshot or movement. */
function firstMonth(data: AppData): string | null {
  const months = [...(data.snapshots ?? []).map((x) => x.month), ...(data.transactions ?? []).map((t) => monthKey(t.date))].sort();
  return months[0] ?? null;
}

/** Jan–Dec of the current year; months before the account had data and future months are null. */
export function yearByMonth(data: AppData, today = new Date()): (MonthResult | null)[] {
  const year = today.getFullYear();
  const current = monthKey(today);
  const first = firstMonth(data) ?? current;
  return Array.from({ length: 12 }, (_, i) => {
    const key = `${year}-${String(i + 1).padStart(2, '0')}`;
    if (key > current || key < first) return null;
    return monthResult(data, key, today);
  });
}

export interface SafeToSpend {
  income: number;
  fixed: number;
  /** Investments and goals planned for this month. */
  saving: number;
  spent: number;
  /** Left for one-off spending until the end of the month (can be negative). */
  left: number;
  daysLeft: number;
  perDay: number;
  /** Share of the one-off budget already used (0–1+). */
  used: number;
}

/** How much can still be spent this month without touching fixed costs, investments or goals. */
export function safeToSpend(data: AppData, today = new Date()): SafeToSpend {
  const r = monthResult(data, monthKey(today), today);
  const investing = sum(data.investments.map((i) => i.monthlyContribution));
  const goals = sum((data.goals ?? []).map((g) => goalPlan(g, today)).filter((p) => p.status === 'active').map((p) => p.monthly));
  const saving = investing + goals;
  const budget = r.income - r.fixed - saving;
  const left = budget - r.spent;
  const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const daysLeft = lastDay - today.getDate() + 1;
  return {
    income: r.income,
    fixed: r.fixed,
    saving,
    spent: r.spent,
    left,
    daysLeft,
    perDay: left > 0 ? left / daysLeft : 0,
    used: budget > 0 ? r.spent / budget : r.spent > 0 ? 1 : 0,
  };
}

export interface Pillar {
  key: 'savings' | 'effort' | 'emergency' | 'pace' | 'investing';
  label: string;
  /** 0–1 */
  score: number;
  value: string;
  explain: string;
  href: string;
}

export interface Health {
  /** 0–100, or null when there is not enough data (no income). */
  score: number | null;
  label: string;
  pillars: Pillar[];
}

const pct = (n: number) => `${Math.round(n * 100)}%`;

/** A 0–100 financial health score from five simple, explainable pillars. */
export function financialHealth(data: AppData, today = new Date()): Health {
  const s = monthlySummary(data, today);
  if (s.income <= 0) return { score: null, label: 'Sem dados', pillars: [] };
  const pillars: Pillar[] = [];

  const rate = s.balance / s.income;
  pillars.push({
    key: 'savings',
    label: 'Poupança',
    score: clamp01(rate / 0.2),
    value: pct(rate),
    explain: rate >= 0.2 ? 'Poupas pelo menos 20% do rendimento.' : `O ideal é poupar 20% (${Math.round(s.income * 0.2)} €/mês).`,
    href: '/plano',
  });

  const effort = s.debt / s.income;
  pillars.push({
    key: 'effort',
    label: 'Taxa de esforço',
    score: clamp01((0.5 - effort) / (0.5 - 0.15)),
    value: pct(effort),
    explain: effort <= 0.15 ? 'Prestações bem abaixo do limite.' : effort <= 0.35 ? 'Prestações dentro do limite de 35%.' : 'Prestações acima de 35% do rendimento: risco elevado.',
    href: '/creditos',
  });

  const essentials = fixedMonthly(data, today);
  const liquid = Math.max(sum((data.assets ?? []).filter((a) => LIQUID_TYPES.has(a.type)).map((a) => a.value)), data.budgetRule?.emergencyFund ?? 0);
  const targetMonths = data.budgetRule?.emergencyMonths || 6;
  const months = essentials > 0 ? liquid / essentials : liquid > 0 ? targetMonths : 0;
  pillars.push({
    key: 'emergency',
    label: 'Fundo de emergência',
    score: clamp01(months / targetMonths),
    value: `${months.toLocaleString('pt-PT', { maximumFractionDigits: 1 })} meses`,
    explain: months >= targetMonths ? `Cobre ${targetMonths} meses de despesas fixas.` : `Objetivo: ${targetMonths} meses de despesas fixas em contas ou depósitos.`,
    href: '/patrimonio',
  });

  const key = monthKey(today);
  const avg = sum([...averageMonthlyByCategory(data.transactions ?? [], today, fixedNames(data)).values()]);
  const spent = sum(oneOffs(data, key).filter((t) => t.type === 'expense').map((t) => t.amount));
  if (avg > 0) {
    const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
    const expected = avg * (today.getDate() / lastDay);
    const ratio = expected > 0 ? spent / expected : 0;
    pillars.push({
      key: 'pace',
      label: 'Gastos do mês',
      score: clamp01((1.5 - ratio) / 0.5),
      value: ratio <= 1 ? 'No ritmo' : `+${pct(ratio - 1)}`,
      explain: ratio <= 1 ? 'Estás a gastar ao ritmo habitual ou abaixo.' : 'Estás a gastar mais depressa do que costumas.',
      href: '/movimentos',
    });
  }

  const investing = sum(data.investments.map((i) => i.monthlyContribution));
  const investRate = investing / s.income;
  pillars.push({
    key: 'investing',
    label: 'Investimento',
    score: clamp01(investRate / 0.1),
    value: pct(investRate),
    explain: investRate >= 0.1 ? 'Investes pelo menos 10% do rendimento.' : 'Investir 10% do rendimento por mês faz crescer o património.',
    href: '/investimentos',
  });

  const score = Math.round((sum(pillars.map((p) => p.score)) / pillars.length) * 100);
  const label = score >= 80 ? 'Excelente' : score >= 60 ? 'Boa' : score >= 40 ? 'Razoável' : 'Precisa de atenção';
  return { score, label, pillars };
}

export interface Tip {
  /** Monthly euros this tip could free up (0 when it isn't about money saved). */
  monthly: number;
  title: string;
  body: string;
  href: string;
}

/** Concrete ways to improve, biggest monthly impact first. */
export function savingTips(data: AppData, today = new Date()): Tip[] {
  const tips: Tip[] = [];
  const rarely = data.subscriptions.filter((x) => x.rarelyUsed);
  if (rarely.length) {
    const monthly = sum(rarely.map((x) => toMonthly(x.amount, x.frequency)));
    tips.push({
      monthly,
      title: `Cancela ${rarely.length === 1 ? '1 subscrição' : `${rarely.length} subscrições`} que quase não usas`,
      body: `${rarely.map((x) => x.name).join(', ')}: ${Math.round(monthly * 12)} € por ano.`,
      href: '/subscricoes',
    });
  }

  // Categories where this month is clearly above the usual pace.
  const key = monthKey(today);
  const avg = averageMonthlyByCategory(data.transactions ?? [], new Date(today.getFullYear(), today.getMonth(), 0), fixedNames(data));
  const now = new Map<string, number>();
  for (const t of oneOffs(data, key)) if (t.type === 'expense') now.set(t.category, (now.get(t.category) ?? 0) + t.amount);
  for (const [cat, spent] of now) {
    const usual = avg.get(cat) ?? 0;
    if (usual >= 20 && spent > usual * 1.25) {
      tips.push({
        monthly: spent - usual,
        title: `${cat}: ${Math.round((spent / usual - 1) * 100)}% acima do habitual`,
        body: `Já gastaste ${Math.round(spent)} € este mês; costumas gastar ${Math.round(usual)} €.`,
        href: '/movimentos',
      });
    }
  }

  const s = monthlySummary(data, today);
  const expensive = [...data.loans]
    .map((l) => ({ l, st: loanStatus(l, today) }))
    .filter(({ l, st }) => st.active && l.annualRate >= 0.08)
    .sort((a, b) => b.l.annualRate - a.l.annualRate)[0];
  if (expensive) {
    tips.push({
      monthly: (expensive.st.balance * expensive.l.annualRate) / 12,
      title: `Amortiza primeiro "${expensive.l.name}"`,
      body: `Tem uma taxa de ${(expensive.l.annualRate * 100).toLocaleString('pt-PT', { maximumFractionDigits: 1 })}%: cada euro amortizado rende mais do que quase qualquer investimento.`,
      href: '/creditos',
    });
  }

  if (s.income > 0 && s.balance > 0 && !data.investments.some((i) => i.monthlyContribution > 0)) {
    tips.push({
      monthly: 0,
      title: 'Põe a sobra a trabalhar',
      body: `Sobram-te cerca de ${Math.round(s.balance)} € por mês. Vê no Plano 50/30/20 quanto podes investir com segurança.`,
      href: '/plano',
    });
  }

  return tips.sort((a, b) => b.monthly - a.monthly);
}

/** Change in net worth since the first snapshot of this year (or the oldest one). */
export function netWorthChange(data: AppData, today = new Date()): { from: string; change: number } | null {
  const snaps = data.snapshots ?? [];
  if (snaps.length < 2) return null;
  const year = String(today.getFullYear());
  const start = snaps.find((x) => x.month.startsWith(year) && x.month < monthKey(today)) ?? snaps[0];
  const nowValue = monthlySummary(data, today).netWorth;
  if (start.month === monthKey(today)) return null;
  return { from: start.month, change: nowValue - start.netWorth };
}
