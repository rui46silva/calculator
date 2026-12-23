'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { newId, useStore } from '../data/store';
import { TRANSACTION_CATEGORIES } from '../data/types';
import { money } from '../lib/format';
import { suggestCategory } from '../lib/finance/transactions';
import { BILL_PRESETS, CATEGORY_EMOJI, INCOME_CATEGORIES, INCOME_EMOJI, buildBill, classifyBill, isoDate, parseAmount } from '../lib/quickAdd';
import { DEFAULT_NOTIFY_DAYS } from '../lib/reminders';
import { Icon } from './Icon';
import { CARD_COLORS } from '../lib/finance/cards';
import { showToast } from './Toast';

type Mode = 'menu' | 'expense' | 'income' | 'bill' | 'wish';

const CHOICES: { mode: Exclude<Mode, 'menu'>; emoji: string; title: string; hint: string }[] = [
  { mode: 'expense', emoji: '💸', title: 'Gastei', hint: 'Um café, o supermercado, um jantar' },
  { mode: 'income', emoji: '💰', title: 'Recebi', hint: 'Um extra, uma venda, um reembolso' },
  { mode: 'bill', emoji: '📅', title: 'Conta de todos os meses', hint: 'Renda, luz, internet, Netflix…' },
  { mode: 'wish', emoji: '🤍', title: 'Quero comprar', hint: 'Fica 30 dias a pensar antes de gastares' },
];

let openSheet: ((mode?: Mode) => void) | null = null;
/** Opens the quick-add sheet from anywhere (e.g. an empty state's button). */
export function openQuickAdd(mode: Mode = 'menu') {
  openSheet?.(mode);
}

/** The "+" button and the sheet behind it: every everyday record in two or three taps. */
export function QuickAdd({ hidden = false }: { hidden?: boolean }) {
  const [mode, setMode] = useState<Mode | null>(null);

  useEffect(() => {
    openSheet = (m = 'menu') => setMode(m);
    return () => {
      openSheet = null;
    };
  }, []);

  useEffect(() => {
    if (!mode) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMode(null);
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [mode]);

  return (
    <>
      {!hidden && (
        <button className="fab" aria-label="Adicionar" onClick={() => setMode('menu')}>
          <Icon name="plus" size={26} />
        </button>
      )}
      {mode && (
        <div className="sheet-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setMode(null)}>
          <div className="sheet qa" role="dialog" aria-modal="true" aria-label="Adicionar">
            <div className="qa-head">
              {mode !== 'menu' ? (
                <button className="icon-btn" aria-label="Voltar" onClick={() => setMode('menu')}>
                  ←
                </button>
              ) : (
                <span />
              )}
              <strong>{mode === 'menu' ? 'O que queres registar?' : CHOICES.find((c) => c.mode === mode)!.title}</strong>
              <button className="icon-btn" aria-label="Fechar" onClick={() => setMode(null)}>
                <Icon name="x" />
              </button>
            </div>
            {mode === 'menu' && (
              <div className="qa-menu">
                {CHOICES.map((c) => (
                  <button key={c.mode} className="qa-choice" onClick={() => setMode(c.mode)}>
                    <span className="qa-emoji" aria-hidden>
                      {c.emoji}
                    </span>
                    <span>
                      <strong>{c.title}</strong>
                      <small>{c.hint}</small>
                    </span>
                  </button>
                ))}
              </div>
            )}
            {(mode === 'expense' || mode === 'income') && <MovementForm key={mode} type={mode} done={() => setMode(null)} />}
            {mode === 'bill' && <BillForm done={() => setMode(null)} />}
            {mode === 'wish' && <WishForm done={() => setMode(null)} />}
          </div>
        </div>
      )}
    </>
  );
}

function AmountInput({ value, onChange, onEnter, focus = true }: { value: string; onChange: (v: string) => void; onEnter: () => void; focus?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (focus) ref.current?.focus();
  }, [focus]);
  return (
    <label className="qa-amount">
      <span className="sr-only">Valor</span>
      <input
        ref={ref}
        inputMode="decimal"
        autoComplete="off"
        placeholder="0,00"
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/[^\d.,]/g, ''))}
        onKeyDown={(e) => e.key === 'Enter' && onEnter()}
      />
      <span aria-hidden>€</span>
    </label>
  );
}

