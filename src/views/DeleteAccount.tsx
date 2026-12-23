'use client';

import { useState } from 'react';
import { clearCaches, useStore } from '../data/store';
import { authClient } from '../lib/auth-client';

const WORD = 'ELIMINAR';

/** Two steps: a warning first, then the password and the typed word before the final button works. */
export function DeleteAccount() {
  const { user, household } = useStore();
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [password, setPassword] = useState('');
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [emailSent, setEmailSent] = useState(false);
  const isAdmin = household?.members.find((m) => m.userId === user.id)?.role === 'owner';
  const ready = word.trim().toUpperCase() === WORD && password.length > 0;

  const close = () => {
    setStep(0);
    setPassword('');
    setWord('');
    setError(null);
  };

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/account', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password, confirm: WORD }),
      });
      const body = (await res.json().catch(() => ({}))) as { result?: 'deleted' | 'email'; error?: string };
      if (!res.ok) throw new Error(body.error ?? `Erro ${res.status}`);
      if (body.result === 'email') {
        setEmailSent(true);
        return;
      }
      clearCaches(user.id);
      await authClient.signOut().catch(() => undefined);
      window.location.replace('/login?conta=eliminada');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel danger-zone">
      <h2>Eliminar conta</h2>
      <p className="muted small">Apaga a tua conta e todos os teus dados pessoais. Não dá para desfazer.</p>
      <button className="danger" onClick={() => setStep(1)}>
        Eliminar a minha conta
      </button>

      {step > 0 && (
        <div className="sheet-backdrop" onMouseDown={(e) => e.target === e.currentTarget && !busy && close()}>
          <div className="sheet qa delete-dialog" role="alertdialog" aria-modal="true" aria-labelledby="del-title">
            {emailSent ? (
              <>
                <h2 id="del-title">Confirma no teu email</h2>
                <p>Enviámos um email para {user.email}. Abre o link para terminar a eliminação da conta.</p>
                <button className="primary qa-save" onClick={close}>
                  Fechar
                </button>
              </>
            ) : step === 1 ? (
              <>
                <div className="delete-icon" aria-hidden>
                  !
                </div>
                <h2 id="del-title">Tens a certeza que queres eliminar a conta?</h2>
                <ul className="delete-list">
                  <li>A tua conta ({user.email}) deixa de existir e não consegues voltar a entrar.</li>
                  <li>Apagamos os teus dados pessoais: movimentos, despesas, cartões, metas, investimentos e avisos.</li>
                  {household &&
                    (household.members.length === 1 ? (
                      <li>O espaço partilhado «{household.name}» é apagado (és o único membro).</li>
                    ) : (
                      <li>
                        Sais do espaço partilhado «{household.name}»; os dados partilhados ficam para os outros membros
                        {isAdmin ? ' e o membro mais antigo passa a ser o administrador' : ''}.
                      </li>
                    ))}
                </ul>
                <p className="muted small">Se quiseres guardar alguma coisa, exporta primeiro para Excel ou JSON (mais acima nesta página).</p>
                <div className="onboard-actions">
                  <span />
                  <div>
                    <button className="ghost" onClick={close}>
                      Cancelar
                    </button>
                    <button className="danger" onClick={() => setStep(2)}>
                      Continuar
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <>
                <h2 id="del-title">Confirmação final</h2>
                <label className="qa-block">
                  <span className="qa-label">A tua palavra-passe</span>
                  <input type="password" autoComplete="current-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
                </label>
                <label className="qa-block">
                  <span className="qa-label">
                    Escreve <strong>{WORD}</strong> para confirmar
                  </span>
                  <input value={word} autoCapitalize="characters" onChange={(e) => setWord(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && ready && void confirm()} />
                </label>
                {error && (
                  <p className="form-msg bad" role="alert">
                    {error}
                  </p>
                )}
                <div className="onboard-actions">
                  <button className="link" onClick={() => setStep(1)} disabled={busy}>
                    ← Voltar
                  </button>
                  <div>
                    <button className="ghost" onClick={close} disabled={busy}>
                      Cancelar
                    </button>
                    <button className="danger solid" disabled={!ready || busy} onClick={() => void confirm()}>
                      {busy ? 'A eliminar…' : 'Eliminar conta para sempre'}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
