'use client';

import { useTheme, type ThemePref } from '../lib/theme';
import { Icon, type IconName } from './Icon';

const OPTIONS: { value: ThemePref; label: string; icon: IconName }[] = [
  { value: 'light', label: 'Claro', icon: 'sun' },
  { value: 'dark', label: 'Escuro', icon: 'moon' },
  { value: 'system', label: 'Automático (como o sistema)', icon: 'monitor' },
];

/** Light / dark / system switch. `compact` shows a single button that toggles light ↔ dark. */
export function ThemeToggle({ compact = false, labels = false }: { compact?: boolean; labels?: boolean }) {
  const [pref, setPref, resolved] = useTheme();

  if (compact) {
    const next = resolved === 'dark' ? 'light' : 'dark';
    return (
      <button className="icon-btn" onClick={() => setPref(next)} aria-label={next === 'dark' ? 'Mudar para tema escuro' : 'Mudar para tema claro'} title="Tema claro/escuro">
        <Icon name={resolved === 'dark' ? 'sun' : 'moon'} />
      </button>
    );
  }

  return (
    <div className={`theme-toggle ${labels ? 'with-labels' : ''}`} role="group" aria-label="Tema">
      {OPTIONS.map((o) => (
        <button key={o.value} className={pref === o.value ? 'on' : ''} aria-pressed={pref === o.value} onClick={() => setPref(o.value)} title={o.label} aria-label={o.label}>
          <Icon name={o.icon} size={16} />
          {labels && <span>{o.value === 'system' ? 'Automático' : o.label}</span>}
        </button>
      ))}
    </div>
  );
}
