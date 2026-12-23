'use client';

import { remindersFor } from '../lib/reminders';
import Link from 'next/link';
import { useState, type CSSProperties, type ReactNode } from 'react';
import { useStore } from '../data/store';
import type { AppData } from '../data/types';
import { money, percent, date } from '../lib/format';
import { monthlySummary } from '../lib/summary';
import { averageMonthlyByCategory, fixedNames, monthKey } from '../lib/finance/transactions';
import { normalizeDescription } from '../lib/finance/recurring';
import { goalPlan } from '../lib/finance/goals';
import { LIQUID_TYPES, financialHealth, netWorthChange, safeToSpend, savingTips, yearByMonth, type MonthResult } from '../lib/insights';
import { TimeChart } from '../components/TimeChart';
import { forecastBalance } from '../lib/finance/forecast';
import { MarketDropAlert } from './MarketDropAlert';
import { CardFace } from '../components/CardFace';
import { CARD_COLORS, cardSummaries } from '../lib/finance/cards';

const MONTHS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const compact = new Intl.NumberFormat('pt-PT', { notation: 'compact', maximumFractionDigits: 1 });
const signed = (n: number) => `${n >= 0 ? '+' : '−'}${money(Math.abs(n))}`;
const monthName = (d: Date) => d.toLocaleDateString('pt-PT', { month: 'long' });

export function Dashboard() {
  const { data, user, space, household } = useStore();
  const shared = space === 'shared';
  const today = new Date();
  const s = monthlySummary(data, today);
  const isEmpty = !data.incomes.length && !data.expenses.length && !data.loans.length && !data.subscriptions.length;
  const firstName = (user.name || '').trim().split(/\s+/)[0];
  const change = netWorthChange(data, today);
  const gain = s.portfolioValue - s.invested;

  const alerts = remindersFor(data, today).filter((r) => !r.key.startsWith('goal:'));

  return (
    <div className="dash">
      <header className="dash-head">
        <div>
          <h1>{shared ? 'Resumo partilhado' : firstName ? `Olá, ${firstName}` : 'Resumo'}</h1>
          <p className="muted">{shared ? `Assim estão as finanças de ${household?.name ?? 'casa'} em ${monthName(today)}.` : `Assim estão as tuas finanças em ${monthName(today)}.`}</p>
        </div>
        <div className="kpis">
          <Kpi label="Património líquido" value={money(s.netWorth)} sub={change ? `${signed(change.change)} este ano` : 'Bens + investimentos − dívidas'} href="/patrimonio" />
          <Kpi label="Sobra por mês" value={money(s.balance)} sub={s.income > 0 ? `${percent(Math.max(0, s.balance) / s.income)} do rendimento` : 'Rendimento − saídas'} href="/plano" tone={s.balance < 0 ? 'bad' : undefined} />
          <Kpi label="Investimentos" value={money(s.portfolioValue)} sub={s.invested > 0 ? `${signed(gain)} (${percent(gain / s.invested)})` : 'Valor atual'} href="/investimentos" />
        </div>
      </header>

      {data.investments.length > 0 && <MarketDropAlert />}
      {isEmpty && <GettingStarted data={data} shared={shared} />}

      {alerts.length > 0 && (
        <ul className="advice alerts">
          {alerts.map((r) => (
            <li key={r.key} className={r.level === 'urgent' ? 'advice-bad' : r.level === 'soon' ? 'advice-warn' : 'advice-info'}>
              <span aria-hidden>{r.level === 'urgent' ? '!' : r.level === 'soon' ? '!' : 'i'}</span>
              <span>
                <strong>{r.title}</strong> · {r.body} <Link href={r.url}>Ver</Link>
              </span>
            </li>
          ))}
        </ul>
      )}

      {!isEmpty && (
        <div className="dash-grid">
          <HealthCard data={data} />
          <SpendCard data={data} />
          <TipCard data={data} />
          <CategoryCard data={data} />
          <ActivityCard data={data} />
          <CardsCard data={data} />
          <ForecastCard data={data} />
          <GoalsCard data={data} />
          <MoneyCard data={data} />
          <MonthsCard data={data} />
          <NetWorthCard data={data} />
        </div>
      )}
    </div>
  );
}

