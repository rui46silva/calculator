'use client';

import { useState, type FormEvent } from 'react';
import { reloadFresh, useStore } from '../data/store';
import { showToast } from '../components/Toast';

async function call(body: unknown) {
  const res = await fetch('/api/household', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const json = (await res.json().catch(() => ({}))) as { error?: string; code?: string; expiresAt?: string };
  if (!res.ok) throw new Error(json.error ?? `Erro ${res.status}`);
  return json;
}

function useRunner() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
}

/** No shared account yet: create one or join with an invite code. */
export function SharedSetup() {
  const { user } = useStore();
  const [name, setName] = useState('Casa');
  const [copy, setCopy] = useState(false);
  const [code, setCode] = useState('');
  const { busy, error, run } = useRunner();

  return (
    <div className="shared-setup">
      <h1>Partilhar finanças</h1>
      <p className="muted lead">
        Cria um espaço partilhado com quem vive contigo: as despesas da casa, as contas, os cartões e as metas em comum ficam num sítio só,
        e todos podem ver e editar. As tuas finanças pessoais continuam só tuas.
      </p>
      <div className="grid-2 sharing-options">
        <form
          className="panel"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            void run(async () => {
              await call({ action: 'create', name, copyPersonal: copy });
              reloadFresh(user.id);
            });
          }}
        >
          <h2>Criar espaço partilhado</h2>
          <p className="muted small">Ficas como administrador: convidas pessoas e podes removê-las.</p>
          <label className="qa-block">
            <span className="qa-label">Nome</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="ex.: Casa, Família Silva" />
          </label>
          <label className="check">
            <input type="checkbox" checked={copy} onChange={(e) => setCopy(e.target.checked)} />
            Começar com uma cópia dos meus dados pessoais
          </label>
          <button type="submit" className="primary" disabled={busy || !name.trim()}>
            Criar
          </button>
        </form>
        <form
          className="panel"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            void run(async () => {
              await call({ action: 'join', code });
              reloadFresh(user.id);
            });
          }}
        >
          <h2>Entrar com convite</h2>
          <p className="muted small">Pede o código a quem criou o espaço partilhado.</p>
          <label className="qa-block">
            <span className="qa-label">Código de convite</span>
            <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="ex.: K7PQ2MXA" autoCapitalize="characters" required />
          </label>
          <button type="submit" className="primary" disabled={busy || code.trim().length < 6}>
            Entrar
          </button>
        </form>
      </div>
      {error && (
        <p className="form-msg bad" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** Members of the shared account. The owner (admin) invites, removes people, renames or deletes it. */
export function SharedMembers() {
  const { user, household, refreshHousehold } = useStore();
  const [invite, setInvite] = useState<{ code: string; expiresAt: string } | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [rename, setRename] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState('');
  const [confirmLeave, setConfirmLeave] = useState(false);
  const { busy, error, run } = useRunner();
  if (!household) return <p className="muted">A carregar…</p>;
  const isAdmin = household.members.find((m) => m.userId === user.id)?.role === 'owner';

  return (
    <div className="members-page">
      <h1>Membros</h1>
      <p className="muted lead">
        Todos os membros veem e editam os dados partilhados. {isAdmin ? 'Como administrador, podes convidar e remover pessoas.' : 'Só o administrador pode convidar e remover pessoas.'}
      </p>

      <section className="panel">
        <div className="members-head">
          {rename === null ? (
            <h2>{household.name}</h2>
          ) : (
            <form
              className="inline-form"
              onSubmit={(e) => {
                e.preventDefault();
                void run(async () => {
                  await call({ action: 'rename', name: rename });
                  await refreshHousehold();
                  setRename(null);
                });
              }}
            >
              <input autoFocus value={rename} maxLength={60} onChange={(e) => setRename(e.target.value)} aria-label="Nome do espaço partilhado" />
              <button className="primary" disabled={busy || !rename.trim()}>
                Guardar
              </button>
            </form>
          )}
          {isAdmin && rename === null && (
            <button className="link" onClick={() => setRename(household.name)}>
              Mudar nome
            </button>
          )}
        </div>
        <ul className="member-list">
          {household.members.map((m) => (
            <li key={m.userId}>
              <span className="avatar" aria-hidden>
                {(m.name || m.email).slice(0, 1).toUpperCase()}
              </span>
              <span className="member-who">
                <strong>
                  {m.name || m.email}
                  {m.userId === user.id && <span className="muted"> (tu)</span>}
                </strong>
                <small>{m.email}</small>
              </span>
              <span className={m.role === 'owner' ? 'role-tag admin' : 'role-tag'}>{m.role === 'owner' ? 'Administrador' : 'Membro'}</span>
              {isAdmin && m.userId !== user.id && (
                <span className="member-actions">
                  {removing === m.userId ? (
                    <>
                      <button className="ghost small-btn" onClick={() => setRemoving(null)}>
                        Cancelar
                      </button>
                      <button
                        className="danger small-btn"
                        disabled={busy}
                        onClick={() =>
                          void run(async () => {
                            await call({ action: 'remove', userId: m.userId });
                            await refreshHousehold();
                            setRemoving(null);
                            showToast(`${m.name || m.email} foi removido`);
                          })
                        }
                      >
                        Remover {m.name.split(' ')[0] || ''}
                      </button>
                    </>
                  ) : (
                    <button className="link danger-link" onClick={() => setRemoving(m.userId)}>
                      Remover
                    </button>
                  )}
                </span>
              )}
            </li>
          ))}
        </ul>

        {isAdmin && (
          <div className="invite">
            {invite ? (
              <>
                <p className="small">Envia este código a quem queres convidar. Vale até {new Date(invite.expiresAt).toLocaleDateString('pt-PT')} e só pode ser usado uma vez.</p>
                <div className="invite-code" aria-label="Código de convite">
                  {invite.code}
                </div>
                <button
                  className="ghost small-btn"
                  onClick={() => {
                    void navigator.clipboard?.writeText(invite.code);
                    showToast('Código copiado');
                  }}
                >
                  Copiar código
                </button>
              </>
            ) : (
              <button className="primary" disabled={busy} onClick={() => void run(async () => setInvite((await call({ action: 'invite' })) as { code: string; expiresAt: string }))}>
                + Convidar alguém
              </button>
            )}
          </div>
        )}
      </section>

      <section className="panel danger-zone">
        <h2>{isAdmin ? 'Sair ou apagar' : 'Sair do espaço partilhado'}</h2>
        {!confirmLeave ? (
          <button className="ghost" onClick={() => setConfirmLeave(true)}>
            Sair do espaço partilhado
          </button>
        ) : (
          <div className="confirm-box">
            <p className="small">
              Deixas de ver os dados partilhados; as tuas finanças pessoais não mudam.
              {isAdmin && household.members.length > 1 ? ' O membro mais antigo passa a ser o administrador.' : ''}
              {household.members.length === 1 ? ' És o último membro: o espaço partilhado e os seus dados são apagados.' : ''}
            </p>
            <div className="preset-row">
              <button className="ghost" onClick={() => setConfirmLeave(false)}>
                Cancelar
              </button>
              <button
                className="danger"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    await call({ action: 'leave' });
                    reloadFresh(user.id);
                  })
                }
              >
                Sim, sair
              </button>
            </div>
          </div>
        )}
        {isAdmin && (
          <div className="delete-shared">
            <p className="small">
              <strong>Apagar o espaço partilhado</strong> remove todos os membros e apaga os dados partilhados para todos. Não dá para desfazer.
            </p>
            <label className="qa-block">
              <span className="qa-label">Para confirmar, escreve o nome: {household.name}</span>
              <input value={confirmDelete} onChange={(e) => setConfirmDelete(e.target.value)} />
            </label>
            <button
              className="danger"
              disabled={busy || confirmDelete.trim() !== household.name.trim()}
              onClick={() =>
                void run(async () => {
                  await call({ action: 'delete' });
                  reloadFresh(user.id);
                })
              }
            >
              Apagar para todos
            </button>
          </div>
        )}
      </section>
      {error && (
        <p className="form-msg bad" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
