'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../data/store';
import { remindersFor } from '../lib/reminders';
import { Icon } from './Icon';

const SEEN_KEY = 'financas:bell-seen';

/** Bell in the top bar: everything that needs attention today, with a dot for what wasn't opened yet. */
export function Bell() {
  const { data } = useStore();
  const items = useMemo(() => remindersFor(data), [data]);
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState<string[]>([]);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      setSeen(JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]') as string[]);
    } catch {
      setSeen([]);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  const unseen = items.filter((i) => !seen.includes(i.key)).length;

  const toggle = () => {
    setOpen((o) => !o);
    if (!open && unseen) {
      const keys = items.map((i) => i.key);
      setSeen(keys);
      try {
        localStorage.setItem(SEEN_KEY, JSON.stringify(keys));
      } catch {
        // ignore
      }
    }
  };

  return (
    <div className="bell" ref={ref}>
      <button className="icon-btn" aria-label={unseen ? `Avisos: ${unseen} novos` : 'Avisos'} aria-expanded={open} onClick={toggle}>
        <Icon name="bell" />
        {unseen > 0 && <span className="bell-dot">{unseen}</span>}
      </button>
      {open && (
        <div className="bell-panel" role="dialog" aria-label="Avisos">
          <div className="bell-head">
            <strong>Avisos</strong>
            <Link href="/conta#avisos" onClick={() => setOpen(false)} className="link small">
              Quando avisar
            </Link>
          </div>
          {items.length === 0 ? (
            <p className="muted small bell-empty">Está tudo em dia. Nenhuma conta para pagar nos próximos dias.</p>
          ) : (
            <ul>
              {items.map((r) => (
                <li key={r.key}>
                  <Link href={r.url} onClick={() => setOpen(false)} className={`bell-item bell-${r.level}`}>
                    <span className="bell-mark" aria-hidden />
                    <span>
                      <strong>{r.title}</strong>
                      <small>{r.body}</small>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
