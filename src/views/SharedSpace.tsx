'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { MouseEvent } from 'react';
import { QuickAdd } from '../components/QuickAdd';
import { SHARED_PATHS } from '../components/nav';
import { StoreProvider, useStore } from '../data/store';
import { Budget } from './Budget';
import { CalendarView } from './Calendar';
import { Cards } from './Cards';
import { Dashboard } from './Dashboard';
import { Forecast } from './Forecast';
import { Goals } from './Goals';
import { Movements } from './Movements';
import { SharedMembers, SharedSetup } from './SharedMembers';
import { Subscriptions } from './Subscriptions';
import { Wishlist } from './Wishlist';

const VIEWS: Record<string, () => React.JSX.Element> = {
  '': Dashboard,
  movimentos: Movements,
  orcamento: Budget,
  subscricoes: Subscriptions,
  cartoes: Cards,
  calendario: CalendarView,
  previsao: Forecast,
  metas: Goals,
  desejos: Wishlist,
  membros: SharedMembers,
};

/**
 * The shared account's pages: the same screens as the personal ones, fed by the shared data.
 * Every member can edit; links to pages that exist here stay inside /partilhado.
 */
export function SharedSpace({ path }: { path: string }) {
  const { user } = useStore();
  return (
    <StoreProvider key={`${user.id}:shared`} user={user} space="shared">
      <SharedInner path={path} />
    </StoreProvider>
  );
}

function SharedInner({ path }: { path: string }) {
  const { available, loaded, household, user } = useStore();
  const router = useRouter();

  // Keep links to pages that also exist here in the shared space (e.g. "Ver movimentos").
  const keepInside = (e: MouseEvent) => {
    const a = (e.target as HTMLElement).closest('a');
    const href = a?.getAttribute('href');
    if (!a || !href || !href.startsWith('/') || href.startsWith('/partilhado') || a.target === '_blank') return;
    const [pathname, rest = ''] = href.split(/(?=[?#])/);
    if (!SHARED_PATHS.includes(pathname)) return;
    e.preventDefault();
    router.push(`/partilhado${pathname === '/' ? '' : pathname}${rest}`);
  };

  if (loaded && !available) return <SharedSetup />;
  const View = VIEWS[path];
  const me = household?.members.find((m) => m.userId === user.id);

  return (
    <div className="shared-space" onClickCapture={keepInside}>
      <div className="shared-banner">
        <span className="shared-dot" aria-hidden />
        <span>
          <strong>Espaço partilhado{household ? ` · ${household.name}` : ''}</strong>
          {household && (
            <>
              {' '}
              · {household.members.length} {household.members.length === 1 ? 'membro' : 'membros'}
              {me?.role === 'owner' ? ' · és o administrador' : ''}
            </>
          )}
          <small>O que alterares aqui é visto e pode ser editado por todos os membros.</small>
        </span>
        {path !== 'membros' && (
          <Link href="/partilhado/membros" className="pill-link">
            Membros
          </Link>
        )}
      </div>
      {View ? (
        <View />
      ) : (
        <p className="muted">
          Esta página não existe no espaço partilhado. <Link href="/partilhado">Voltar ao resumo partilhado</Link>
        </p>
      )}
      <QuickAdd />
    </div>
  );
}