function Chips({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="qa-block">
      <span className="qa-label">{label}</span>
      <div className="qa-chips" role="radiogroup" aria-label={label}>
        {children}
      </div>
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" role="radio" aria-checked={on} className={on ? 'qa-chip on' : 'qa-chip'} onClick={onClick}>
      {children}
    </button>
  );
}

function MovementForm({ type, done }: { type: 'expense' | 'income'; done: () => void }) {
  const { data, upsert, remove } = useStore();
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const [when, setWhen] = useState<'today' | 'yesterday' | 'other'>('today');
  const [otherDate, setOtherDate] = useState(isoDate(new Date()));

  // Most used categories first, so the usual one is always the first chip.
  const categories = useMemo(() => {
    if (type === 'income') return [...INCOME_CATEGORIES];
    const count = new Map<string, number>();
    for (const t of data.transactions ?? []) if (t.type === 'expense') count.set(t.category, (count.get(t.category) ?? 0) + 1);
    return [...TRANSACTION_CATEGORIES].sort((a, b) => (count.get(b) ?? 0) - (count.get(a) ?? 0));
  }, [data.transactions, type]);

  const chosen = category ?? (type === 'income' ? 'Extra' : null);
  const value = parseAmount(amount);
  const valid = value > 0 && Boolean(chosen);

  const save = () => {
    if (!valid) return;
    const d = new Date();
    if (when === 'yesterday') d.setDate(d.getDate() - 1);
    const id = newId();
    upsert('transactions', {
      id,
      date: when === 'other' ? otherDate : isoDate(d),
      description: description.trim() || chosen!,
      amount: Math.round(value * 100) / 100,
      type,
      category: chosen!,
      source: 'manual',
    });
    showToast(`${type === 'expense' ? 'Gasto' : 'Entrada'} de ${money(value)} guardado`, { label: 'Anular', run: () => remove('transactions', id) });
    done();
  };

  return (
    <div className="qa-form">
      <AmountInput value={amount} onChange={setAmount} onEnter={save} />
      <Chips label={type === 'expense' ? 'Em quê?' : 'De onde?'}>
        {categories.map((c) => (
          <Chip key={c} on={chosen === c} onClick={() => (setCategory(c), setTouched(true))}>
            <span aria-hidden>{(type === 'expense' ? CATEGORY_EMOJI : INCOME_EMOJI)[c] ?? '•'}</span> {c}
          </Chip>
        ))}
      </Chips>
      <label className="qa-block">
        <span className="qa-label">Nota (opcional)</span>
        <input
          value={description}
          placeholder={type === 'expense' ? 'ex.: Jantar com amigos' : 'ex.: Venda no OLX'}
          onChange={(e) => {
            setDescription(e.target.value);
            if (type === 'expense' && !touched) setCategory(suggestCategory(e.target.value));
          }}
          onKeyDown={(e) => e.key === 'Enter' && save()}
        />
      </label>
      <Chips label="Quando?">
        <Chip on={when === 'today'} onClick={() => setWhen('today')}>
          Hoje
        </Chip>
        <Chip on={when === 'yesterday'} onClick={() => setWhen('yesterday')}>
          Ontem
        </Chip>
        <Chip on={when === 'other'} onClick={() => setWhen('other')}>
          Outro dia
        </Chip>
        {when === 'other' && <input type="date" value={otherDate} max={isoDate(new Date())} onChange={(e) => setOtherDate(e.target.value)} aria-label="Data" />}
      </Chips>
      <button className="primary qa-save" disabled={!valid} onClick={save}>
        {valid ? `Guardar ${money(value)}` : !(value > 0) ? 'Escreve o valor' : 'Escolhe a categoria'}
      </button>
    </div>
  );
}

