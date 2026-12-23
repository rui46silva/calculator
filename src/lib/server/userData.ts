import { pool } from './db';
import { getAuth } from './auth';
import type { AppData } from '@/data/types';
import { householdIdOf, householdKey } from './household';

export interface SessionUser {
  id: string;
  email: string;
  name: string;
}

export async function sessionUser(): Promise<SessionUser | null> {
  const auth = getAuth();
  if (!auth) return null;
  const { data } = await auth.getSession();
  const u = data?.user;
  return u ? { id: u.id, email: u.email, name: u.name } : null;
}

export type Space = 'personal' | 'shared';

/**
 * Key of the data document for a space: the user's own (always), or their shared household's.
 * Null for 'shared' when the user is not in a household.
 */
export async function dataKeyFor(userId: string, space: Space = 'personal'): Promise<string | null> {
  if (space === 'personal') return userId;
  const household = await householdIdOf(userId);
  return household ? householdKey(household) : null;
}

export async function loadData(key: string): Promise<AppData | null> {
  const { rows } = await pool.query<{ data: AppData }>('select data from user_data where user_id = $1', [key]);
  return rows[0]?.data ?? null;
}
