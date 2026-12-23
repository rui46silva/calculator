import { NextResponse } from 'next/server';
import { pushConfigured, sendDueReminders } from '@/lib/server/push';

export const maxDuration = 60;

/** Called once a day by Vercel Cron (vercel.json). Vercel sends "Authorization: Bearer $CRON_SECRET". */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  if (!pushConfigured()) return NextResponse.json({ skipped: 'VAPID keys not set' });
  return NextResponse.json(await sendDueReminders());
}
