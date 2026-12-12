import { NextResponse } from 'next/server';
import { getSession } from '@/lib/server-auth';
import {
  ANNUAL_ARREARS_CAP_NGN,
  ANNUAL_DISCOUNT_NGN,
  MONTHLY_DUES_NGN,
  accruedArrearsNgn,
  isDuesSettled,
  monthsElapsedInCycle,
} from '@/lib/dues-utils';
import type { DuesScope } from '@/lib/dues-utils';
import {
  getPaystackSecretKey,
  getServiceSupabase,
  isTestKeyBlocked,
  recordPaystackTransaction,
} from '@/lib/paystack-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function normalizeNms(input: string): string | null {
  const trimmed = input.trim();
  const matchFull = trimmed.match(/^NMS[\s\/\-_.]*(\d{2})[\s\/\-_.]*(\d{1,6})$/i);
  if (matchFull) return `NMS/${matchFull[1]}/${matchFull[2]}`;
  const matchYear = trimmed.match(/^(\d{2})[\s\/\-_.]+(\d{1,6})$/);
  if (matchYear) return `NMS/${matchYear[1]}/${matchYear[2]}`;
  const matchNmsOnly = trimmed.match(/^NMS[\s\/\-_.]*(\d{1,6})$/i);
  if (matchNmsOnly) return `NMS/08/${matchNmsOnly[1]}`;
  const matchDigits = trimmed.match(/^(\d{1,6})$/);
  if (matchDigits) return `NMS/08/${matchDigits[1]}`;
  return null;
}

/**
 * GET /api/payments?nms=NMS/08/123
 * Returns the member's live dues / goodwill payment status recorded in Supabase.
 */
export async function GET(request: Request) {
  const session = getSession(request);
  const { searchParams } = new URL(request.url);
  const requested = (searchParams.get('nms') || '').trim();
  const nms = session
    ? (session.role === 'admin' ? (requested || session.sub) : (session.sub || requested))
    : requested;

  if (!nms) {
    return NextResponse.json({ ok: false, message: 'NMS number is required' }, { status: 400 });
  }

  const supabase = getServiceSupabase();
  if (!supabase) {
    return NextResponse.json({ ok: false, message: 'Server configuration error' }, { status: 500 });
  }

  const canonical = normalizeNms(nms) || nms.trim().toUpperCase();

  let { data, error } = await supabase
    .from('dues_payments')
    .select('amount_ngn, notes, reference, paid_at, payment_method, payment_year')
    .ilike('nms_number', canonical);

  if ((!data || data.length === 0) && canonical.toLowerCase() !== nms.toLowerCase()) {
    const fallback = await supabase
      .from('dues_payments')
      .select('amount_ngn, notes, reference, paid_at, payment_method, payment_year')
      .ilike('nms_number', nms);
    if (!fallback.error && fallback.data && fallback.data.length > 0) {
      data = fallback.data;
      error = null;
    }
  }

  if (error) {
    console.warn('Payment status query warning:', error.message);
    return NextResponse.json({ ok: true, duesPaid: false, duesPaidAmount: 0, duesAmount: 0, goodwillTotal: 0, payments: [] });
  }

  const rows = (data || []) as Array<{
    amount_ngn: number | string;
    notes: string | null;
  }>;
  const isDues = (notes?: string | null) => {
    if (!notes) return true; // Any row in dues_payments without a non-dues tag counts as dues
    const normalised = notes.trim().toLowerCase();
    if (
      normalised.includes('goodwill') ||
      normalised.includes('donation') ||
      normalised.includes('gift') ||
      normalised.includes('wedding')
    ) {
      return false;
    }
    return true;
  };

  let duesPaidAmount = 0;
  let goodwillTotal = 0;
  for (const row of rows) {
    const amount = Number(row.amount_ngn) || 0;
    if (isDues(row.notes)) duesPaidAmount += amount;
    else goodwillTotal += amount;
  }

  // The cycle opens in November 2026, so nothing is owed for Jan–Oct 2026.
  const monthsElapsed = monthsElapsedInCycle();
  const arrearsDue = accruedArrearsNgn();
  const duesPaid = isDuesSettled(duesPaidAmount, arrearsDue);

  return NextResponse.json({
    ok: true,
    duesPaid,
    duesPaidAmount,
    monthlyDues: MONTHLY_DUES_NGN,
    annualDues: ANNUAL_ARREARS_CAP_NGN,
    annualDiscount: ANNUAL_DISCOUNT_NGN,
    arrearsDue,
    monthsElapsed,
    duesOutstanding: duesPaid ? 0 : Math.max(0, arrearsDue - duesPaidAmount),
    goodwillTotal,
    payments: rows,
  });
}

