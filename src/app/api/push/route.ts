import { NextResponse } from 'next/server';
import { sessionUser } from '@/lib/server/userData';
import { deleteSubscription, isSubscription, pushConfigured, saveSubscription } from '@/lib/server/push';

const NO_STORE = { 'Cache-Control': 'no-store' };

/** The public key the browser needs to subscribe, or null when push is not configured on the server. */
export async function GET() {
  return NextResponse.json({ publicKey: pushConfigured() ? process.env.VAPID_PUBLIC_KEY : null }, { headers: NO_STORE });
}

/** Saves this device's push subscription for the signed-in user. */
export async function POST(req: Request) {
  const user = await sessionUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!pushConfigured()) return NextResponse.json({ error: 'not_configured' }, { status: 503 });
  const body: unknown = await req.json().catch(() => null);
  if (!isSubscription(body)) return NextResponse.json({ error: 'invalid subscription' }, { status: 400 });
  await saveSubscription(user.id, body);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const user = await sessionUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { endpoint?: unknown } | null;
  if (typeof body?.endpoint === 'string') await deleteSubscription(user.id, body.endpoint);
  return NextResponse.json({ ok: true });
}
