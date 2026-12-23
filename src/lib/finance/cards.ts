import type { AppData, CardKind, PaymentCard } from '../../data/types';
import { addMonths, upcomingPayments } from './calendar';
import { toMonthly, type Frequency } from './frequency';
import { monthlyPayment } from './loan';

/** Card faces. Picked for contrast with their text colour, not as chart series. */
export const CARD_COLORS: Record<string, { bg: string; fg: string; label: string }> = {
  black: { bg: '#151612', fg: '#ffffff', label: 'Preto' },
  lime: { bg: '#c6ef4e', fg: '#151612', label: 'Lima' },
  green: { bg: '#2f5d3a', fg: '#ffffff', label: 'Verde' },
  blue: { bg: '#1f4fa3', fg: '#ffffff', label: 'Azul' },
  orange: { bg: '#e8692f', fg: '#ffffff', label: 'Laranja' },
  purple: { bg: '#5b3fa8', fg: '#ffffff', label: 'Roxo' },
  sand: { bg: '#d9d2bf', fg: '#151612', label: 'Areia' },
};

export const CARD_KIND_LABELS: Record<CardKind, string> = {
  debit: 'Débito',
  credit: 'Crédito',
  prepaid: 'Pré-pago',
  account: 'Conta (débito direto)',
};

export type ChargeKind = 'subscription' | 'expense' | 'loan';

export interface Charge {
  kind: ChargeKind;
  id: string;
  name: string;
  /** Amount per charge, and how often. */
  amount: number;
  frequency: Frequency;
  /** Monthly equivalent. */
  monthly: number;
  cardId?: string;
}

export interface CardSummary {
  card: PaymentCard;
  charges: Charge[];
  /** What this card needs per month, on average. */
  monthly: number;
  /** What still leaves it from today to the end of the month. */
  leftThisMonth: number;
  next?: { date: string; name: string; amount: number };
  /** Missing money for the rest of the month, when a balance was given (0 = covered). */
  shortfall: number | null;
}

const COLLECTION: Record<ChargeKind, 'subscriptions' | 'expenses' | 'loans'> = { subscription: 'subscriptions', expense: 'expenses', loan: 'loans' };
export const chargeCollection = (k: ChargeKind) => COLLECTION[k];

/** Every recurring charge (subscriptions, fixed expenses and loans still running). */
export function recurringCharges(data: AppData, today = new Date()): Charge[] {
  const out: Charge[] = [];
  for (const s of data.subscriptions) out.push({ kind: 'subscription', id: s.id, name: s.name, amount: s.amount, frequency: s.frequency, monthly: toMonthly(s.amount, s.frequency), cardId: s.cardId });
  for (const e of data.expenses) out.push({ kind: 'expense', id: e.id, name: e.name, amount: e.amount, frequency: e.frequency, monthly: toMonthly(e.amount, e.frequency), cardId: e.cardId });
  for (const l of data.loans) {
    const end = addMonths(new Date(`${l.startDate}T00:00:00`), l.months - 1);
    if (end < new Date(today.getFullYear(), today.getMonth(), 1)) continue;
    const p = monthlyPayment(l.principal, l.annualRate, l.months);
    out.push({ kind: 'loan', id: l.id, name: l.name, amount: p, frequency: 'monthly', monthly: p, cardId: l.cardId });
  }
  return out.sort((a, b) => b.monthly - a.monthly);
}

/** How much each card needs per month and for the rest of this month; charges on no (or a deleted) card come back as `unassigned`. */
export function cardSummaries(data: AppData, today = new Date()): { cards: CardSummary[]; unassigned: Charge[]; unassignedMonthly: number; total: number } {
  const cards = data.cards ?? [];
  const known = new Set(cards.map((c) => c.id));
  const charges = recurringCharges(data, today);
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
  const events = upcomingPayments(data, start, end);
  const cardOf = new Map(charges.map((c) => [c.id, c.cardId && known.has(c.cardId) ? c.cardId : undefined]));

  const summaries = cards.map((card) => {
    const mine = charges.filter((c) => cardOf.get(c.id) === card.id);
    const evs = events.filter((e) => cardOf.get(e.sourceId) === card.id);
    const leftThisMonth = evs.reduce((a, e) => a + e.amount, 0);
    const monthly = mine.reduce((a, c) => a + c.monthly, 0);
    return {
      card,
      charges: mine,
      monthly,
      leftThisMonth,
      next: evs[0] ? { date: evs[0].date, name: evs[0].title, amount: evs[0].amount } : undefined,
      shortfall: card.balance === undefined || card.kind === 'credit' ? null : Math.max(0, leftThisMonth - card.balance),
    };
  });
  const unassigned = charges.filter((c) => !cardOf.get(c.id));
  const unassignedMonthly = unassigned.reduce((a, c) => a + c.monthly, 0);
  return { cards: summaries, unassigned, unassignedMonthly, total: summaries.reduce((a, s) => a + s.monthly, 0) + unassignedMonthly };
}

/** Name of the card a charge goes to, for reminders. */
export function cardNameFor(data: AppData, sourceId: string): string | null {
  const item = [...data.subscriptions, ...data.expenses, ...data.loans].find((x) => x.id === sourceId);
  const card = item?.cardId ? (data.cards ?? []).find((c) => c.id === item.cardId) : undefined;
  return card ? card.name : null;
}
