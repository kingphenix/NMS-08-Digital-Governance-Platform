import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import {
  getPaystackSecretKey,
  getServiceSupabase,
  isTestKeyBlocked,
  recordPaystackTransaction,
} from '@/lib/paystack-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/payments/webhook
 * Paystack webhook receiver. Configure this URL in the Paystack Dashboard:
 *   https://<your-domain>/api/payments/webhook
 * Listens for `charge.success` events signed with `x-paystack-signature`
 * so payments are recorded even if the member closes their browser early.
 */
export async function POST(request: Request) {
  const secretKey = getPaystackSecretKey();
  if (!secretKey || secretKey.includes('replace_with')) {
    return NextResponse.json({ ok: false, message: 'Paystack not configured' }, { status: 503 });
  }

  const rawBody = await request.text();
  const signature = request.headers.get('x-paystack-signature') || '';

  const expectedSignature = crypto
    .createHmac('sha512', secretKey)
    .update(rawBody)
    .digest('hex');

  if (!signature || signature !== expectedSignature) {
    return NextResponse.json({ ok: false, message: 'Invalid signature' }, { status: 401 });
  }

  if (isTestKeyBlocked(secretKey)) {
    return NextResponse.json({ ok: true, ignored: 'test_mode' });
  }

  let event: any = null;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ ok: false, message: 'Invalid JSON' }, { status: 400 });
  }

  if (event?.event !== 'charge.success') {
    return NextResponse.json({ ok: true, ignored: event?.event || 'non_charge_success' });
  }

  const supabase = getServiceSupabase();
  if (!supabase) {
    return NextResponse.json({ ok: false, message: 'Database not configured' }, { status: 500 });
  }

  const result = await recordPaystackTransaction(supabase, event.data);
  if (!result.ok && !result.unmatched) {
    return NextResponse.json({ ok: false, message: result.message }, { status: 500 });
  }

  return NextResponse.json({ ...result, ok: true });
}
