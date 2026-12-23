import webpush from 'web-push';
import { pool } from './db';
import { dataKeyFor, loadData } from './userData';
import { remindersFor } from '@/lib/reminders';
import { emptyData } from '@/data/types';

/** Push works only when the VAPID keys are configured (see README → Notificações). */
export function pushConfigured(): boolean {
  return Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}

let ready = false;
function setup() {
  if (ready) return;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:financas@example.com', process.env.VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!);
  ready = true;
}

export interface PushSubscriptionJSON {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

export function isSubscription(x: unknown): x is PushSubscriptionJSON {
  const s = x as PushSubscriptionJSON;
  return Boolean(s && typeof s.endpoint === 'string' && /^https:\/\//.test(s.endpoint) && s.keys && typeof s.keys.p256dh === 'string' && typeof s.keys.auth === 'string');
}

export async function saveSubscription(userId: string, sub: PushSubscriptionJSON) {
  await pool.query(
    `insert into push_subscriptions (endpoint, user_id, keys) values ($1, $2, $3)
     on conflict (endpoint) do update set user_id = excluded.user_id, keys = excluded.keys`,
    [sub.endpoint, userId, sub.keys],
  );
}

export async function deleteSubscription(userId: string, endpoint: string) {
  await pool.query('delete from push_subscriptions where endpoint = $1 and user_id = $2', [endpoint, userId]);
}

/** Today's date in Portugal, as a local Date at 09:00 (the server runs in UTC). */
export function lisbonToday(now = new Date()): Date {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  const [y, m, d] = parts.split('-').map(Number);
  return new Date(y, m - 1, d, 9);
}

/** Sends every user their due reminders that were not pushed yet. Returns how many notifications went out. */
export async function sendDueReminders(now = new Date()): Promise<{ users: number; sent: number; removed: number }> {
  setup();
  const today = lisbonToday(now);
  const { rows: subs } = await pool.query<{ endpoint: string; user_id: string; keys: PushSubscriptionJSON['keys'] }>(
    'select endpoint, user_id, keys from push_subscriptions',
  );
  const byUser = new Map<string, typeof subs>();
  for (const s of subs) byUser.set(s.user_id, [...(byUser.get(s.user_id) ?? []), s]);

  let sent = 0;
  let removed = 0;
  for (const [userId, devices] of byUser) {
    // Personal reminders plus the shared account's, if the user is in one.
    const reminders = [];
    const personal = await loadData(userId);
    if (personal) reminders.push(...remindersFor({ ...emptyData(), ...personal }, today));
    const sharedKey = await dataKeyFor(userId, 'shared');
    const shared = sharedKey ? await loadData(sharedKey) : null;
    if (shared)
      reminders.push(
        ...remindersFor({ ...emptyData(), ...shared }, today).map((r) => ({ ...r, key: `shared:${r.key}`, title: `Partilhado · ${r.title}`, url: `/partilhado${r.url === '/' ? '' : r.url}` })),
      );
    if (!reminders.length) continue;
    const { rows: done } = await pool.query<{ key: string }>('select key from push_sent where user_id = $1 and key = any($2)', [userId, reminders.map((r) => r.key)]);
    const already = new Set(done.map((r) => r.key));
    for (const r of reminders.filter((x) => !already.has(x.key))) {
      const payload = JSON.stringify({ title: r.title, body: r.body, url: r.url, tag: r.key });
      for (const d of devices) {
        try {
          await webpush.sendNotification({ endpoint: d.endpoint, keys: d.keys }, payload, { TTL: 60 * 60 * 12 });
          sent++;
        } catch (e) {
          const status = (e as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410) {
            await pool.query('delete from push_subscriptions where endpoint = $1', [d.endpoint]);
            removed++;
          }
        }
      }
      await pool.query('insert into push_sent (user_id, key) values ($1, $2) on conflict do nothing', [userId, r.key]);
    }
  }
  await pool.query("delete from push_sent where sent_at < now() - interval '60 days'");
  return { users: byUser.size, sent, removed };
}
