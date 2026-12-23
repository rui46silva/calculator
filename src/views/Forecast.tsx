'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { useStore } from '../data/store';
import { Card, Field, NumberInput, Stat } from '../components/ui';
import { TimeChart } from '../components/TimeChart';
import { forecastBalance, type ForecastEvent } from '../lib/finance/forecast';
import { date, money } from '../lib/format';

const RANGES = [30, 60, 90] as const;
const DAY = 86_400_000;
const compact = new Intl.NumberFormat('pt-PT', { notation: 'compact', maximumFractionDigits: 1 });
const dayIndex = (iso: string) => Math.round(new Date(`${iso}T12:00:00`).getTime() / DAY);
const fromIndex = (i: number) => new Date(i * DAY);
const shortDate = (d: Date) => d.toLocaleDateString('pt-PT', { day: 'numeric', month: 'short' });
const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const KIND_LABEL: Record<ForecastEvent['kind'], string> = {
  income: 'Rendimento',
  loan: 'Prestação',
  subscription: 'Subscrição',
  expense: 'Despesa fixa',
  investment: 'Investimento',
};

export function Forecast() {
  const { data, update, upsert } = useStore();
  const [range, setRange] = useState<(typeof RANGES)[number]>(60);
  const f = forecastBalance(data, new Date(), range);
  const in30 = f.days[Math.min(30, f.days.length - 1)];
  const end = f.days[f.days.length - 1];
  const [typed, setTyped] = useState<number | null>(null);

  const saveBalance = (e: FormEvent) => {
    e.preventDefault();
    if (typed === null) return;
    update({ cashBalance: { amount: typed, date: todayIso() } });
    setTyped(null);
  };

  const withEvents = f.days.filter((d) => d.events.length > 0);
  const buffer = f.daily * 7;

  return (
    <>
      <h1>Previsão de saldo</h1>
      <p className="muted lead">
        Quanto vais ter na conta em cada dia, a partir do saldo de hoje, dos salários, das contas com data marcada e do que costumas gastar
        no dia a dia.
      </p>

      {f.source === 'none' && (
        <ul className="advice">
          <li className="advice-info">
            <span aria-hidden>i</span>
            <span>Indica abaixo quanto tens hoje na conta para a previsão começar do valor certo.</span>
          </li>
        </ul>
      )}
      {f.firstNegative ? (
        <ul className="advice">
          <li className="advice-bad">
            <span aria-hidden>✕</span>
            <span>
              A conta pode ficar <strong>negativa a {date(f.firstNegative.date)}</strong> ({money(f.firstNegative.balance)}). Adia uma compra,
              mexe numa poupança ou fala com o banco antes dessa data.
            </span>
          </li>
        </ul>
      ) : (
        f.source !== 'none' &&
        f.lowest.balance < buffer && (
          <ul className="advice">
            <li className="advice-warn">
              <span aria-hidden>!</span>
              <span>
                O saldo fica curto a {date(f.lowest.date)} ({money(f.lowest.balance)}): menos do que gastas numa semana.
              </span>
            </li>
          </ul>
        )
      )}

      <div className="stats">
        <Stat label="Saldo hoje" value={money(f.today)} hint={f.source === 'typed' ? `Indicado a ${date(f.since!)} e atualizado` : f.source === 'accounts' ? 'Das contas em Património' : 'Ainda não indicado'} />
        <Stat label="Daqui a 30 dias" value={money(in30.balance)} tone={in30.balance < 0 ? 'bad' : undefined} hint={date(in30.date)} />
        <Stat label="Ponto mais baixo" value={money(f.lowest.balance)} tone={f.lowest.balance < 0 ? 'bad' : undefined} hint={date(f.lowest.date)} />
        <Stat label={`Ao fim de ${range} dias`} value={money(end.balance)} tone={end.balance < 0 ? 'bad' : undefined} hint={`${end.balance >= f.today ? '+' : '−'}${money(Math.abs(end.balance - f.today))} face a hoje`} />
      </div>

      <Card
        title="Saldo dia a dia"
        actions={
          <div className="segmented" role="group" aria-label="Período">
            {RANGES.map((r) => (
              <button key={r} className={range === r ? 'on' : ''} aria-pressed={range === r} onClick={() => setRange(r)}>
                {r} dias
              </button>
            ))}
          </div>
        }
      >
        <TimeChart
          ariaLabel="Saldo previsto em cada dia"
          x={f.days.map((d) => dayIndex(d.date))}
          series={[{ kind: 'line', key: 'balance', label: 'Saldo previsto', color: 'var(--text)', values: f.days.map((d) => d.balance) }]}
          formatX={(i) => shortDate(fromIndex(i))}
          formatY={money}
          formatTick={(v) => compact.format(v)}
          height={240}
        />
        <p className="muted small">
          Inclui um gasto médio de {money(f.daily)} por dia (média dos movimentos dos últimos 3 meses e despesas fixas sem data).
        </p>
      </Card>

      <div className="grid-2">
        <Card title="Próximos movimentos previstos">
          {withEvents.length ? (
            <ul className="activity">
              {withEvents.flatMap((d) =>
                d.events.map((e, i) => (
                  <li key={`${d.date}-${e.title}-${i}`}>
                    <span className="activity-icon date" aria-hidden>
                      <strong>{Number(d.date.slice(8, 10))}</strong>
                      <span>{new Date(`${d.date}T00:00:00`).toLocaleDateString('pt-PT', { month: 'short' }).replace('.', '')}</span>
                    </span>
                    <span className="activity-text">
                      <strong>{e.title}</strong>
                      <span className="muted small">
                        {KIND_LABEL[e.kind]} · saldo depois: {money(d.balance)}
                      </span>
                    </span>
                    <strong className={`num ${e.amount > 0 ? 'good' : ''}`}>
                      {e.amount > 0 ? '+' : '−'}
                      {money(Math.abs(e.amount))}
                    </strong>
                  </li>
                )),
              )}
            </ul>
          ) : (
            <p className="muted">
              Nada marcado. Indica o dia de pagamento nas <Link href="/orcamento">despesas fixas</Link> e a renovação nas{' '}
              <Link href="/subscricoes">subscrições</Link>.
            </p>
          )}
        </Card>

        <div>
          <Card title="Saldo atual da conta">
            <p className="muted small">Atualiza de vez em quando com o valor que vês no banco. A app soma o que acontece a partir daí.</p>
            <form onSubmit={saveBalance} className="inline-form">
              <Field label="Saldo hoje (€)">
                <NumberInput value={typed ?? Math.round(f.today * 100) / 100} onChange={setTyped} />
              </Field>
              <button type="submit" className="primary" disabled={typed === null}>
                Guardar
              </button>
            </form>
          </Card>

          <Card title="Quando recebes">
            {data.incomes.length ? (
              <ul className="list payday-list">
                {data.incomes.map((i) => (
                  <li key={i.id}>
                    <span>
                      {i.name} <span className="muted small">{money(i.amount)}</span>
                    </span>
                    <label className="payday">
                      <span className="muted small">Dia</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={31}
                        placeholder="1"
                        value={i.payDay ?? ''}
                        aria-label={`Dia em que recebes ${i.name}`}
                        onChange={(e) => upsert('incomes', { ...i, payDay: e.target.value === '' ? undefined : Math.min(31, Math.max(1, Number(e.target.value))) })}
                      />
                    </label>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">
                Adiciona os teus rendimentos em <Link href="/orcamento">Despesas fixas</Link>.
              </p>
            )}
            {f.missingPayDay.length > 0 && <p className="muted small">Sem dia indicado, contamos com o dia 1.</p>}
          </Card>
        </div>
      </div>
    </>
  );
}
