'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useStore, type SyncStatus } from '../data/store';
import { authClient } from '../lib/auth-client';
import { sharedSection, MOBILE_PRIMARY, NAV_SECTIONS } from './nav';
import { useReminders } from '../lib/notifications';
import { Icon } from './Icon';
import { ThemeToggle } from './ThemeToggle';
import { Bell } from './Bell';
import { QuickAdd } from './QuickAdd';
import { Toaster } from './Toast';

const SYNC_LABEL: Record<SyncStatus, string> = {
  syncing: 'A sincronizar…',
  synced: 'Sincronizado',
  error: 'Erro de sincronização',
};

export function initials(name: string, email: string): string {
  const parts = (name || email).trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

export function Layout({ children }: { children: ReactNode }) {
  const { syncStatus, user, data, household } = useStore();
  useReminders(data, user.id, syncStatus !== 'syncing' || data.updatedAt > 0);
  const pathname = usePathname();
  const router = useRouter();
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => setMoreOpen(false), [pathname]);

  const signOut = async () => {
    try {
      await authClient.signOut();
    } finally {
      router.replace('/login');
    }
  };

  // The most specific matching item wins (/movimentos/importar over /movimentos).
  // The shared section sits right after "Geral", so it's visible without scrolling the sidebar.
  const sections = [NAV_SECTIONS[0], sharedSection(household), ...NAV_SECTIONS.slice(1)];
  const inShared = pathname === '/partilhado' || pathname.startsWith('/partilhado/');
  const activeTo = sections
    .flatMap((sec) => sec.items)
    .map((i) => i.to)
    .filter((to) => (to === '/' ? pathname === '/' : to === '/partilhado' ? pathname === to : pathname === to || pathname.startsWith(`${to}/`)))
    .sort((a, b) => b.length - a.length)[0];
  const isActive = (to: string) => to === activeTo;
  const today = new Date().toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' });
  // With a shared account, its summary takes the last slot of the bottom bar.
  const primaryPaths = household ? [...MOBILE_PRIMARY.slice(0, 3), '/partilhado'] : MOBILE_PRIMARY;
  const allItems = sections.flatMap((sec) => sec.items);
  const primary = primaryPaths.map((to) => allItems.find((i) => i.to === to)!);
  const moreActive = !primaryPaths.some((to) => isActive(to));

  return (
    <div className="app">
      <header className="mobile-top">
        <span className="brand">Finanças</span>
        <span className={`sync sync-${syncStatus}`} aria-label={SYNC_LABEL[syncStatus]} title={SYNC_LABEL[syncStatus]} />
        <Bell />
        <ThemeToggle compact />
        <Link href="/conta" className="avatar" aria-label="Conta">
          {initials(user.name, user.email)}
        </Link>
      </header>

      <nav className="nav" aria-label="Navegação principal">
        <div className="brand">Finanças</div>
        {sections.map((section) => (
          <div key={section.title} className={section.title.startsWith('Partilhado') ? 'nav-section nav-shared' : 'nav-section'}>
            <div className="nav-section-title">{section.title}</div>
            {section.items.map((n) => (
              <Link key={n.to} href={n.to} className={`nav-link ${isActive(n.to) ? 'active' : ''}`}>
                <span className="nav-icon" aria-hidden>
                  <Icon name={n.icon} size={16} />
                </span>
                <span className="nav-label">{n.label}</span>
                {n.badge && <span className="nav-badge">{n.badge}</span>}
              </Link>
            ))}
          </div>
        ))}
        <div className="nav-footer">
          <button className="nav-link nav-signout" onClick={signOut}>
            <span className="nav-icon" aria-hidden>
              <Icon name="logout" size={16} />
            </span>
            <span className="nav-label">Terminar sessão</span>
          </button>
        </div>
      </nav>

      <nav className="bottom-nav" aria-label="Navegação">
        {primary.map((n) => (
          <Link key={n.to} href={n.to} className={`nav-link ${isActive(n.to) ? 'active' : ''}`}>
            <span className="nav-icon" aria-hidden>
              <Icon name={n.icon} size={20} />
            </span>
            <span className="nav-short">{n.short ?? n.label}</span>
          </Link>
        ))}
        <button className={`nav-link more-btn ${moreActive || moreOpen ? 'active' : ''}`} onClick={() => setMoreOpen((o) => !o)} aria-expanded={moreOpen}>
          <span className="nav-icon" aria-hidden>
            <Icon name="more" size={20} />
          </span>
          <span className="nav-short">Mais</span>
        </button>
      </nav>

      {moreOpen && (
        <div className="more-sheet" role="dialog" aria-label="Todas as páginas" onClick={() => setMoreOpen(false)}>
          <div className="more-panel" onClick={(e) => e.stopPropagation()}>
            {sections.map((section) => (
              <div key={section.title}>
                <div className="nav-section-title">{section.title}</div>
                <div className="more-grid">
                  {section.items.map((n) => (
                    <Link key={n.to} href={n.to} className={`more-item ${isActive(n.to) ? 'active' : ''}`}>
                      <Icon name={n.icon} />
                      {n.label}
                      {n.badge && <span className="nav-badge">{n.badge}</span>}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
            <button className="danger more-signout" onClick={signOut}>
              Terminar sessão
            </button>
          </div>
        </div>
      )}

      <main className="main">
        <div className="topbar">
          <span className="topbar-date">{today}</span>
          <span className={`sync-chip sync-${syncStatus}`}>
            <i aria-hidden />
            {SYNC_LABEL[syncStatus]}
          </span>
          <Bell />
          <ThemeToggle />
          <Link href="/conta" className="topbar-user">
            <span className="avatar" aria-hidden>
              {initials(user.name, user.email)}
            </span>
            <span>{user.name || user.email}</span>
          </Link>
        </div>
        {children}
      </main>
      {!inShared && <QuickAdd hidden={pathname === '/comecar'} />}
      <Toaster />
    </div>
  );
}
