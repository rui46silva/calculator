import type { Frequency } from '../lib/finance/frequency';

export interface Income {
  id: string;
  name: string;
  amount: number;
  frequency: Frequency;
  /** Day of the month it is paid (1–31), for the balance forecast. */
  payDay?: number;
}

export const EXPENSE_CATEGORIES = [
  'Habitação',
  'Alimentação',
  'Transportes',
  'Saúde',
  'Educação',
  'Seguros',
  'Impostos',
  'Lazer',
  'Outros',
] as const;

export interface Expense {
  id: string;
  name: string;
  category: string;
  amount: number;
  frequency: Frequency;
  /** Optional next due date (YYYY-MM-DD); with it the expense shows up in the payment calendar. */
  dueDate?: string;
  /** Card or account it is charged to. */
  cardId?: string;
}

export const LOAN_TYPES = ['Habitação', 'Pessoal', 'Automóvel', 'Cartão de crédito', 'Outro'] as const;

export interface Loan {
  id: string;
  name: string;
  type: string;
  principal: number;
  /** TAN, e.g. 0.035 */
  annualRate: number;
  months: number;
  /** ISO date (YYYY-MM-DD) of the first instalment. */
  startDate: string;
  /** Card or account the instalment is charged to. */
  cardId?: string;
}

export const SUBSCRIPTION_CATEGORIES = ['Streaming', 'Música', 'Software', 'Cloud', 'Ginásio', 'Telecomunicações', 'Notícias', 'Jogos', 'Outros'] as const;

export interface Subscription {
  id: string;
  name: string;
  category: string;
  amount: number;
  frequency: Frequency;
  /** ISO date of the next renewal. */
  nextRenewal: string;
  rarelyUsed: boolean;
  /** Card or account it is charged to. */
  cardId?: string;
}

export type CardKind = 'debit' | 'credit' | 'prepaid' | 'account';

/** A bank card or account that recurring payments are charged to. */
export interface PaymentCard {
  id: string;
  name: string;
  kind: CardKind;
  /** Last four digits, only to tell cards apart. */
  last4?: string;
  /** Key of CARD_COLORS. */
  color: string;
  /** Money currently on it (debit/prepaid/account), to tell whether this month's charges are covered. */
  balance?: number;
}

export const ASSET_CLASSES = ['ETF', 'Ações', 'Fundos', 'PPR', 'Certificados', 'Depósitos', 'Cripto', 'Outro'] as const;

/** One purchase of an investment. */
export interface Lot {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  units: number;
  /** Price per unit at purchase. */
  price: number;
  fees: number;
}

export interface Investment {
  id: string;
  name: string;
  assetClass: string;
  invested: number;
  currentValue: number;
  monthlyContribution: number;
  /** Optional market ticker (e.g. SXR8.DE); with `units`, the value follows the live price. */
  ticker?: string;
  units?: number;
  /** Purchases; when present they define `units` and `invested`. */
  lots?: Lot[];
}

/** Return assumptions derived from an ETF's history, used by the scenario presets. */
export interface MarketAssumptions {
  symbol: string;
  name: string;
  pessimistic: number;
  base: number;
  optimistic: number;
  /** Epoch ms when the analysis was applied. */
  appliedAt: number;
}

export const TRANSACTION_CATEGORIES = [
  'Restauração',
  'Supermercado',
  'Compras',
  'Lazer',
  'Transportes',
  'Saúde',
  'Casa',
  'Viagens',
  'Presentes',
  'Educação',
  'Outros',
] as const;

/** A one-off movement (dinner, shopping…) outside the recurring expenses. */
export interface Transaction {
  id: string;
  /** ISO date (YYYY-MM-DD). */
  date: string;
  description: string;
  /** Always positive; `type` says which way the money went. */
  amount: number;
  type: 'expense' | 'income';
  category: string;
  note?: string;
  /** Where it came from: typed in, or imported from a bank statement (future AI import). */
  source: 'manual' | 'import';
  /** Identifier of the import batch, so a statement can be undone or de-duplicated. */
  importId?: string;
  /** In a shared account: who paid (user id). Shared expenses are split equally. */
  paidBy?: string;
  /** In a shared account: false for a personal expense that isn't split. */
  shared?: boolean;
}

