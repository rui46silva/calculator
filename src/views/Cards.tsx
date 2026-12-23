'use client';

import { useMemo, useState } from 'react';
import { CardFace } from '../components/CardFace';
import { Stat } from '../components/ui';
import { newId, useStore } from '../data/store';
import type { AppData, CardKind, PaymentCard } from '../data/types';
import { date, money } from '../lib/format';
import { CARD_COLORS, CARD_KIND_LABELS, cardSummaries, chargeCollection, type Charge } from '../lib/finance/cards';
import { FREQUENCY_LABELS } from '../lib/finance/frequency';
import { parseAmount } from '../lib/quickAdd';
import { showToast } from '../components/Toast';

const KIND_ICON: Record<Charge['kind'], string> = { subscription: 'Subscrição', expense: 'Despesa fixa', loan: 'Prestação' };

export function Cards() {
  const { data } = useStore();
  const summary = useMemo(() => cardSummaries(data), [data]);
  const [chosen, setEditing] = useState<PaymentCard | 'new' | null>(null);
  // With no cards yet, the form is already open (the data loads after the first render).
  const editing = chosen ?? (data.cards?.length ? null : 'new');

  return (
    <div className="cards-page">
      <header className="cards-head">
        <div>
          <h1>Cartões</h1>
          <p className="muted lead">
            Diz-nos em que cartão ou conta sai cada subscrição, conta e prestação. Mostramos quanto precisas de ter em cada um por mês, e quanto
            ainda vai sair até ao fim do mês.
          </p>
        </div>
        {editing === null && (
          <button className="primary" onClick={() => setEditing('new')}>
            + Adicionar cartão
          </button>
        )}
      </header>

      <div className="stats">
        <Stat label="Débitos automáticos por mês" value={money(summary.total)} hint={`${summary.cards.reduce((a, c) => a + c.charges.length, 0) + summary.unassigned.length} pagamentos`} />
        <Stat label="Ainda saem este mês" value={money(summary.cards.reduce((a, c) => a + c.leftThisMonth, 0))} hint="Nos cartões que indicaste" />
        <Stat
          label="Sem cartão"
          value={money(summary.unassignedMonthly)}
          hint={summary.unassigned.length ? `${summary.unassigned.length} por atribuir` : 'Tudo atribuído'}
          tone={summary.unassigned.length ? 'bad' : 'good'}
        />
      </div>

      {editing !== null && <CardEditor card={editing === 'new' ? null : editing} done={() => setEditing(null)} />}

      <div className="cards-grid">
        {summary.cards.map((s) => (
          <section key={s.card.id} className="panel card-panel">
            <CardFace card={s.card}>
              <span className="card-need-label">Precisas por mês</span>
              <span className="card-need">{money(s.monthly)}</span>
            </CardFace>
            <dl className="card-facts">
              <div>
                <dt>Ainda sai este mês</dt>
                <dd>{money(s.leftThisMonth)}</dd>
              </div>
              <div>
                <dt>Próximo</dt>
                <dd>{s.next ? `${s.next.name} · ${date(s.next.date)}` : '—'}</dd>
              </div>
            </dl>
            <BalanceLine card={s.card} shortfall={s.shortfall} left={s.leftThisMonth} />
            {s.charges.length ? (
              <ChargeList charges={s.charges} data={data} />
            ) : (
              <p className="muted small">Ainda nada neste cartão. Atribui pagamentos em baixo, em “Sem cartão”.</p>
            )}
            <div className="card-actions">
              <button className="link" onClick={() => setEditing(s.card)}>
                Editar cartão
              </button>
            </div>
          </section>
        ))}
      </div>

      {summary.unassigned.length > 0 && (
        <section className="panel">
          <h2>Sem cartão</h2>
          <p className="muted small">
            {data.cards?.length ? 'Toca no cartão de onde sai cada pagamento.' : 'Adiciona primeiro um cartão; depois tocas no cartão de onde sai cada pagamento.'}
          </p>
          <ChargeList charges={summary.unassigned} data={data} assign />
        </section>
      )}
    </div>
  );
}

function BalanceLine({ card, shortfall, left }: { card: PaymentCard; shortfall: number | null; left: number }) {
  const { upsert } = useStore();
  const [value, setValue] = useState(card.balance !== undefined ? String(card.balance).replace('.', ',') : '');
  if (card.kind === 'credit') return <p className="muted small">Cartão de crédito: o total vem no extrato do mês seguinte.</p>;
  const save = () => {
    const v = parseAmount(value);
    upsert('cards', { ...card, balance: Number.isNaN(v) ? undefined : v });
  };
  return (
    <div className="card-balance">
      <label>
        <span>Saldo neste cartão</span>
        <input inputMode="decimal" placeholder="Opcional" value={value} onChange={(e) => setValue(e.target.value.replace(/[^\d.,-]/g, ''))} onBlur={save} onKeyDown={(e) => e.key === 'Enter' && save()} />
      </label>
      {shortfall === null ? null : shortfall > 0 ? (
        <span className="status status-over">Faltam {money(shortfall)} para este mês</span>
      ) : left > 0 ? (
        <span className="status status-ok">✓ Chega para este mês</span>
      ) : null}
    </div>
  );
}

