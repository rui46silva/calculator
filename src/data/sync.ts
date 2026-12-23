import type { AppData } from './types';

export class ConflictError extends Error {
  constructor(public readonly server: AppData | null) {
    super('server has newer data');
  }
}

/** The account's data now lives in another document (joined or left a shared household). */
export class ScopeChangedError extends Error {
  constructor(public readonly scope: string) {
    super('data scope changed');
  }
}

/** Asked for the shared space but the user is not in a shared account (any more). */
export class NoHouseholdError extends Error {
  constructor() {
    super('no shared account');
  }
}

export type Space = 'personal' | 'shared';
const url = (space: Space) => (space === 'shared' ? '/api/data?space=shared' : '/api/data');

export interface Remote {
  data: AppData | null;
  /** Which document the server is serving (personal or shared household). */
  scope: string;
}

export async function fetchRemote(space: Space = 'personal'): Promise<Remote> {
  const res = await fetch(url(space), { cache: 'no-store' });
  if (res.status === 404 && space === 'shared') throw new NoHouseholdError();
  if (!res.ok) throw new Error(`GET /api/data ${res.status}`);
  const body = (await res.json()) as { data: AppData | null; scope?: string };
  return { data: body.data, scope: body.scope ?? '' };
}

/** Saves `data` if the server still holds version `baseVersion`; otherwise throws ConflictError with the server's copy. */
export async function pushRemote(data: AppData, scope: string | null, baseVersion: number, space: Space = 'personal'): Promise<void> {
  const res = await fetch(url(space), {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'X-Base-Version': String(baseVersion),
      ...(scope ? { 'X-Data-Scope': scope } : {}),
    },
    body: JSON.stringify(data),
  });
  if (res.status === 409) {
    const body = (await res.json()) as { data?: AppData | null; error?: string; scope?: string };
    if (body.error === 'scope_changed') throw new ScopeChangedError(body.scope ?? '');
    throw new ConflictError(body.data ?? null);
  }
  if (res.status === 404 && space === 'shared') throw new NoHouseholdError();
  if (!res.ok) throw new Error(`PUT /api/data ${res.status}`);
}
