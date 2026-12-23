import { AI_ENABLED } from '../lib/features';
import type { IconName } from './Icon';

export interface NavItem {
  to: string;
  label: string;
  /** Shorter label for the mobile bottom bar. */
  short?: string;
  icon: IconName;
  /** Small tag next to the label, e.g. for features that are not available yet. */
  badge?: string;
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

export const NAV_SECTIONS: NavSection[] = [
  {
    title: 'Geral',
    items: [
      { to: '/', label: 'Resumo', icon: 'home' },
      { to: '/movimentos', label: 'Movimentos', short: 'Mov.', icon: 'movements' },
      { to: '/previsao', label: 'Previsão de saldo', short: 'Previsão', icon: 'forecast' },
      { to: '/calendario', label: 'Calendário', icon: 'calendar' },
      { to: '/movimentos/importar', label: 'Importar extrato', icon: 'upload' },
    ],
  },
  {
    title: 'Orçamento',
    items: [
      { to: '/orcamento', label: 'Despesas fixas', icon: 'receipt' },
      { to: '/subscricoes', label: 'Subscrições', icon: 'repeat' },
      { to: '/cartoes', label: 'Cartões', icon: 'card' },
      { to: '/creditos', label: 'Créditos', icon: 'bank' },
      { to: '/plano', label: 'Plano 50/30/20', short: 'Plano', icon: 'pie' },
      { to: '/desejos', label: 'Lista de desejos', short: 'Desejos', icon: 'heart' },
    ],
  },
  {
    title: 'Futuro',
    items: [
      { to: '/metas', label: 'Metas', icon: 'target' },
      { to: '/patrimonio', label: 'Património', icon: 'wallet' },
      { to: '/investimentos', label: 'Investimentos', short: 'Investir', icon: 'trending' },
      { to: '/cenarios', label: 'Cenários', icon: 'route' },
      { to: '/revisao', label: 'Revisão do ano', short: 'Revisão', icon: 'award' },
    ],
  },
  {
    title: 'IA',
    items: [{ to: '/assistente', label: 'Assistente', icon: 'sparkles', badge: AI_ENABLED ? undefined : 'Em breve' }],
  },
  {
    title: 'Conta',
    items: [{ to: '/conta', label: 'Conta e definições', short: 'Conta', icon: 'user' }],
  },
];

/** Pages that also exist inside the shared space (under /partilhado). */
export const SHARED_PATHS = ['/', '/movimentos', '/orcamento', '/subscricoes', '/cartoes', '/calendario', '/previsao', '/metas', '/desejos'];

/** The "Partilhado" sidebar section: the shared account's pages, or one entry to set it up. */
export function sharedSection(household: { name: string } | null): NavSection {
  if (!household) return { title: 'Partilhado', items: [{ to: '/partilhado', label: 'Partilhar finanças', icon: 'users' }] };
  return {
    title: `Partilhado · ${household.name}`,
    items: [
      { to: '/partilhado', label: 'Resumo partilhado', short: 'Partilhado', icon: 'users' },
      { to: '/partilhado/movimentos', label: 'Movimentos', icon: 'movements' },
      { to: '/partilhado/orcamento', label: 'Despesas fixas', icon: 'receipt' },
      { to: '/partilhado/subscricoes', label: 'Subscrições', icon: 'repeat' },
      { to: '/partilhado/cartoes', label: 'Cartões', icon: 'card' },
      { to: '/partilhado/calendario', label: 'Calendário', icon: 'calendar' },
      { to: '/partilhado/metas', label: 'Metas', icon: 'target' },
      { to: '/partilhado/membros', label: 'Membros', icon: 'user' },
    ],
  };
}

/** The four destinations pinned to the mobile bottom bar; everything else lives under "Mais". */
export const MOBILE_PRIMARY = ['/', '/movimentos', '/previsao', '/plano'];

export const ALL_ITEMS = NAV_SECTIONS.flatMap((s) => s.items);
