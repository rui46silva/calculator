import type { AppData } from '../data/types';
import { budgetStatus } from './finance/budgets';
import { upcomingPayments } from './finance/calendar';
import { goalPlan } from './finance/goals';
import { monthKey } from './finance/transactions';
import { wishState } from './finance/wishlist';
import { forecastBalance } from './finance/forecast';
import { cardNameFor } from './finance/cards';

export const DEFAULT_NOTIFY_DAYS = 3;

export interface Reminder {
  /** Stable per event and day, so each reminder is shown once. */
  key: string;
  title: string;
  body: string;
  url: string;
  /** For the in-app list: bills due today and money problems first. */
  level: 'urgent' | 'soon' | 'info';
}

const eur = new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' });

const DAY = 86_400_000;
const parse = (s: string) => new Date(`${s}T00:00:00`);

function whenLabel(days: number): string {
  return days === 0 ? 'hoje' : days === 1 ? 'amanhã' : `daqui a ${days} dias`;
}

/**
 * Things worth a notification today: bills coming up (from `notifyDaysBefore` days ahead, and again on the
 * day), budgets at 80%+, a balance that would go negative, wishlist decisions and overdue goals.
 * Keys are stable, so each one is shown once per device.
 */
export function remindersFor(data: AppData, today = new Date()): Reminder[] {
  const day = `${monthKey(today)}-${String(today.getDate()).padStart(2, '0')}`;
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const lead = Math.max(0, Math.min(14, data.notifyDaysBefore ?? DEFAULT_NOTIFY_DAYS));
  const until = new Date(start.getFullYear(), start.getMonth(), start.getDate() + lead);
  const out: Reminder[] = [];

  for (const e of upcomingPayments(data, start, until)) {
    const days = Math.round((parse(e.date).getTime() - start.getTime()) / DAY);
    const stage = days === 0 ? 'due' : 'soon';
    out.push({
      key: `pay:${e.sourceId}:${e.date}:${stage}`,
      title: days === 0 ? `Pagar hoje: ${e.title}` : `${e.title} vence ${whenLabel(days)}`,
      body: (() => {
        const card = cardNameFor(data, e.sourceId);
        return `${eur.format(e.amount)} a ${e.date.slice(8, 10)}/${e.date.slice(5, 7)}${card ? ` no cartão ${card}` : ''}. Confirma que tens saldo${card ? ' nesse cartão' : ' na conta'}.`;
      })(),
      url: '/calendario',
      level: days === 0 ? 'urgent' : 'soon',
    });
  }
  const negative = forecastBalance(data, today, 14).firstNegative;
  if (negative && data.cashBalance) {
    out.push({
      key: `balance:${negative.date}`,
      title: 'A conta pode ficar negativa',
      body: `Previsão de ${eur.format(negative.balance)} a ${negative.date.slice(8, 10)}/${negative.date.slice(5, 7)}.`,
      url: '/previsao',
      level: 'urgent',
    });
  }
  for (const b of budgetStatus(data.transactions ?? [], data.categoryBudgets, monthKey(today), today)) {
    if (b.level === 'ok') continue;
    out.push({
      key: `budget:${b.category}:${monthKey(today)}:${b.level}`,
      title: b.level === 'over' ? `Orçamento ultrapassado: ${b.category}` : `Perto do limite: ${b.category}`,
      body: `${eur.format(b.spent)} de ${eur.format(b.limit)} este mês.`,
      url: '/movimentos',
      level: b.level === 'over' ? 'urgent' : 'soon',
    });
  }
  for (const w of data.wishlist ?? []) {
    if (w.status !== 'waiting' || !wishState(w, today).ready) continue;
    out.push({ key: `wish:${w.id}`, title: `Ainda queres: ${w.name}?`, body: `Passaram 30 dias. Decide se compras (${eur.format(w.price)}) ou se poupas o dinheiro.`, url: '/desejos', level: 'info' });
  }
  for (const g of data.goals ?? []) {
    if (goalPlan(g, today).status === 'overdue') out.push({ key: `goal:${g.id}:${day}`, title: `Meta fora de prazo: ${g.name}`, body: 'Atualiza a data ou o valor da meta.', url: '/metas', level: 'info' });
  }
  return out;
}
