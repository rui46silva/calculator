'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { newId, useStore } from '../data/store';
import { money } from '../lib/format';
import { BILL_PRESETS, buildBill, isoDate, parseAmount } from '../lib/quickAdd';
import { enableNotifications, notificationsSupported } from '../lib/notifications';
import { NotifyLeadPicker } from './NotificationsCard';

interface BillDraft {
  name: string;
  emoji: string;
  amount: string;
  day: string;
}

const STEPS = ['Rendimento', 'Contas', 'Saldo', 'Avisos'] as const;

/** Four short questions that set up everything the summary needs. Every step can be skipped. */
export function Onboarding() {
  const { data, upsert, update } = useStore();
  const router = useRouter();
  const [step, setStep] = useState(0);

  const [salary, setSalary] = useState('');
  const [payDay, setPayDay] = useState('');
  const [bills, setBills] = useState<BillDraft[]>([]);
  const [custom, setCustom] = useState('');
  const [balance, setBalance] = useState('');
  const [notify, setNotify] = useState<'idle' | 'on' | 'off'>('idle');

  const next = () => setStep((s) => s + 1);

  const saveIncome = () => {
    const v = parseAmount(salary);
    const d = Number(payDay);
    if (v > 0) upsert('incomes', { id: newId(), name: 'Salário', amount: Math.round(v * 100) / 100, frequency: 'monthly', payDay: d >= 1 && d <= 31 ? d : undefined });
    next();
  };

  const toggleBill = (name: string, emoji: string) =>
    setBills((b) => (b.some((x) => x.name === name) ? b.filter((x) => x.name !== name) : [...b, { name, emoji, amount: '', day: '' }]));
  const editBill = (name: string, patch: Partial<BillDraft>) => setBills((b) => b.map((x) => (x.name === name ? { ...x, ...patch } : x)));
  const readyBills = bills.filter((b) => parseAmount(b.amount) > 0);

  const saveBills = () => {
    for (const b of readyBills) {
      const d = Number(b.day);
      const bill = buildBill(newId(), b.name, Math.round(parseAmount(b.amount) * 100) / 100, d >= 1 && d <= 31 ? d : 1);
      if (bill.collection === 'subscriptions') upsert('subscriptions', bill.item);
      else upsert('expenses', bill.item);
    }
    next();
  };

  const saveBalance = () => {
    const v = parseAmount(balance);
    if (!Number.isNaN(v)) update({ cashBalance: { amount: v, date: isoDate(new Date()) } });
    next();
  };

  const finish = () => router.push('/');

  return (
    <div className="onboard">
      <div className="onboard-progress" aria-label={`Passo ${Math.min(step + 1, 4)} de 4`}>
        {STEPS.map((s, i) => (
          <span key={s} className={i < step ? 'done' : i === step ? 'now' : ''}>
            {s}
          </span>
        ))}
      </div>

      {step === 0 && (
        <section className="onboard-card">
          <h1>Quanto recebes por mês?</h1>
          <p className="muted">O teu salário líquido, o que entra na conta. Se tens mais rendimentos, juntas depois.</p>
          <label className="qa-amount big">
            <span className="sr-only">Salário líquido</span>
            <input autoFocus inputMode="decimal" placeholder="0,00" value={salary} onChange={(e) => setSalary(e.target.value.replace(/[^\d.,]/g, ''))} />
            <span aria-hidden>€</span>
          </label>
          <span className="qa-label">Em que dia recebes?</span>
          <div className="qa-chips">
            {['1', '5', '20', '25', '28', '30'].map((d) => (
              <button key={d} className={payDay === d ? 'qa-chip on' : 'qa-chip'} onClick={() => setPayDay(d)}>
                Dia {d}
              </button>
            ))}
            <input className="qa-day" inputMode="numeric" placeholder="Outro" aria-label="Outro dia" value={['1', '5', '20', '25', '28', '30'].includes(payDay) ? '' : payDay} onChange={(e) => setPayDay(e.target.value.replace(/\D/g, '').slice(0, 2))} />
          </div>
          <Actions onSkip={next} onNext={saveIncome} canNext={parseAmount(salary) > 0} nextLabel="Continuar" />
        </section>
      )}

      {step === 1 && (
        <section className="onboard-card">
          <h1>Que contas pagas todos os meses?</h1>
          <p className="muted">Toca nas que tens. Depois diz quanto e em que dia, para te avisarmos antes de pagar.</p>
          <div className="qa-chips">
            {BILL_PRESETS.map((p) => (
              <button key={p.name} className={bills.some((b) => b.name === p.name) ? 'qa-chip on' : 'qa-chip'} onClick={() => toggleBill(p.name, p.emoji)}>
                <span aria-hidden>{p.emoji}</span> {p.name}
              </button>
            ))}
          </div>
          <form
            className="onboard-custom"
            onSubmit={(e) => {
              e.preventDefault();
              if (custom.trim() && !bills.some((b) => b.name === custom.trim())) toggleBill(custom.trim(), '•');
              setCustom('');
            }}
          >
            <input value={custom} placeholder="Outra conta (ex.: Explicações)" onChange={(e) => setCustom(e.target.value)} />
            <button className="ghost" disabled={!custom.trim()}>
              Juntar
            </button>
          </form>
          {bills.length > 0 && (
            <ul className="onboard-bills">
              {bills.map((b) => (
                <li key={b.name}>
                  <span className="onboard-bill-name">
                    <span aria-hidden>{b.emoji}</span> {b.name}
                  </span>
                  <label>
                    <span className="sr-only">Valor de {b.name}</span>
                    <input inputMode="decimal" placeholder="€ por mês" value={b.amount} onChange={(e) => editBill(b.name, { amount: e.target.value.replace(/[^\d.,]/g, '') })} />
                  </label>
                  <label>
                    <span className="sr-only">Dia de {b.name}</span>
                    <input inputMode="numeric" placeholder="Dia" value={b.day} onChange={(e) => editBill(b.name, { day: e.target.value.replace(/\D/g, '').slice(0, 2) })} />
                  </label>
                </li>
              ))}
            </ul>
          )}
          {readyBills.length > 0 && (
            <p className="muted small">
              {readyBills.length} {readyBills.length === 1 ? 'conta' : 'contas'} · {money(readyBills.reduce((a, b) => a + parseAmount(b.amount), 0))} por mês
            </p>
          )}
          <Actions onBack={() => setStep(0)} onSkip={next} onNext={saveBills} canNext={readyBills.length > 0} nextLabel="Continuar" />
        </section>
      )}

      {step === 2 && (
        <section className="onboard-card">
          <h1>Quanto tens hoje na conta?</h1>
          <p className="muted">Vê no teu banco. Com isto mostramos quanto vais ter em cada dia e avisamos se o dinheiro não chegar.</p>
          <label className="qa-amount big">
            <span className="sr-only">Saldo da conta</span>
            <input autoFocus inputMode="decimal" placeholder="0,00" value={balance} onChange={(e) => setBalance(e.target.value.replace(/[^\d.,-]/g, ''))} />
            <span aria-hidden>€</span>
          </label>
          <Actions onBack={() => setStep(1)} onSkip={next} onNext={saveBalance} canNext={!Number.isNaN(parseAmount(balance))} nextLabel="Continuar" />
        </section>
      )}

      {step === 3 && (
        <section className="onboard-card">
          <h1>Quando queres ser avisado?</h1>
          <p className="muted">Avisamos-te antes de cada conta e outra vez no dia de pagar.</p>
          <NotifyLeadPicker />
          {notificationsSupported() && notify !== 'on' && (
            <button
              className="ghost onboard-notify"
              onClick={async () => {
                const r = await enableNotifications();
                setNotify(r.permission === 'granted' ? 'on' : 'off');
              }}
            >
              🔔 Receber avisos no telemóvel ou computador
            </button>
          )}
          {notify === 'on' && <p className="status status-ok">✓ Avisos ativos neste dispositivo</p>}
          {notify === 'off' && <p className="muted small">Sem autorização para notificações. Os avisos aparecem no sino, no topo da app.</p>}
          <Actions onBack={() => setStep(2)} onNext={() => setStep(4)} canNext nextLabel="Terminar" />
        </section>
      )}

      {step >= 4 && (
        <section className="onboard-card onboard-done">
          <div className="onboard-check" aria-hidden>
            ✓
          </div>
          <h1>Está pronto!</h1>
          <p className="muted">
            {data.incomes.length || data.expenses.length || data.subscriptions.length
              ? 'O teu resumo já mostra quanto podes gastar, as próximas contas e a tua saúde financeira.'
              : 'Podes acrescentar tudo mais tarde.'}{' '}
            No dia a dia, usa o botão <strong>+</strong> para registar um gasto em segundos.
          </p>
          <button className="primary qa-save" onClick={finish}>
            Ver o meu resumo
          </button>
        </section>
      )}
      {step < 4 && (
        <p className="onboard-later">
          <Link href="/">Fazer isto mais tarde</Link>
        </p>
      )}
    </div>
  );
}

function Actions({ onBack, onSkip, onNext, canNext, nextLabel }: { onBack?: () => void; onSkip?: () => void; onNext: () => void; canNext: boolean; nextLabel: string }) {
  return (
    <div className="onboard-actions">
      {onBack ? (
        <button className="link" onClick={onBack}>
          ← Voltar
        </button>
      ) : (
        <span />
      )}
      <div>
        {onSkip && (
          <button className="ghost" onClick={onSkip}>
            Saltar
          </button>
        )}
        <button className="primary" disabled={!canNext} onClick={onNext}>
          {nextLabel}
        </button>
      </div>
    </div>
  );
}
