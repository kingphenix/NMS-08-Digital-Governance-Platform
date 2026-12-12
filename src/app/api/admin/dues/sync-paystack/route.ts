import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/server-auth';
import {
  getPaystackSecretKey,
  getServiceSupabase,
  isTestKeyBlocked,
  recordPaystackTransaction,
} from '@/lib/paystack-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/admin/dues/sync-paystack
 * Body: { reference?: string, nms_number?: string }
 * - If `reference` is provided: verifies that exact Paystack transaction and records it.
 * - If `reference` is omitted: fetches the latest 50 successful Paystack transactions
 *   and imports any that are missing from `dues_payments`.
 */
export async function POST(request: Request) {
  if (!requireAdmin(request)) {
    return NextResponse.json({ ok: false, message: 'Administrator authentication required.' }, { status: 401 });
  }

  const secretKey = getPaystackSecretKey();
  if (!secretKey || secretKey.includes('replace_with')) {
    return NextResponse.json(
      { ok: false, message: 'Paystack secret key is not configured in environment variables.' },
      { status: 503 }
    );
  }

  if (isTestKeyBlocked(secretKey)) {
    return NextResponse.json(
      { ok: false, message: 'Paystack is running in test mode (sk_test_). Live keys are required to sync real payments.' },
      { status: 503 }
    );
  }

  const supabase = getServiceSupabase();
  if (!supabase) {
    return NextResponse.json({ ok: false, message: 'Server configuration error.' }, { status: 500 });
  }

  let body: any = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const reference = String(body?.reference || '').trim();
  const nmsNumber = String(body?.nms_number || '').trim();

  // Single-reference verification
  if (reference) {
    try {
      const res = await fetch(
        `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
        {
          headers: { Authorization: `Bearer ${secretKey}`, 'Content-Type': 'application/json' },
          cache: 'no-store',
        }
      );
      const verification = await res.json();
      if (!res.ok || !verification?.status) {
        return NextResponse.json(
          { ok: false, message: verification?.message || 'Paystack could not verify that reference.' },
          { status: 400 }
        );
      }

      const recorded = await recordPaystackTransaction(supabase, verification.data, {
        nmsNumber: nmsNumber || undefined,
      });

      if (!recorded.ok) {
        return NextResponse.json({ ok: false, message: recorded.message }, { status: 400 });
      }

      return NextResponse.json({
        ok: true,
        importedCount: recorded.duplicate ? 0 : 1,
        alreadyRecordedCount: recorded.duplicate ? 1 : 0,
        unmatchedCount: 0,
        result: recorded,
      });
    } catch (err: any) {
      return NextResponse.json(
        { ok: false, message: err?.message || 'Could not reach Paystack.' },
        { status: 502 }
      );
    }
  }

  // Bulk sync of recent successful Paystack transactions
  try {
    const res = await fetch(
      'https://api.paystack.co/transaction?status=success&perPage=50',
      {
        headers: { Authorization: `Bearer ${secretKey}`, 'Content-Type': 'application/json' },
        cache: 'no-store',
      }
    );
    const listData = await res.json();
    if (!res.ok || !listData?.status || !Array.isArray(listData?.data)) {
      return NextResponse.json(
        { ok: false, message: listData?.message || 'Could not fetch transactions from Paystack.' },
        { status: 502 }
      );
    }

    let importedCount = 0;
    let alreadyRecordedCount = 0;
    let unmatchedCount = 0;
    const imported: Array<{ reference: string; nms_number?: string; full_name?: string | null; amount_ngn?: number }> = [];
    const unmatched: Array<{ reference: string; email?: string; amount_ngn?: number }> = [];

    for (const txn of listData.data) {
      const result = await recordPaystackTransaction(supabase, txn);
      if (result.ok) {
        if (result.duplicate) {
          alreadyRecordedCount += 1;
        } else {
          importedCount += 1;
          imported.push({
            reference: result.reference || '',
            nms_number: result.nms_number,
            full_name: result.full_name,
            amount_ngn: result.amount_ngn,
          });
        }
      } else if (result.unmatched) {
        unmatchedCount += 1;
        unmatched.push({
          reference: result.reference || '',
          email: txn?.customer?.email || '',
          amount_ngn: result.amount_ngn,
        });
      }
    }

    return NextResponse.json({
      ok: true,
      importedCount,
      alreadyRecordedCount,
      unmatchedCount,
      imported,
      unmatched,
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, message: err?.message || 'Could not reach Paystack.' },
      { status: 502 }
    );
  }
}
