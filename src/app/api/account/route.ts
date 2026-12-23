import { NextResponse } from 'next/server';
import { AccountError, deleteAccount } from '@/lib/server/account';
import { sessionUser } from '@/lib/server/userData';

const CONFIRM_WORD = 'ELIMINAR';

/** Deletes the signed-in user's account and data. Needs the password and the typed confirmation word. */
export async function DELETE(req: Request) {
  const user = await sessionUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { password?: unknown; confirm?: unknown };
  if (body.confirm !== CONFIRM_WORD) return NextResponse.json({ error: `Escreve ${CONFIRM_WORD} para confirmar.` }, { status: 400 });
  if (typeof body.password !== 'string' || !body.password) return NextResponse.json({ error: 'Escreve a tua palavra-passe.' }, { status: 400 });
  try {
    const result = await deleteAccount(user, body.password);
    return NextResponse.json({ result });
  } catch (err) {
    const status = err instanceof AccountError ? err.status : 500;
    return NextResponse.json({ error: err instanceof AccountError ? err.message : 'Erro ao eliminar a conta.' }, { status });
  }
}
