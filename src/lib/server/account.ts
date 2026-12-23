import { pool } from './db';
import { getAuth } from './auth';
import { leaveHousehold } from './household';
import type { SessionUser } from './userData';

export class AccountError extends Error {
  constructor(
    message: string,
    public readonly status = 400,
  ) {
    super(message);
  }
}

/** Removes everything the app stores for the user: personal data, push devices, household membership. */
async function deleteAppData(user: SessionUser) {
  await leaveHousehold(user); // hands the shared account to another member, or deletes it if they were the last
  await pool.query('delete from user_data where user_id = $1', [user.id]);
  await pool.query('delete from push_subscriptions where user_id = $1', [user.id]);
  await pool.query('delete from push_sent where user_id = $1', [user.id]);
}

async function authUserTableExists(): Promise<boolean> {
  const { rows } = await pool.query<{ t: string | null }>(`select to_regclass('neon_auth."user"')::text as t`);
  return Boolean(rows[0]?.t);
}

async function authUserExists(id: string): Promise<boolean | null> {
  if (!(await authUserTableExists())) return null;
  const { rows } = await pool.query('select 1 from neon_auth."user" where id = $1', [id]);
  return rows.length > 0;
}

/**
 * Deletes the signed-in user's account. The password is checked by Neon Auth; if account deletion is
 * turned off there, the user row is removed directly from the neon_auth schema (sessions and logins cascade).
 * Returns 'email' when Neon Auth sends a confirmation e-mail instead of deleting at once.
 */
export async function deleteAccount(user: SessionUser, password: string): Promise<'deleted' | 'email'> {
  const auth = getAuth();
  if (!auth) throw new AccountError('A autenticação não está configurada.', 500);

  type DeleteUser = { deleteUser(body: { password: string }): Promise<{ data: { message?: string } | null; error: { status?: number; code?: string; message?: string } | null }> };
  const { data, error } = await (auth as unknown as DeleteUser).deleteUser({ password });

  if (error) {
    if (error.code === 'INVALID_PASSWORD' || /password/i.test(error.message ?? '')) throw new AccountError('A palavra-passe não está certa.', 400);
    if (error.status !== 404) throw new AccountError('Não foi possível eliminar a conta. Tenta outra vez.', 502);
    // Deletion is disabled in Neon Auth: remove the user ourselves.
    if (!(await authUserTableExists())) throw new AccountError('Não foi possível eliminar a conta neste servidor.', 500);
    await deleteAppData(user);
    await pool.query('delete from neon_auth."user" where id = $1', [user.id]);
    return 'deleted';
  }

  if (data?.message === 'Verification email sent') return 'email';
  // Make sure the login is really gone before deleting the data.
  if ((await authUserExists(user.id)) === true) return 'email';
  await deleteAppData(user);
  return 'deleted';
}