/** Money one member gave another to even out shared expenses. */
export interface Settlement {
  id: string;
  date: string;
  from: string;
  to: string;
  amount: number;
}

export interface Goal {
  id: string;
  name: string;
  icon: string;
  target: number;
  saved: number;
  /** YYYY-MM-DD */
  targetDate: string;
}

export const ASSET_TYPES = ['Imóvel', 'Automóvel', 'Conta bancária', 'Depósito a prazo', 'Certificados de aforro', 'Outro'] as const;

/** Things owned outside the investment portfolio (house, car, bank accounts). */
export interface Asset {
  id: string;
  name: string;
  type: string;
  value: number;
}

/** End-of-month picture of the finances, recorded automatically for the history chart. */
export interface Snapshot {
  /** YYYY-MM */
  month: string;
  income: number;
  outgoing: number;
  savings: number;
  investments: number;
  assets: number;
  debt: number;
  netWorth: number;
}

/** A bank statement import, so it can be listed and undone. */
export interface ImportRecord {
  id: string;
  fileName: string;
  /** ISO date-time of the import. */
  at: string;
  count: number;
  source: 'ai' | 'csv';
}

export type RuleBucket = 'needs' | 'wants';

/** Settings for the 50/30/20 plan. */
export interface BudgetRuleSettings {
  /** Cash already set aside for emergencies. */
  emergencyFund: number;
  /** Target size of the emergency fund, in months of essential spending. */
  emergencyMonths: number;
  /** Per-category overrides of the default needs/wants classification, keyed like `expense:Lazer`. */
  overrides?: Record<string, RuleBucket>;
}

/** Something the user would like to buy, parked for 30 days before deciding. */
export interface WishItem {
  id: string;
  name: string;
  price: number;
  category: string;
  url?: string;
  /** YYYY-MM-DD */
  addedAt: string;
  status: 'waiting' | 'bought' | 'dropped';
  /** YYYY-MM-DD, when bought or dropped. */
  decidedAt?: string;
}

/** Account balance the user typed in, and on which day, as the starting point of the forecast. */
export interface CashBalance {
  amount: number;
  /** YYYY-MM-DD */
  date: string;
}

export interface AppData {
  version: 1;
  /** Epoch ms of the last local change; used for last-write-wins sync. */
  updatedAt: number;
  incomes: Income[];
  expenses: Expense[];
  loans: Loan[];
  subscriptions: Subscription[];
  investments: Investment[];
  transactions: Transaction[];
  goals: Goal[];
  assets: Asset[];
  snapshots?: Snapshot[];
  marketAssumptions?: MarketAssumptions;
  budgetRule?: BudgetRuleSettings;
  /** Monthly spending limit per one-off category. */
  categoryBudgets?: Record<string, number>;
  /** Recurring-movement suggestions the user chose to ignore (normalised descriptions). */
  dismissedRecurring?: string[];
  /** Target share (0–1) of the portfolio per asset class, for rebalancing. */
  targetAllocation?: Record<string, number>;
  imports?: ImportRecord[];
  settlements?: Settlement[];
  wishlist: WishItem[];
  cashBalance?: CashBalance;
  /** Weekly working hours, to express prices in hours of work. */
  workHoursPerWeek?: number;
  /** How many days before a bill is due to warn about it (default 3). */
  notifyDaysBefore?: number;
  cards: PaymentCard[];
}

export type Collection = 'incomes' | 'expenses' | 'loans' | 'subscriptions' | 'investments' | 'transactions' | 'goals' | 'assets' | 'wishlist' | 'cards';

export function emptyData(): AppData {
  return { version: 1, updatedAt: 0, incomes: [], expenses: [], loans: [], subscriptions: [], investments: [], transactions: [], goals: [], assets: [], wishlist: [], cards: [] };
}