function Kpi({ label, value, sub, href, tone }: { label: string; value: string; sub: string; href: string; tone?: 'bad' }) {
  return (
    <Link href={href} className="kpi">
      <span className="kpi-value">
        <strong className={tone}>{value}</strong>
        <span aria-hidden className="kpi-arrow">↗</span>
      </span>
      <span className="kpi-label">{label}</span>
      <span className="kpi-sub">{sub}</span>
    </Link>
  );
}

function Panel({ title, sub, href, linkLabel, className = '', children }: { title: string; sub?: string; href?: string; linkLabel?: string; className?: string; children: ReactNode }) {
  return (
    <section className={`panel ${className}`}>
      <header className="panel-head">
        <div>
          <h2>{title}</h2>
          {sub && <p className="muted small">{sub}</p>}
        </div>
        {href && (
          <Link href={href} className={linkLabel ? 'pill-link' : 'round-link'} aria-label={linkLabel ?? `Abrir ${title}`}>
            {linkLabel ?? '↗'}
          </Link>
        )}
      </header>
      {children}
    </section>
  );
}

function GettingStarted({ data, shared }: { data: AppData; shared: boolean }) {
  const steps = [
    { done: data.incomes.length > 0, label: 'Adiciona os teus rendimentos', href: '/orcamento' },
    { done: data.expenses.length > 0, label: 'Regista as despesas fixas (renda, luz, água…)', href: '/orcamento' },
    { done: data.loans.length > 0 || data.subscriptions.length > 0, label: 'Junta créditos e subscrições', href: '/creditos' },
    { done: (data.transactions ?? []).length > 0, label: 'Começa a registar os gastos do dia a dia', href: '/movimentos' },
  ];
  return (
    <section className="panel getting-started">
      <div className="gs-hero">
        <div>
          <h2>Vamos montar o teu resumo</h2>
          <p className="muted small">
            {shared
              ? 'Junta as contas da casa: rendimentos que entram para despesas comuns, contas fixas, subscrições e os cartões de onde saem. Usa o botão + para registar.'
              : 'Quatro perguntas rápidas: quanto recebes, que contas pagas, quanto tens na conta e quando queres ser avisado.'}
          </p>
        </div>
        {!shared && (
          <Link href="/comecar" className="button primary">
            Começar (2 minutos)
          </Link>
        )}
      </div>
      <p className="muted small">Ou faz por partes:</p>
      <ol className="checklist">
        {steps.map((st) => (
          <li key={st.label} className={st.done ? 'done' : ''}>
            <span aria-hidden>{st.done ? '✓' : ''}</span>
            <Link href={st.href}>{st.label}</Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

function HealthCard({ data }: { data: AppData }) {
  const h = financialHealth(data);
  return (
    <Panel title="Saúde financeira" sub="De 0 a 100, a partir de cinco indicadores" className="span-5">
      {h.score === null ? (
        <p className="muted">Adiciona os teus rendimentos para calcular.</p>
      ) : (
        <>
          <div className="score">
            <strong>{h.score}</strong>
            <span className="score-of">/100</span>
            <span className={`score-label score-${h.score >= 60 ? 'ok' : h.score >= 40 ? 'mid' : 'low'}`}>{h.label}</span>
          </div>
          <ul className="pillars">
            {h.pillars.map((p) => (
              <li key={p.key}>
                <Link href={p.href} className="pillar">
                  <span className="pillar-top">
                    <span>{p.label}</span>
                    <strong>{p.value}</strong>
                  </span>
                  <span className="meter" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p.score * 100)} aria-label={p.label}>
                    <span style={{ width: `${Math.max(p.score * 100, 2)}%` }} />
                  </span>
                  <span className="muted small">{p.explain}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}

function SpendCard({ data }: { data: AppData }) {
  const s = safeToSpend(data);
  const over = s.left < 0;
  return (
    <Panel title="Podes gastar este mês" sub="Depois das contas fixas, investimentos e metas" href="/movimentos" className="span-4">
      <div className="big-number">
        <strong className={over ? 'bad' : ''}>{money(s.left)}</strong>
        <span className="muted">{over ? 'acima do que tinhas disponível' : `≈ ${money(s.perDay)} por dia nos próximos ${s.daysLeft} dias`}</span>
      </div>
      <div className="meter thick" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(s.used, 1) * 100)} aria-label="Disponível já gasto">
        <span className={s.used >= 1 ? 'over' : s.used >= 0.8 ? 'warn' : ''} style={{ width: `${Math.min(s.used, 1) * 100}%` }} />
      </div>
      <ul className="waterfall compact">
        <li>
          <span>Rendimento do mês</span>
          <strong>{money(s.income)}</strong>
        </li>
        <li className="minus">
          <span>Despesas fixas, subscrições e prestações</span>
          <strong>−{money(s.fixed)}</strong>
        </li>
        <li className="minus">
          <span>Investimentos e metas</span>
          <strong>−{money(s.saving)}</strong>
        </li>
        <li className="minus">
          <span>Já gasto (movimentos)</span>
          <strong>−{money(s.spent)}</strong>
        </li>
      </ul>
    </Panel>
  );
}

function TipCard({ data }: { data: AppData }) {
  const tips = savingTips(data);
  const [i, setI] = useState(0);
  const tip = tips[i % Math.max(tips.length, 1)];
  return (
    <section className="panel tip-card span-3">
      <Coins />
      {tip ? (
        <>
          <p className="tip-kicker">{tip.monthly > 0 ? 'Como poupar' : 'Próximo passo'}</p>
          <h2 className="tip-title">{tip.monthly > 0 ? <>{money(tip.monthly)} <span>por mês</span></> : tip.title}</h2>
          {tip.monthly > 0 && <p className="tip-sub">{tip.title}</p>}
          <p className="tip-body">{tip.body}</p>
          <div className="tip-actions">
            <Link href={tip.href} className="pill-link dark">
              Ver como
            </Link>
            {tips.length > 1 && (
              <button className="tip-next" onClick={() => setI(i + 1)}>
                Outra dica ({(i % tips.length) + 1}/{tips.length})
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          <p className="tip-kicker">Tudo em ordem</p>
          <h2 className="tip-title">Bom trabalho!</h2>
          <p className="tip-body">Não encontrámos gastos fora do normal nem subscrições esquecidas. Continua a registar os movimentos.</p>
        </>
      )}
    </section>
  );
}

function CategoryCard({ data }: { data: AppData }) {
  const today = new Date();
  const key = monthKey(today);
  const fixed = fixedNames(data);
  const avg = averageMonthlyByCategory(data.transactions ?? [], new Date(today.getFullYear(), today.getMonth(), 0), fixed);
  const now = new Map<string, number>();
  for (const t of data.transactions ?? []) {
    if (t.type !== 'expense' || monthKey(t.date) !== key || fixed.has(normalizeDescription(t.description))) continue;
    now.set(t.category, (now.get(t.category) ?? 0) + t.amount);
  }
  const cats = [...new Set([...now.keys(), ...avg.keys()])]
    .map((c) => ({ c, now: now.get(c) ?? 0, avg: avg.get(c) ?? 0 }))
    .sort((a, b) => Math.max(b.now, b.avg) - Math.max(a.now, a.avg));
  const top = cats.slice(0, 6);
  const rest = cats.slice(6);
  if (rest.length) top.push({ c: 'Outras', now: rest.reduce((a, x) => a + x.now, 0), avg: rest.reduce((a, x) => a + x.avg, 0) });
  const max = Math.max(1, ...top.map((x) => Math.max(x.now, x.avg)));
  const total = [...now.values()].reduce((a, b) => a + b, 0);
  const usual = [...avg.values()].reduce((a, b) => a + b, 0);

  return (
    <Panel title="Gastos do mês por categoria" sub={`${money(total)} em gastos pontuais até hoje`} href="/movimentos" className="span-7">
      {top.length ? (
        <>
          <div className="bullet-legend muted small">
            <span>
              <i className="key-bar" /> Este mês
            </span>
            <span>
              <i className="key-tick" /> Média dos últimos 3 meses
            </span>
          </div>
          <ul className="bullets">
            {top.map((x) => (
              <li key={x.c} title={`${x.c}: ${money(x.now)} este mês · média ${money(x.avg)}`}>
                <span className="bullet-label">{x.c}</span>
                <span className="bullet-track">
                  <span className={`bullet-bar ${x.avg > 0 && x.now > x.avg * 1.1 ? 'above' : ''}`} style={{ width: `${(x.now / max) * 100}%` }} />
                  {x.avg > 0 && <span className="bullet-tick" style={{ left: `${(x.avg / max) * 100}%` }} />}
                </span>
                <span className="num">
                  {money(x.now)}
                  {x.avg > 0 && <span className="muted small"> / {compact.format(x.avg)} €</span>}
                </span>
              </li>
            ))}
          </ul>
          {usual > 0 && (
            <p className="muted small category-foot">
              Num mês normal gastas cerca de {money(usual)} fora das contas fixas.{' '}
              {total > usual ? `Este mês já vais ${money(total - usual)} acima.` : `Ainda tens ${money(usual - total)} até chegares a esse valor.`}
            </p>
          )}
        </>
      ) : (
        <p className="muted">
          Ainda sem gastos registados. Adiciona-os em <Link href="/movimentos">Movimentos</Link> ou importa o extrato do banco.
        </p>
      )}
    </Panel>
  );
}

function ActivityCard({ data }: { data: AppData }) {
  const recent = [...(data.transactions ?? [])].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  return (
    <Panel title="Últimos movimentos" href="/movimentos" linkLabel="Ver todos" className="span-5">
      {recent.length ? (
        <ul className="activity">
          {recent.map((t) => (
            <li key={t.id}>
              <span className={`activity-icon ${t.type}`} aria-hidden>
                {t.type === 'income' ? '↙' : '↗'}
              </span>
              <span className="activity-text">
                <strong>{t.description}</strong>
                <span className="muted small">
                  {t.category} · {date(t.date)}
                </span>
              </span>
              <strong className={`num ${t.type === 'income' ? 'good' : ''}`}>
                {t.type === 'income' ? '+' : '−'}
                {money(t.amount)}
              </strong>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">Nenhum movimento ainda.</p>
      )}
    </Panel>
  );
}

const TILE_GROUPS = [
  { key: 'liquid', label: 'Contas e depósitos', className: 'tile-lime' },
  { key: 'invest', label: 'Investimentos', className: 'tile-ink' },
  { key: 'home', label: 'Imóveis', className: 'tile-olive' },
  { key: 'car', label: 'Veículos', className: 'tile-sage' },
  { key: 'other', label: 'Outros', className: 'tile-pale' },
] as const;

function MoneyCard({ data }: { data: AppData }) {
  const s = monthlySummary(data);
  const assets = data.assets ?? [];
  const sumOf = (pred: (t: string) => boolean) => assets.filter((a) => pred(a.type)).reduce((x, a) => x + a.value, 0);
  const values: Record<(typeof TILE_GROUPS)[number]['key'], number> = {
    liquid: sumOf((t) => LIQUID_TYPES.has(t)) || (data.budgetRule?.emergencyFund ?? 0),
    invest: s.portfolioValue,
    home: sumOf((t) => t === 'Imóvel'),
    car: sumOf((t) => t === 'Automóvel'),
    other: sumOf((t) => !LIQUID_TYPES.has(t) && t !== 'Imóvel' && t !== 'Automóvel'),
  };
  const total = Object.values(values).reduce((a, b) => a + b, 0);
  const groups = TILE_GROUPS.map((g) => ({ ...g, value: values[g.key] })).filter((g) => g.value > 0);

  return (
    <Panel title="Onde está o teu dinheiro" sub="Bens, contas e investimentos" href="/patrimonio" className="span-7">
      {total > 0 ? (
        <div className="money">
          <div className="tiles" role="list">
            {groups.map((g) => {
              const share = g.value / total;
              return (
                <div key={g.key} role="listitem" className={`tile ${g.className}`} style={{ flexGrow: Math.max(share, 0.06) }} title={`${g.label}: ${money(g.value)}`}>
                  <span className="tile-pct">{Math.round(share * 100)}%</span>
                  {share >= 0.12 && <span className="tile-label">{g.label}</span>}
                </div>
              );
            })}
          </div>
          <div className="money-side">
            <div>
              <strong className="money-big">{money(total)}</strong>
              <span className="muted small">Total que tens</span>
            </div>
            <div>
              <strong className="money-big">{money(s.debtBalance)}</strong>
              <span className="muted small">Dívidas em aberto</span>
            </div>
          </div>
          <ul className="tile-legend">
            {groups.map((g) => (
              <li key={g.key}>
                <i className={`swatch ${g.className}`} />
                {g.label}
                <strong>{money(g.value)}</strong>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="muted">
          Regista as tuas contas, casa ou carro em <Link href="/patrimonio">Património</Link> e os investimentos em{' '}
          <Link href="/investimentos">Investimentos</Link> para veres onde está o teu dinheiro.
        </p>
      )}
    </Panel>
  );
}

function GoalsCard({ data }: { data: AppData }) {
  const goals = (data.goals ?? []).map((g) => ({ g, p: goalPlan(g) })).sort((a, b) => Number(a.p.status === 'done') - Number(b.p.status === 'done'));
  const active = goals.filter((x) => x.p.status !== 'done').length;
  return (
    <Panel title="Metas de poupança" sub={goals.length ? `${active} em curso` : undefined} href="/metas" className="span-5">
      {goals.length ? (
        <div className="goal-bars">
          {goals.slice(0, 4).map(({ g, p }) => (
            <div key={g.id} className="goal-col" title={`${g.name}: ${money(g.saved)} de ${money(g.target)}`}>
              <span className="goal-name">
                {g.icon} {g.name}
              </span>
              <span className={`goal-fill ${p.status}`} style={{ height: `${Math.max(p.progress * 100, 12)}%` }}>
                <strong>{Math.round(p.progress * 100)}%</strong>
              </span>
              <span className="muted small goal-foot">{p.status === 'done' ? 'Concluída' : p.monthly > 0 ? `${money(p.monthly)}/mês` : money(p.remaining)}</span>
            </div>
          ))}
        </div>
      ) : (
        <p className="muted">
          Cria uma meta (férias, carro, fundo de emergência) em <Link href="/metas">Metas</Link> e acompanha aqui o progresso.
        </p>
      )}
    </Panel>
  );
}

function MonthsCard({ data }: { data: AppData }) {
  const months = yearByMonth(data);
  const known = months.filter((m): m is MonthResult => m !== null);
  const saved = known.reduce((a, m) => a + m.saved, 0);
  const max = Math.max(1, ...known.map((m) => Math.abs(m.saved)));
  const current = new Date().getMonth();
  return (
    <Panel title="Mês a mês" sub={known.length ? `${signed(saved)} poupados este ano` : 'Poupança de cada mês'} href="/relatorio" className="span-5">
      <div className="months" role="list">
        {months.map((m, i) => {
          const level = m ? Math.abs(m.saved) / max : 0;
          const tone = !m ? 'none' : m.saved < 0 ? 'neg' : 'pos';
          return (
            <div
              key={MONTHS[i]}
              role="listitem"
              className={`month-cell ${tone} ${i === current ? 'current' : ''} ${level > 0.55 ? 'strong' : ''}`}
              style={m ? ({ '--lvl': `${Math.round(20 + level * 70)}%` } as CSSProperties) : undefined}
              title={m ? `${MONTHS[i]}: rendimento ${money(m.income)} − fixas ${money(m.fixed)} − gastos ${money(m.spent)} = ${money(m.saved)}` : `${MONTHS[i]}: sem dados`}
            >
              {m && <strong>{compact.format(m.saved)}</strong>}
              <span>{MONTHS[i]}</span>
            </div>
          );
        })}
      </div>
      <p className="muted small months-note">Rendimento − despesas fixas − gastos registados. Passa o rato para ver o detalhe.</p>
    </Panel>
  );
}

function ForecastCard({ data }: { data: AppData }) {
  const f = forecastBalance(data, new Date(), 45);
  const next = f.days.flatMap((d) => d.events.map((e) => ({ ...e, date: d.date, after: d.balance }))).slice(0, 4);
  const in30 = f.days[30];
  const dayIdx = (iso: string) => Math.round(new Date(`${iso}T12:00:00`).getTime() / 86_400_000);
  return (
    <Panel title="Previsão de saldo" sub={f.source === 'none' ? 'Indica o saldo da conta para começar' : 'Próximos 45 dias'} href="/previsao" className="span-7">
      <div className="forecast-mini">
        <div className="forecast-nums">
          <div>
            <span className="muted small">Hoje</span>
            <strong>{money(f.today)}</strong>
          </div>
          <div>
            <span className="muted small">Daqui a 30 dias</span>
            <strong className={in30.balance < 0 ? 'bad' : ''}>{money(in30.balance)}</strong>
          </div>
          <div>
            <span className="muted small">Mais baixo ({date(f.lowest.date).slice(0, 5)})</span>
            <strong className={f.lowest.balance < 0 ? 'bad' : ''}>{money(f.lowest.balance)}</strong>
          </div>
        </div>
        <TimeChart
          ariaLabel="Saldo previsto nos próximos 45 dias"
          x={f.days.map((d) => dayIdx(d.date))}
          series={[{ kind: 'line', key: 'b', label: 'Saldo previsto', color: 'var(--text)', values: f.days.map((d) => d.balance) }]}
          formatX={(i) => new Date(i * 86_400_000).toLocaleDateString('pt-PT', { day: 'numeric', month: 'short' })}
          formatY={money}
          formatTick={(v) => compact.format(v)}
          height={130}
        />
      </div>
      {next.length > 0 && (
        <ul className="activity compact">
          {next.map((e, i) => (
            <li key={`${e.date}-${e.title}-${i}`}>
              <span className="activity-icon date" aria-hidden>
                <strong>{Number(e.date.slice(8, 10))}</strong>
                <span>{MONTHS[Number(e.date.slice(5, 7)) - 1]}</span>
              </span>
              <span className="activity-text">
                <strong>{e.title}</strong>
                <span className="muted small">Saldo depois: {money(e.after)}</span>
              </span>
              <strong className={`num ${e.amount > 0 ? 'good' : ''}`}>
                {e.amount > 0 ? '+' : '−'}
                {money(Math.abs(e.amount))}
              </strong>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

const monthIndex = (key: string) => {
  const [y, m] = key.split('-').map(Number);
  return y * 12 + (m - 1);
};

function NetWorthCard({ data }: { data: AppData }) {
  const snaps = data.snapshots ?? [];
  if (snaps.length < 2) return null;
  return (
    <Panel title="Evolução do património líquido" sub="Fotografia guardada no fim de cada mês" href="/patrimonio" className="span-12">
      <TimeChart
        ariaLabel="Evolução do património líquido"
        x={snaps.map((x) => monthIndex(x.month))}
        series={[{ kind: 'line', key: 'net', label: 'Património líquido', color: 'var(--text)', values: snaps.map((x) => x.netWorth) }]}
        formatX={(i) => new Date(Math.floor(i / 12), i % 12, 1).toLocaleDateString('pt-PT', { month: 'short', year: 'numeric' })}
        formatY={money}
        formatTick={(v) => compact.format(v)}
        height={200}
      />
    </Panel>
  );
}

/** Line drawing of a stack of coins for the tip card. */
function Coins() {
  return (
    <svg className="tip-art" viewBox="0 0 160 120" aria-hidden>
      <g fill="none" stroke="currentColor" strokeWidth="2.2">
        {[0, 1, 2, 3].map((i) => (
          <g key={i} transform={`translate(0 ${-i * 14})`}>
            <path d="M20 100v8c0 7 18 12 40 12s40-5 40-12v-8" />
            <ellipse cx="60" cy="100" rx="40" ry="12" />
          </g>
        ))}
        <g transform="translate(70 8)">
          <path d="M20 100v8c0 7 14 10 30 10s30-3 30-10v-8" />
          <ellipse cx="50" cy="100" rx="30" ry="9" />
        </g>
        <ellipse cx="60" cy="58" rx="22" ry="6" strokeDasharray="4 5" />
        <path d="M118 40l8-8M128 54h10M112 30l2-11" />
      </g>
    </svg>
  );
}

function CardsCard({ data }: { data: AppData }) {
  const r = cardSummaries(data);
  if (!r.total && !(data.cards ?? []).length) return null;
  const hasCards = r.cards.length > 0;
  const parts = [
    ...r.cards.filter((c) => c.monthly > 0).map((c) => ({ key: c.card.id, label: c.card.name, value: c.monthly, color: CARD_COLORS[c.card.color]?.bg ?? '#151612' })),
    ...(r.unassignedMonthly > 0 ? [{ key: 'none', label: 'Sem cartão', value: r.unassignedMonthly, color: '' }] : []),
  ];
  return (
    <Panel
      title="Os teus cartões"
      sub={`Precisas de ${money(r.total)} por mês para as subscrições, contas e prestações`}
      href="/cartoes"
      className="span-12"
    >
      {parts.length > 0 && (
        <>
          <div className="cards-split" role="img" aria-label={parts.map((p) => `${p.label}: ${money(p.value)}`).join(', ')}>
            {parts.map((p) => (
              <span key={p.key} className={p.key === 'none' ? 'cards-unassigned' : undefined} style={{ width: `${(p.value / r.total) * 100}%`, background: p.color || undefined }} />
            ))}
          </div>
          <ul className="cards-legend">
            {parts.map((p) => (
              <li key={p.key}>
                <i className={p.key === 'none' ? 'cards-unassigned' : undefined} style={{ background: p.color || undefined }} aria-hidden />
                {p.label} <b>{money(p.value)}</b>
              </li>
            ))}
          </ul>
        </>
      )}
      {hasCards ? (
        <div className="cards-strip" style={{ marginTop: 16 }}>
          {r.cards.map((c) => (
            <Link key={c.card.id} href="/cartoes" className="card-mini">
              <CardFace card={c.card} small>
                <span className="card-need-label">Por mês</span>
                <span className="card-need">{money(c.monthly)}</span>
              </CardFace>
              <div className="card-mini-sub">
                <span>Ainda sai este mês: {money(c.leftThisMonth)}</span>
                {c.shortfall !== null && c.shortfall > 0 && <span className="status status-over">Faltam {money(c.shortfall)}</span>}
                {c.shortfall === 0 && c.leftThisMonth > 0 && <span className="status status-ok">✓ Chega</span>}
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <p className="muted small" style={{ marginTop: 12 }}>
          Diz em que cartão sai cada pagamento para saberes quanto precisas de ter em cada um. <Link href="/cartoes">Adicionar cartões</Link>
        </p>
      )}
      {hasCards && r.unassigned.length > 0 && (
        <p className="muted small" style={{ marginTop: 12 }}>
          {r.unassigned.length} {r.unassigned.length === 1 ? 'pagamento ainda não tem' : 'pagamentos ainda não têm'} cartão. <Link href="/cartoes">Atribuir</Link>
        </p>
      )}
    </Panel>
  );
}