function BillForm({ done }: { done: () => void }) {
  const { data, upsert, remove } = useStore();
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [day, setDay] = useState('');
  const cards = data.cards ?? [];
  const [cardId, setCardId] = useState<string | undefined>(cards.length === 1 ? cards[0].id : undefined);
  const value = parseAmount(amount);
  const dayNum = Number(day);
  const valid = name.trim().length > 0 && value > 0 && dayNum >= 1 && dayNum <= 31;
  const kind = name.trim() ? classifyBill(name).kind : null;
  const lead = data.notifyDaysBefore ?? DEFAULT_NOTIFY_DAYS;

  const save = () => {
    if (!valid) return;
    const bill = buildBill(newId(), name, Math.round(value * 100) / 100, dayNum);
    bill.item.cardId = cardId;
    if (bill.collection === 'subscriptions') upsert('subscriptions', bill.item);
    else upsert('expenses', bill.item);
    showToast(`${bill.item.name} guardado: avisamos-te ${lead ? `${lead} ${lead === 1 ? 'dia' : 'dias'} antes` : 'no dia'}`, {
      label: 'Anular',
      run: () => remove(bill.collection, bill.item.id),
    });
    done();
  };

  return (
    <div className="qa-form">
      <Chips label="Que conta é?">
        {BILL_PRESETS.map((p) => (
          <Chip key={p.name} on={name === p.name} onClick={() => setName(p.name)}>
            <span aria-hidden>{p.emoji}</span> {p.name}
          </Chip>
        ))}
      </Chips>
      <label className="qa-block">
        <span className="qa-label">Ou escreve o nome</span>
        <input value={name} placeholder="ex.: Explicações de inglês" onChange={(e) => setName(e.target.value)} />
      </label>
      <span className="qa-label">Quanto pagas por mês?</span>
      <AmountInput value={amount} onChange={setAmount} onEnter={save} focus={false} />
      <label className="qa-block">
        <span className="qa-label">Em que dia do mês?</span>
        <input className="qa-day" inputMode="numeric" placeholder="ex.: 8" value={day} onChange={(e) => setDay(e.target.value.replace(/\D/g, '').slice(0, 2))} onKeyDown={(e) => e.key === 'Enter' && save()} />
      </label>
      {cards.length > 0 && (
        <Chips label="De que cartão sai? (opcional)">
          {cards.map((k) => (
            <Chip key={k.id} on={cardId === k.id} onClick={() => setCardId(cardId === k.id ? undefined : k.id)}>
              <span className="dot" style={{ background: CARD_COLORS[k.color]?.bg }} aria-hidden /> {k.name}
            </Chip>
          ))}
        </Chips>
      )}
      {kind && (
        <p className="muted small">
          Vai para {kind === 'subscription' ? 'Subscrições' : 'Despesas fixas'}. Avisamos-te {lead ? `${lead} ${lead === 1 ? 'dia' : 'dias'} antes e` : ''} no dia de pagar.
        </p>
      )}
      <button className="primary qa-save" disabled={!valid} onClick={save}>
        {valid ? 'Guardar conta' : !name.trim() ? 'Escolhe ou escreve a conta' : !(value > 0) ? 'Escreve o valor' : 'Escreve o dia (1 a 31)'}
      </button>
    </div>
  );
}

function WishForm({ done }: { done: () => void }) {
  const { upsert, remove } = useStore();
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const value = parseAmount(amount);
  const valid = name.trim().length > 0 && value > 0;

  const save = () => {
    if (!valid) return;
    const id = newId();
    upsert('wishlist', { id, name: name.trim(), price: Math.round(value * 100) / 100, category: suggestCategory(name) ?? 'Compras', addedAt: isoDate(new Date()), status: 'waiting' });
    showToast(`${name.trim()} guardado: perguntamos daqui a 30 dias`, { label: 'Anular', run: () => remove('wishlist', id) });
    done();
  };

  return (
    <div className="qa-form">
      <label className="qa-block">
        <span className="qa-label">O que queres comprar?</span>
        <input autoFocus value={name} placeholder="ex.: Auscultadores sem fios" onChange={(e) => setName(e.target.value)} />
      </label>
      <span className="qa-label">Quanto custa?</span>
      <label className="qa-amount">
        <span className="sr-only">Preço</span>
        <input inputMode="decimal" placeholder="0,00" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ''))} onKeyDown={(e) => e.key === 'Enter' && save()} />
        <span aria-hidden>€</span>
      </label>
      <button className="primary qa-save" disabled={!valid} onClick={save}>
        {valid ? 'Guardar por 30 dias' : !name.trim() ? 'Escreve o que queres' : 'Escreve o preço'}
      </button>
    </div>
  );
}
