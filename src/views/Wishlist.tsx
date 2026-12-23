'use client';

import { useState, type FormEvent } from 'react';
import { newId, useStore } from '../data/store';
import { TRANSACTION_CATEGORIES, type WishItem } from '../data/types';
import { Card, Field, NumberInput, Select, Stat } from '../components/ui';
import { Icon } from '../components/Icon';
import { DEFAULT_WORK_HOURS, WAIT_DAYS, hourlyRate, wishState, wishTotals, workTime } from '../lib/finance/wishlist';
import { date, money } from '../lib/format';

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function Wishlist() {
  const { data, upsert, remove, update } = useStore();
  const items = data.wishlist ?? [];
  const rate = hourlyRate(data);
  const hoursPerWeek = data.workHoursPerWeek || DEFAULT_WORK_HOURS;
  const totals = wishTotals(items);
  const time = (price: number) => workTime(price, rate, hoursPerWeek);

  const [name, setName] = useState('');
  const [price, setPrice] = useState(0);
  const [category, setCategory] = useState('Compras');
  const [url, setUrl] = useState('');
  const [logPurchase, setLogPurchase] = useState(true);

  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || price <= 0) return;
    upsert('wishlist', { id: newId(), name: name.trim(), price, category, url: url.trim() || undefined, addedAt: todayIso(), status: 'waiting' });
    setName('');
    setPrice(0);
    setUrl('');
  };

  const decide = (w: WishItem, status: 'bought' | 'dropped') => {
    const decidedAt = todayIso();
    if (status === 'bought' && logPurchase) {
      update({
        wishlist: items.map((x) => (x.id === w.id ? { ...w, status, decidedAt } : x)),
        transactions: [...(data.transactions ?? []), { id: newId(), date: decidedAt, description: w.name, amount: w.price, type: 'expense', category: w.category, source: 'manual', note: 'Da lista de desejos' }],
      });
    } else {
      upsert('wishlist', { ...w, status, decidedAt });
    }
  };

  const waiting = items.filter((w) => w.status === 'waiting').map((w) => ({ w, s: wishState(w) }));
  const ready = waiting.filter((x) => x.s.ready);
  const pending = waiting.filter((x) => !x.s.ready).sort((a, b) => a.s.daysLeft - b.s.daysLeft);
  const history = items.filter((w) => w.status !== 'waiting').sort((a, b) => (b.decidedAt ?? '').localeCompare(a.decidedAt ?? ''));

  return (
    <>
      <h1>Lista de desejos</h1>
      <p className="muted lead">
        Antes de comprar algo que não é essencial, guarda-o aqui. Ao fim de {WAIT_DAYS} dias perguntamos se ainda o queres: muitas vezes a
        vontade passa e o dinheiro fica contigo.
      </p>

      <div className="stats">
        <Stat label="Poupado ao desistir" value={money(totals.saved)} tone={totals.saved > 0 ? 'good' : undefined} hint={totals.savedCount ? `${totals.savedCount} ${totals.savedCount === 1 ? 'coisa' : 'coisas'} que já não querias` : 'Ainda nada'} />
        <Stat label="Em espera" value={money(totals.waiting)} hint={`${totals.waitingCount} ${totals.waitingCount === 1 ? 'desejo' : 'desejos'}`} />
        <Stat label="Comprado depois de pensar" value={money(totals.bought)} hint={`${totals.boughtCount} ${totals.boughtCount === 1 ? 'compra' : 'compras'}`} />
        <Stat label="Vale a tua hora" value={rate ? money(rate) : '—'} hint={`Rendimento líquido ÷ ${hoursPerWeek} h por semana`} />
      </div>

      <Card title="Adicionar desejo">
        <form onSubmit={add} className="wish-form">
          <Field label="O que queres comprar">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="ex.: Auscultadores sem fios" required />
          </Field>
          <Field label="Preço (€)">
            <NumberInput value={price} onChange={setPrice} min={0} />
          </Field>
          <Field label="Categoria">
            <Select value={category} options={TRANSACTION_CATEGORIES} onChange={setCategory} />
          </Field>
          <Field label="Link (opcional)">
            <input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" />
          </Field>
          <button type="submit" className="primary" disabled={!name.trim() || price <= 0}>
            Guardar por {WAIT_DAYS} dias
          </button>
          {price > 0 && time(price) && <p className="muted small wish-hint">Isto custa-te {time(price)}.</p>}
        </form>
      </Card>

      {ready.length > 0 && (
        <Card title="Hora de decidir">
          <ul className="wish-list">
            {ready.map(({ w }) => (
              <li key={w.id} className="wish ready">
                <div className="wish-main">
                  <strong>Ainda queres {w.name}?</strong>
                  <span className="muted small">
                    Guardado a {date(w.addedAt)} · {money(w.price)}
                    {time(w.price) && ` · ${time(w.price)}`}
                  </span>
                </div>
                <div className="wish-actions">
                  <button className="primary" onClick={() => decide(w, 'dropped')}>
                    <Icon name="x" size={14} /> Já não quero
                  </button>
                  <button className="ghost" onClick={() => decide(w, 'bought')}>
                    <Icon name="check" size={14} /> Comprei
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <label className="check small">
            <input type="checkbox" checked={logPurchase} onChange={(e) => setLogPurchase(e.target.checked)} />
            Ao marcar como comprado, registar a despesa em Movimentos
          </label>
        </Card>
      )}

      <Card title="Em espera">
        {pending.length ? (
          <ul className="wish-list">
            {pending.map(({ w, s }) => (
              <li key={w.id} className="wish">
                <div className="wish-main">
                  <strong>
                    {w.url ? (
                      <a href={w.url} target="_blank" rel="noreferrer noopener">
                        {w.name}
                      </a>
                    ) : (
                      w.name
                    )}
                  </strong>
                  <span className="muted small">
                    {money(w.price)}
                    {time(w.price) && ` · ${time(w.price)}`} · {w.category}
                  </span>
                  <span className="meter" role="meter" aria-valuemin={0} aria-valuemax={WAIT_DAYS} aria-valuenow={WAIT_DAYS - s.daysLeft} aria-label="Dias de espera">
                    <span style={{ width: `${Math.max(s.progress * 100, 3)}%` }} />
                  </span>
                </div>
                <div className="wish-side">
                  <span className="wish-days">
                    <Icon name="clock" size={14} /> {s.daysLeft} {s.daysLeft === 1 ? 'dia' : 'dias'}
                  </span>
                  <button className="link" onClick={() => decide(w, 'dropped')}>
                    Desistir já
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">Nada em espera. Da próxima vez que te apetecer comprar algo, guarda-o aqui primeiro.</p>
        )}
      </Card>

      <div className="grid-2">
        <Card title="Decisões anteriores">
          {history.length ? (
            <ul className="list">
              {history.slice(0, 12).map((w) => (
                <li key={w.id}>
                  <span>
                    {w.name} <span className={`tag ${w.status === 'dropped' ? '' : 'tag-muted'}`}>{w.status === 'dropped' ? 'Desisti' : 'Comprei'}</span>
                  </span>
                  <span className="muted">{w.decidedAt ? date(w.decidedAt) : ''}</span>
                  <span className="list-end">
                    <strong className={w.status === 'dropped' ? 'good' : ''}>{money(w.price)}</strong>
                    <button className="link small" onClick={() => remove('wishlist', w.id)} aria-label={`Apagar ${w.name}`}>
                      Apagar
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Ainda sem decisões.</p>
          )}
        </Card>
        <Card title="Horas de trabalho">
          <p className="muted small">Usamos as tuas horas semanais para mostrar quanto tempo de trabalho custa cada desejo.</p>
          <Field label="Horas de trabalho por semana">
            <NumberInput value={hoursPerWeek} onChange={(n) => update({ workHoursPerWeek: n > 0 ? Math.min(n, 100) : undefined })} min={1} />
          </Field>
        </Card>
      </div>
    </>
  );
}
