'use client';

import { useEffect, useState } from 'react';
import { Card } from '../components/ui';
import { useStore } from '../data/store';
import { disableNotifications, enableNotifications, notificationsEnabled, notificationsSupported, showTestNotification } from '../lib/notifications';
import { DEFAULT_NOTIFY_DAYS } from '../lib/reminders';

const LEAD_OPTIONS = [
  { days: 0, label: 'No próprio dia' },
  { days: 1, label: '1 dia antes' },
  { days: 3, label: '3 dias antes' },
  { days: 7, label: '1 semana antes' },
];

/** Chips to choose how early bills are announced; saved with the user's data so every device agrees. */
export function NotifyLeadPicker() {
  const { data, update } = useStore();
  const lead = data.notifyDaysBefore ?? DEFAULT_NOTIFY_DAYS;
  return (
    <div className="chips" role="radiogroup" aria-label="Quando avisar das contas">
      {LEAD_OPTIONS.map((o) => (
        <button key={o.days} role="radio" aria-checked={lead === o.days} className={lead === o.days ? 'chip on' : 'chip'} onClick={() => update({ notifyDaysBefore: o.days })}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function NotificationsCard() {
  const [state, setState] = useState<'loading' | 'unsupported' | 'on' | 'off' | 'denied'>('loading');
  const [push, setPush] = useState<boolean | null>(null);

  useEffect(() => {
    if (!notificationsSupported()) setState('unsupported');
    else if (Notification.permission === 'denied') setState('denied');
    else setState(notificationsEnabled() ? 'on' : 'off');
  }, []);

  return (
    <Card title="Avisos de contas a pagar">
      <p className="muted small">
        Avisamos-te antes de cada despesa fixa, subscrição ou prestação, e outra vez no dia. Também avisamos quando a conta pode ficar
        negativa ou um orçamento está perto do limite.
      </p>
      <p className="small strong-label">Avisar</p>
      <NotifyLeadPicker />

      <div className="notify-device">
        {state === 'unsupported' && <p className="muted small">Este browser não suporta notificações. Os avisos continuam a aparecer no sino, no topo da app.</p>}
        {state === 'denied' && <p className="status-warn small">As notificações estão bloqueadas nas definições do browser para este site.</p>}
        {state === 'off' && (
          <>
            <button
              className="primary"
              onClick={async () => {
                const r = await enableNotifications();
                setPush(r.push);
                setState(r.permission === 'granted' ? 'on' : r.permission === 'denied' ? 'denied' : 'off');
                if (r.permission === 'granted') await showTestNotification();
              }}
            >
              Receber avisos neste dispositivo
            </button>
            <p className="muted small">No iPhone, adiciona primeiro a app ao ecrã principal (Partilhar → Adicionar ao ecrã principal).</p>
          </>
        )}
        {state === 'on' && (
          <div className="preset-row">
            <span className="status status-ok">✓ Ativos neste dispositivo</span>
            <button className="ghost small-btn" onClick={() => void showTestNotification()}>
              Testar
            </button>
            <button
              className="link"
              onClick={() => {
                disableNotifications();
                setState('off');
              }}
            >
              Desativar
            </button>
          </div>
        )}
        {state === 'on' && push === false && (
          <p className="muted small">Por agora os avisos chegam quando abres a app. Para chegarem com a app fechada, o servidor tem de ter as chaves de notificação configuradas.</p>
        )}
      </div>
    </Card>
  );
}
