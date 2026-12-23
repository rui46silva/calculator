import type { Expense, Subscription } from '../data/types';

/** Emoji for each movement category, so the quick-add chips can be read at a glance. */
export const CATEGORY_EMOJI: Record<string, string> = {
  Restauração: '🍽️',
  Supermercado: '🛒',
  Compras: '🛍️',
  Lazer: '🎬',
  Transportes: '🚗',
  Saúde: '💊',
  Casa: '🏠',
  Viagens: '✈️',
  Presentes: '🎁',
  Educação: '📚',
  Outros: '•',
};

export const INCOME_CATEGORIES = ['Extra', 'Venda', 'Reembolso', 'Presente', 'Outros'] as const;
export const INCOME_EMOJI: Record<string, string> = { Extra: '💶', Venda: '🏷️', Reembolso: '↩️', Presente: '🎁', Outros: '•' };

interface BillPreset {
  name: string;
  emoji: string;
  /** Subscriptions go to Subscrições; the rest to Despesas fixas. */
  kind: 'expense' | 'subscription';
  category: string;
}

/** The bills most people have, offered as one-tap chips when adding a monthly bill. */
export const BILL_PRESETS: BillPreset[] = [
  { name: 'Renda / prestação casa', emoji: '🏠', kind: 'expense', category: 'Habitação' },
  { name: 'Luz', emoji: '💡', kind: 'expense', category: 'Habitação' },
  { name: 'Água', emoji: '🚿', kind: 'expense', category: 'Habitação' },
  { name: 'Gás', emoji: '🔥', kind: 'expense', category: 'Habitação' },
  { name: 'Internet e TV', emoji: '📡', kind: 'subscription', category: 'Telecomunicações' },
  { name: 'Telemóvel', emoji: '📱', kind: 'subscription', category: 'Telecomunicações' },
  { name: 'Seguro', emoji: '🛡️', kind: 'expense', category: 'Seguros' },
  { name: 'Ginásio', emoji: '🏋️', kind: 'subscription', category: 'Ginásio' },
  { name: 'Netflix', emoji: '🎬', kind: 'subscription', category: 'Streaming' },
  { name: 'Spotify', emoji: '🎵', kind: 'subscription', category: 'Música' },
  { name: 'Escola / creche', emoji: '🎒', kind: 'expense', category: 'Educação' },
];

const SUBSCRIPTION_WORDS: [RegExp, string][] = [
  [/netflix|disney|hbo|max\b|prime video|youtube|apple tv|sky|filmin/i, 'Streaming'],
  [/spotify|apple music|deezer|tidal/i, 'Música'],
  [/icloud|google one|dropbox|onedrive/i, 'Cloud'],
  [/ginásio|ginasio|gym|fitness|holmes|solinca/i, 'Ginásio'],
  [/meo|nos\b|vodafone|nowo|digi|internet|telemóvel|telemovel/i, 'Telecomunicações'],
  [/chatgpt|office|microsoft 365|adobe|notion/i, 'Software'],
  [/jornal|público|expresso|observador/i, 'Notícias'],
  [/playstation|xbox|nintendo|game pass/i, 'Jogos'],
];

const EXPENSE_WORDS: [RegExp, string][] = [
  [/renda|casa|condom|luz|edp|água|agua|gás|gas|endesa|galp/i, 'Habitação'],
  [/seguro/i, 'Seguros'],
  [/escola|creche|propina|colégio|colegio/i, 'Educação'],
  [/farmácia|médico|saúde|dentista/i, 'Saúde'],
  [/carro|combustível|portagens|passe|via verde/i, 'Transportes'],
  [/imi|iuc|irs|imposto/i, 'Impostos'],
];

/** Decides whether a bill typed by name is a subscription or a fixed expense, and its category. */
export function classifyBill(name: string): { kind: 'expense' | 'subscription'; category: string } {
  const preset = BILL_PRESETS.find((p) => p.name.toLowerCase() === name.trim().toLowerCase());
  if (preset) return { kind: preset.kind, category: preset.category };
  for (const [re, cat] of SUBSCRIPTION_WORDS) if (re.test(name)) return { kind: 'subscription', category: cat };
  for (const [re, cat] of EXPENSE_WORDS) if (re.test(name)) return { kind: 'expense', category: cat };
  return { kind: 'expense', category: 'Outros' };
}

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Next date (today or later) that falls on `day` of the month, clamped to short months. */
export function nextOnDay(day: number, today = new Date()): string {
  const clamp = (y: number, m: number) => new Date(y, m, Math.min(day, new Date(y, m + 1, 0).getDate()));
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const thisMonth = clamp(today.getFullYear(), today.getMonth());
  return iso(thisMonth >= start ? thisMonth : clamp(today.getFullYear(), today.getMonth() + 1));
}

/** Builds the record for a monthly bill typed in quick-add. */
export function buildBill(
  id: string,
  name: string,
  amount: number,
  day: number,
  today = new Date(),
): { collection: 'expenses'; item: Expense } | { collection: 'subscriptions'; item: Subscription } {
  const { kind, category } = classifyBill(name);
  const date = nextOnDay(day, today);
  const clean = name.trim();
  return kind === 'subscription'
    ? { collection: 'subscriptions', item: { id, name: clean, category, amount, frequency: 'monthly', nextRenewal: date, rarelyUsed: false } }
    : { collection: 'expenses', item: { id, name: clean, category, amount, frequency: 'monthly', dueDate: date } };
}

/** Parses "12,5", "12.50" or "1 200,00" into a number; NaN when it isn't one. */
export function parseAmount(text: string): number {
  const t = text.replace(/\s|€/g, '');
  const normalized = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t;
  return normalized ? Number(normalized) : NaN;
}

export { iso as isoDate };