/**
 * POST /api/payments
 * Verifies a Paystack transaction server-side, then records it in dues_payments.
 * Body: { reference, nms_number?, full_name?, company?, purpose: 'dues' | 'goodwill', scope? }
 */
export async function POST(request: Request) {
  const session = getSession(request);

  let body: any = null;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, message: 'Invalid request body' }, { status: 400 });
  }

  const reference = (body?.reference || '').toString().trim();
  const bodyNms = (body?.nms_number || body?.nms || '').toString().trim();
  // Bind to session.sub for non-admin sessions; if session cookie expired during checkout,
  // recordPaystackTransaction still verifies directly with Paystack and resolves from metadata/email.
  const nms = session
    ? (session.role === 'admin' ? (bodyNms || session.sub) : session.sub)
    : bodyNms;
  const fullName = (body?.full_name || body?.name || '').toString().trim();
  const company = (body?.company || '').toString().trim();
  const purpose: 'dues' | 'goodwill' = body?.purpose === 'goodwill' ? 'goodwill' : 'dues';
  const scope: DuesScope = body?.scope === 'annual' ? 'annual' : 'monthly';

  if (!reference) {
    return NextResponse.json({ ok: false, message: 'Payment reference is required' }, { status: 400 });
  }

  const secretKey = getPaystackSecretKey();
  if (!secretKey || secretKey.includes('replace_with')) {
    return NextResponse.json(
      {
        ok: false,
        code: 'NOT_CONFIGURED',
        message:
          'Payment gateway is not configured yet. Please add your Paystack keys to the environment and restart the server.',
      },
      { status: 503 }
    );
  }

  if (isTestKeyBlocked(secretKey)) {
    return NextResponse.json(
      {
        ok: false,
        code: 'TEST_MODE',
        message:
          'The payment gateway is running with a Paystack test key, so this payment was not recorded. Use live keys to accept real dues.',
      },
      { status: 503 }
    );
  }

  // 1) Verify the transaction directly with Paystack.
  let verification: any = null;
  try {
    const res = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      {
        headers: { Authorization: `Bearer ${secretKey}`, 'Content-Type': 'application/json' },
        cache: 'no-store',
      }
    );
    verification = await res.json();
    if (!res.ok || !verification?.status) {
      return NextResponse.json(
        { ok: false, message: verification?.message || 'Unable to verify payment with Paystack.' },
        { status: 502 }
      );
    }
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, message: err?.message || 'Could not reach Paystack to verify the payment.' },
      { status: 502 }
    );
  }

  const supabase = getServiceSupabase();
  if (!supabase) {
    return NextResponse.json({ ok: false, message: 'Server configuration error' }, { status: 500 });
  }

  const recorded = await recordPaystackTransaction(supabase, verification?.data, {
    nmsNumber: nms || undefined,
    fullName: fullName || undefined,
    company: company || undefined,
    purpose,
    scope,
  });

  if (!recorded.ok) {
    return NextResponse.json(
      { ok: false, message: recorded.message || 'Could not record payment.' },
      { status: recorded.unmatched ? 400 : 500 }
    );
  }

  return NextResponse.json(recorded);
}