function ChargeList({ charges, data, assign = false }: { charges: Charge[]; data: AppData; assign?: boolean }) {
  const { upsert } = useStore();
  const cards = data.cards ?? [];

  const move = (c: Charge, cardId: string | undefined) => {
    const col = chargeCollection(c.kind);
    const item = (data[col] as { id: string; cardId?: string }[]).find((x) => x.id === c.id);
    if (!item) return;
    const prev = item.cardId;
    upsert(col, { ...item, cardId } as never);
    const name = cards.find((k) => k.id === cardId)?.name;
    showToast(name ? `${c.name} → ${name}` : `${c.name} sem cartão`, { label: 'Anular', run: () => upsert(col, { ...item, cardId: prev } as never) });
  };

  return (
    <ul className="charge-list">
      {charges.map((c) => (
        <li key={c.id}>
          <div className="charge-main">
            <strong>{c.name}</strong>
            <small>
              {KIND_ICON[c.kind]} · {money(c.amount)} {c.frequency === 'monthly' ? 'por mês' : FREQUENCY_LABELS[c.frequency].toLowerCase()}
            </small>
          </div>
          {assign ? (
            <div className="qa-chips">
              {cards.map((k) => (
                <button key={k.id} className="qa-chip" onClick={() => move(c, k.id)}>
                  <span className="dot" style={{ background: CARD_COLORS[k.color]?.bg }} aria-hidden /> {k.name}
                </button>
              ))}
            </div>
          ) : (
            <>
              <span className="charge-amount">{money(c.monthly)}<small>/mês</small></span>
              <select aria-label={`Mudar ${c.name} de cartão`} value={c.cardId ?? ''} onChange={(e) => move(c, e.target.value || undefined)}>
                {cards.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.name}
                  </option>
                ))}
                <option value="">Sem cartão</option>
              </select>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}

function CardEditor({ card, done }: { card: PaymentCard | null; done: () => void }) {
  const { upsert, remove } = useStore();
  const [name, setName] = useState(card?.name ?? '');
  const [kind, setKind] = useState<CardKind>(card?.kind ?? 'debit');
  const [last4, setLast4] = useState(card?.last4 ?? '');
  const [color, setColor] = useState(card?.color ?? 'black');
  const preview: PaymentCard = { id: card?.id ?? 'preview', name: name || 'O meu cartão', kind, last4: last4 || undefined, color, balance: card?.balance };

  const save = () => {
    if (!name.trim()) return;
    upsert('cards', { ...preview, id: card?.id ?? newId(), name: name.trim() });
    showToast(card ? 'Cartão atualizado' : `${name.trim()} adicionado`);
    done();
  };

  return (
    <section className="panel card-editor">
      <CardFace card={preview} />
      <div className="qa-form">
        <label className="qa-block">
          <span className="qa-label">Nome</span>
          <input autoFocus value={name} placeholder="ex.: Visa CGD, Revolut, MB Way" onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} />
        </label>
        <div className="qa-block">
          <span className="qa-label">Tipo</span>
          <div className="qa-chips">
            {(Object.keys(CARD_KIND_LABELS) as CardKind[]).map((k) => (
              <button key={k} className={kind === k ? 'qa-chip on' : 'qa-chip'} onClick={() => setKind(k)}>
                {CARD_KIND_LABELS[k]}
              </button>
            ))}
          </div>
        </div>
        <div className="card-editor-row">
          <label className="qa-block">
            <span className="qa-label">Últimos 4 dígitos (opcional)</span>
            <input inputMode="numeric" placeholder="1234" value={last4} onChange={(e) => setLast4(e.target.value.replace(/\D/g, '').slice(0, 4))} />
          </label>
          <div className="qa-block">
            <span className="qa-label">Cor</span>
            <div className="swatches" role="radiogroup" aria-label="Cor">
              {Object.entries(CARD_COLORS).map(([k, c]) => (
                <button key={k} role="radio" aria-checked={color === k} aria-label={c.label} className={color === k ? 'swatch on' : 'swatch'} style={{ background: c.bg }} onClick={() => setColor(k)} />
              ))}
            </div>
          </div>
        </div>
        <div className="onboard-actions">
          {card ? (
            <button
              className="link danger-link"
              onClick={() => {
                remove('cards', card.id);
                done();
              }}
            >
              Apagar cartão
            </button>
          ) : (
            <span />
          )}
          <div>
            <button className="ghost" onClick={done}>
              Cancelar
            </button>
            <button className="primary" disabled={!name.trim()} onClick={save}>
              Guardar
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
