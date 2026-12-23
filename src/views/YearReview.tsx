'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useStore } from '../data/store';
import { Card, Stat } from '../components/ui';
import { reviewYears, yearReview, type YearReview as Review } from '../lib/review';
import { date, money, percent } from '../lib/format';

const MONTHS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const LONG = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const compact = new Intl.NumberFormat('pt-PT', { notation: 'compact', maximumFractionDigits: 1 });
const monthOf = (key: string) => LONG[Number(key.slice(5, 7)) - 1];

export function YearReview() {
  const { data } = useStore();
  const years = reviewYears(data);
  const [year, setYear] = useState(years[0]);
  const r = yearReview(data, year);

  return (
    <div className="review-page">
      <header className="review-head">
        <div>
          <h1>Revisão do ano</h1>
          <p className="muted">O teu ano em números: o que ganhaste, gastaste, poupaste e o que mudou.</p>
        </div>
        <div className="review-tools no-print">
          {years.length > 1 && (
            <div className="segmented" role="group" aria-label="Ano">
              {years.map((y) => (
                <button key={y} className={y === year ? 'on' : ''} aria-pressed={y === year} onClick={() => setYear(y)}>
                  {y}
                </button>
              ))}
            </div>
          )}
          <button className="ghost" onClick={() => window.print()}>
            Imprimir / PDF
          </button>
        </div>
      </header>

      {r.monthsCounted === 0 ? (
        <Card>
          <p className="muted">
            Ainda não há dados de {year}. Regista os teus <Link href="/orcamento">rendimentos e despesas</Link> e os{' '}
            <Link href="/movimentos">movimentos</Link> para veres aqui o teu ano.
          </p>
        </Card>
      ) : (
        <>
          <section className="review-hero">
            <p className="tip-kicker">{r.partial ? `${year} até agora` : `O teu ${year}`}</p>
            <h2>
              {r.saved >= 0 ? 'Poupaste' : 'Gastaste mais'} {money(Math.abs(r.saved))}
            </h2>
            <p>
              {r.saved >= 0 ? `${percent(r.savingsRate)} do que ganhaste` : 'do que ganhaste'} em {r.monthsCounted} {r.monthsCounted === 1 ? 'mês' : 'meses'}
              {r.savingsRate >= 0.2 ? ': acima dos 20% recomendados. Muito bem!' : r.saved > 0 ? '. O objetivo é chegar aos 20%.' : '.'}
            </p>
          </section>

          <div className="stats">
            <Stat label="Ganhaste" value={money(r.income)} hint="Rendimentos e entradas registadas" />
            <Stat label="Despesas fixas" value={money(r.fixed)} hint="Contas, subscrições e prestações" />
            <Stat label="Gastos do dia a dia" value={money(r.spent)} hint={`${r.movements} movimentos registados`} />
            <Stat label="Poupaste" value={money(r.saved)} tone={r.saved >= 0 ? 'good' : 'bad'} hint={percent(r.savingsRate)} />
          </div>

          <Card title="Poupança mês a mês">
            <MonthBars r={r} />
          </Card>

          <div className="grid-2">
            <Card title="Para onde foi o dinheiro">
              {r.categories.length ? (
                <ul className="bullets review-cats">
                  {r.categories.slice(0, 7).map((c) => {
                    const delta = c.previous !== null && c.previous > 0 ? c.amount / c.previous - 1 : null;
                    return (
                      <li key={c.category}>
                        <span className="bullet-label">{c.category}</span>
                        <span className="bullet-track">
                          <span className="bullet-bar" style={{ width: `${(c.amount / r.categories[0].amount) * 100}%` }} />
                        </span>
                        <span className="num">
                          {money(c.amount)}
                          {delta !== null && (
                            <span className={`muted small ${delta > 0.1 ? 'bad' : delta < -0.1 ? 'good' : ''}`}>
                              {' '}
                              {delta >= 0 ? '+' : '−'}
                              {Math.round(Math.abs(delta) * 100)}%
                            </span>
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="muted">Sem gastos pontuais registados.</p>
              )}
              {r.categories.some((c) => c.previous !== null) && <p className="muted small">Percentagens: comparação com {year - 1}.</p>}
            </Card>

            <Card title="Destaques">
              <ul className="highlights">
                {r.best && (
                  <li>
                    <span>Melhor mês</span>
                    <strong>
                      {monthOf(r.best.month)} · {money(r.best.saved)}
                    </strong>
                  </li>
                )}
                {r.worst && (
                  <li>
                    <span>Mês mais difícil</span>
                    <strong>
                      {monthOf(r.worst.month)} · {money(r.worst.saved)}
                    </strong>
                  </li>
                )}
                {r.biggest && (
                  <li>
                    <span>Maior despesa</span>
                    <strong>
                      {r.biggest.description} · {money(r.biggest.amount)}
                    </strong>
                    <span className="muted small">{date(r.biggest.date)}</span>
                  </li>
                )}
                <li>
                  <span>Subscrições num ano</span>
                  <strong>{money(r.subscriptionsPerYear)}</strong>
                  {r.rarelyUsedPerYear > 0 && <span className="muted small">{money(r.rarelyUsedPerYear)} em subscrições que quase não usas</span>}
                </li>
                <li>
                  <span>Desejos a que resististe</span>
                  <strong>{r.wishCount ? `${r.wishCount} · ${money(r.wishSaved)} poupados` : 'Nenhum ainda'}</strong>
                  {!r.wishCount && (
                    <span className="muted small">
                      Experimenta a <Link href="/desejos">lista de desejos</Link>.
                    </span>
                  )}
                </li>
              </ul>
            </Card>
          </div>

          <div className="grid-2">
            <Card title="Património">
              <ul className="highlights">
                {r.netWorth && (
                  <li>
                    <span>Património líquido</span>
                    <strong className={r.netWorth.to >= r.netWorth.from ? 'good' : 'bad'}>
                      {r.netWorth.to >= r.netWorth.from ? '+' : '−'}
                      {money(Math.abs(r.netWorth.to - r.netWorth.from))}
                    </strong>
                    <span className="muted small">
                      De {money(r.netWorth.from)} em {monthOf(r.netWorth.fromMonth)} para {money(r.netWorth.to)}
                    </span>
                  </li>
                )}
                <li>
                  <span>Dívida amortizada</span>
                  <strong>{money(r.debtPaid)}</strong>
                </li>
              </ul>
              {!r.netWorth && <p className="muted small">A evolução do património aparece a partir do segundo mês de utilização.</p>}
            </Card>
            <Card title="Metas">
              <ul className="highlights">
                <li>
                  <span>Já juntaste para as metas</span>
                  <strong>{money(r.goalsSaved)}</strong>
                </li>
                <li>
                  <span>Metas concluídas</span>
                  <strong>{r.goalsDone.length ? r.goalsDone.join(', ') : 'Nenhuma ainda'}</strong>
                </li>
              </ul>
            </Card>
          </div>

          <Card title={`Para ${r.partial ? 'o resto do ano' : year + 1}`}>
            <ul className="advice">
              {nextSteps(r).map((t) => (
                <li key={t} className="advice-info">
                  <span aria-hidden>i</span>
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}
    </div>
  );
}

function nextSteps(r: Review): string[] {
  const out: string[] = [];
  const perMonth = r.monthsCounted ? r.income / r.monthsCounted : 0;
  if (r.savingsRate < 0.2 && perMonth > 0) out.push(`Para poupar 20% precisas de mais ${money(Math.max(0, perMonth * 0.2 - r.saved / r.monthsCounted))} por mês. Vê onde no Plano 50/30/20.`);
  const top = r.categories[0];
  if (top) out.push(`${top.category} foi onde mais gastaste. Cortar 10% dá ${money(top.amount * 0.1 * (12 / Math.max(r.monthsCounted, 1)))} por ano.`);
  if (r.rarelyUsedPerYear > 0) out.push(`Cancelar as subscrições que quase não usas devolve-te ${money(r.rarelyUsedPerYear)} por ano.`);
  if (!out.length) out.push('Continua assim: regista os movimentos e revê os números no fim de cada mês.');
  return out;
}

/** Saved per month: bars up from a zero line, months that lost money go down. */
function MonthBars({ r }: { r: Review }) {
  const max = Math.max(1, ...r.months.map((m) => Math.abs(m?.saved ?? 0)));
  const hasNeg = r.months.some((m) => m && m.saved < 0);
  return (
    <>
      <div className={`mbars ${hasNeg ? 'with-neg' : ''}`} role="img" aria-label="Poupança de cada mês">
        {r.months.map((m, i) => (
          <div key={MONTHS[i]} className="mbar" title={m ? `${MONTHS[i]}: ${money(m.saved)}` : `${MONTHS[i]}: sem dados`}>
            <div className="mbar-up">{m && m.saved > 0 && <span style={{ height: `${(m.saved / max) * 100}%` }}>{compact.format(m.saved)}</span>}</div>
            {hasNeg && <div className="mbar-down">{m && m.saved < 0 && <span style={{ height: `${(-m.saved / max) * 100}%` }}>{compact.format(m.saved)}</span>}</div>}
            <em className={m ? '' : 'muted'}>{MONTHS[i]}</em>
          </div>
        ))}
      </div>
      <details className="table-details">
        <summary>Ver tabela</summary>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Mês</th>
                <th className="num">Rendimento</th>
                <th className="num">Fixas</th>
                <th className="num">Gastos</th>
                <th className="num">Poupança</th>
              </tr>
            </thead>
            <tbody>
              {r.months.map((m, i) =>
                m ? (
                  <tr key={MONTHS[i]}>
                    <td>{MONTHS[i]}</td>
                    <td className="num">{money(m.income)}</td>
                    <td className="num">{money(m.fixed)}</td>
                    <td className="num">{money(m.spent)}</td>
                    <td className={`num ${m.saved < 0 ? 'bad' : ''}`}>{money(m.saved)}</td>
                  </tr>
                ) : null,
              )}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}
