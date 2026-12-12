import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ANNUAL_DISCOUNT_NGN, type DuesScope } from '@/lib/dues-utils';

const MONTH_LABELS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export function getPaystackSecretKey(): string {
  return (process.env.PAYSTACK_SECRET_KEY || '').trim();
}

export function isTestKeyBlocked(secretKey: string): boolean {
  return secretKey.startsWith('sk_test_') && process.env.ALLOW_TEST_PAYMENTS !== 'true';
}

export function getServiceSupabase(): SupabaseClient | null {
  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) return null;
  return createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
}

function getCustomField(txn: any, variableName: string): string {
  const fields = txn?.metadata?.custom_fields;
  if (!Array.isArray(fields)) return '';
  const match = fields.find(
    (f: any) => String(f?.variable_name || '').toLowerCase() === variableName.toLowerCase()
  );
  return match?.value ? String(match.value).trim() : '';
}

export interface RecordPaystackOptions {
  nmsNumber?: string;
  fullName?: string;
  company?: string;
  purpose?: 'dues' | 'goodwill';
  scope?: DuesScope;
}

export interface RecordPaystackResult {
  ok: boolean;
  duplicate?: boolean;
  unmatched?: boolean;
  reference?: string;
  amount_ngn?: number;
  nms_number?: string;
  full_name?: string | null;
  purpose?: 'dues' | 'goodwill';
  scope?: DuesScope;
  notes?: string;
  message?: string;
}

/**
 * Verifies a Paystack transaction object (from `/transaction/verify/:ref`,
 * `/transaction` list, or `charge.success` webhook) and idempotently records it
 * into `dues_payments`.
 */
export async function recordPaystackTransaction(
  supabase: SupabaseClient,
  txn: any,
  overrides: RecordPaystackOptions = {}
): Promise<RecordPaystackResult> {
  if (!txn || txn.status !== 'success') {
    return {
      ok: false,
      message: `Payment was not successful (status: ${txn?.status || 'unknown'}).`,
    };
  }

  const reference = String(txn.reference || '').trim();
  if (!reference) {
    return { ok: false, message: 'Transaction reference is missing.' };
  }

  const amountNgn = Number(txn.amount || 0) / 100;

  // 1) Idempotency — never record the same reference twice.
  const { data: existing } = await supabase
    .from('dues_payments')
    .select('id, nms_number, amount_ngn, notes')
    .eq('reference', reference)
    .maybeSingle();

  if (existing?.id) {
    return {
      ok: true,
      duplicate: true,
      reference,
      amount_ngn: Number(existing.amount_ngn) || amountNgn,
      nms_number: existing.nms_number || undefined,
      notes: existing.notes || undefined,
    };
  }

  // 2) Resolve member identity (override -> Paystack metadata -> customer email).
  let nms = (overrides.nmsNumber || getCustomField(txn, 'nms_number') || '').trim();
  let fullName = (overrides.fullName || '').trim();
  let company = (overrides.company || '').trim();

  if (nms) {
    const { data: profileByNms } = await supabase
      .from('member_profiles')
      .select('nms_number, full_name, company')
      .ilike('nms_number', nms)
      .maybeSingle();
    if (profileByNms) {
      nms = profileByNms.nms_number || nms;
      if (!fullName) fullName = profileByNms.full_name || '';
      if (!company) company = profileByNms.company || '';
    }
  } else if (txn?.customer?.email) {
    const customerEmail = String(txn.customer.email).trim();
    if (customerEmail) {
      const { data: profileByEmail } = await supabase
        .from('member_profiles')
        .select('nms_number, full_name, company')
        .ilike('email', customerEmail)
        .maybeSingle();
      if (profileByEmail) {
        nms = profileByEmail.nms_number || '';
        if (!fullName) fullName = profileByEmail.full_name || '';
        if (!company) company = profileByEmail.company || '';
      }
    }
  }

  if (!nms) {
    const customerEmail = txn?.customer?.email || 'unknown email';
    return {
      ok: false,
      unmatched: true,
      reference,
      amount_ngn: amountNgn,
      message: `Could not match Paystack transaction ${reference} (${customerEmail}) to a registered Ex-Boy.`,
    };
  }

  // 3) Determine purpose, scope, and notes.
  const metaPurpose = getCustomField(txn, 'purpose').toLowerCase();
  const purpose: 'dues' | 'goodwill' =
    overrides.purpose ||
    (metaPurpose.includes('goodwill') || reference.toUpperCase().includes('-GIFT-')
      ? 'goodwill'
      : 'dues');

  const scope: DuesScope =
    overrides.scope ||
    (metaPurpose.includes('annual') || amountNgn >= ANNUAL_DISCOUNT_NGN ? 'annual' : 'monthly');

  const paidAtRaw = txn.paid_at || txn.paidAt || txn.created_at || txn.createdAt;
  const paidDate = paidAtRaw ? new Date(paidAtRaw) : new Date();
  const validDate = Number.isNaN(paidDate.getTime()) ? new Date() : paidDate;

  const notes =
    purpose === 'goodwill'
      ? 'Goodwill Donation'
      : scope === 'annual'
        ? `Annual Dues ${validDate.getFullYear()} (Discounted Yearly)`
        : `Monthly Dues ${validDate.getFullYear()} - ${MONTH_LABELS[validDate.getMonth()]}`;

  const { error: insertError } = await supabase.from('dues_payments').insert({
    nms_number: nms.toUpperCase(),
    full_name: fullName || null,
    company: company || null,
    amount_ngn: amountNgn,
    payment_year: validDate.getFullYear(),
    payment_month: validDate.getMonth() + 1,
    paid_at: validDate.toISOString(),
    payment_method: 'Paystack',
    reference,
    notes,
  });

  if (insertError) {
    console.warn('Failed to record Paystack payment:', insertError.message);
    return {
      ok: false,
      reference,
      message: `Payment verified but could not be saved (${insertError.message}). Reference: ${reference}`,
    };
  }

  return {
    ok: true,
    duplicate: false,
    reference,
    amount_ngn: amountNgn,
    nms_number: nms.toUpperCase(),
    full_name: fullName || null,
    purpose,
    scope,
    notes,
  };
}
