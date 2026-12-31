import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { sendDuesReminderEmail } from '@/lib/email';
import {
  ANNUAL_DISCOUNT_NGN,
  MONTHLY_DUES_NGN,
  accruedArrearsNgn,
  isDuesSettled,
} from '@/lib/dues-utils';
import fs from 'fs';
import path from 'path';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const DATA_DIR = path.join(process.cwd(), '.data');
const LOGS_FILE = path.join(DATA_DIR, 'dues_reminder_logs.json');

interface ReminderLog {
  month: string; // YYYY-MM
  date?: string; // YYYY-MM-DD of the send (12th or 25th)
  nms_number: string;
  email: string;
  full_name: string;
  sent_at: string;
  status: 'sent' | 'failed';
  error?: string;
}

function getLocalLogs(): ReminderLog[] {
  try {
    if (!fs.existsSync(LOGS_FILE)) return [];
    return JSON.parse(fs.readFileSync(LOGS_FILE, 'utf8'));
  } catch {
    return [];
  }
}

function saveLocalLogs(logs: ReminderLog[]) {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(LOGS_FILE, JSON.stringify(logs, null, 2), 'utf8');
  } catch {
    // best-effort — do not crash the route
  }
}

/** Goodwill / donation / wedding rows live in the same table but are not dues. */
function isDuesNote(notes?: string | null): boolean {
  if (!notes) return true;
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
}

function normalizeNmsKey(value?: string | null): string {
  return String(value || '').trim().toUpperCase();
}

async function handleDuesReminderDispatch(req: Request) {
  const authHeader = req.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;
  const { searchParams } = new URL(req.url);
  const secretQuery = searchParams.get('secret') || searchParams.get('key');
  const isDryRun = searchParams.get('dryRun') === 'true';

  const isAuthorized =
    !cronSecret ||
    authHeader === `Bearer ${cronSecret}` ||
    secretQuery === cronSecret;

  if (!isAuthorized) {
    return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 });
  }

  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !serviceKey) {
    return NextResponse.json({ ok: false, message: 'DB not configured' }, { status: 500 });
  }

  try {
    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false },
    });

    const [{ data: members, error: membersError }, { data: payments, error: paymentsError }] =
      await Promise.all([
        supabase.from('member_profiles').select('id, nms_number, full_name, email'),
        supabase.from('dues_payments').select('nms_number, amount_ngn, notes'),
      ]);

    if (membersError || !members) {
      return NextResponse.json(
        { ok: false, message: membersError?.message || 'DB error' },
        { status: 500 }
      );
    }

    if (paymentsError) {
      console.warn('[Dues Reminder] Could not read dues_payments:', paymentsError.message);
    }

    // Total dues paid per member (keyed by normalised NMS number).
    const paidByNms = new Map<string, number>();
    for (const row of (payments || []) as Array<{
      nms_number: string | null;
      amount_ngn: number | string | null;
      notes: string | null;
    }>) {
      if (!isDuesNote(row.notes)) continue;
      const key = normalizeNmsKey(row.nms_number);
      if (!key) continue;
      paidByNms.set(key, (paidByNms.get(key) || 0) + (Number(row.amount_ngn) || 0));
    }

    const now = new Date();
    const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const todayKey = `${monthKey}-${String(now.getDate()).padStart(2, '0')}`;
    const arrearsDue = accruedArrearsNgn(now);

    const registered = (members as Array<{
      id: string;
      nms_number: string | null;
      full_name: string | null;
      email: string | null;
    }>).filter((m) => m.email && m.email.includes('@'));

    const logs = getLocalLogs();
    const results: Array<{
      member: string;
      email: string;
      status: string;
      outstanding?: number;
      reason?: string;
      error?: string;
    }> = [];

    for (const member of registered) {
      const email = String(member.email).trim();
      const nmsKey = normalizeNmsKey(member.nms_number);
      const duesPaidAmount = paidByNms.get(nmsKey) || 0;
      const outstanding = Math.max(0, arrearsDue - duesPaidAmount);

      // Brothers who are square with the set are not reminded.
      if (isDuesSettled(duesPaidAmount, arrearsDue)) {
        results.push({
          member: member.full_name || '',
          email,
          status: 'skipped',
          reason: 'Dues settled for this cycle',
        });
        continue;
      }

      // Reminders now go out twice a month (12th and 25th), so skip only if
      // this member already got today's reminder.
      const alreadySent = logs.some(
        (l) =>
          l.date === todayKey &&
          ((nmsKey && normalizeNmsKey(l.nms_number) === nmsKey) || l.email === email) &&
          l.status === 'sent'
      );

      if (alreadySent) {
        results.push({
          member: member.full_name || '',
          email,
          status: 'skipped',
          reason: 'Already reminded today',
          outstanding,
        });
        continue;
      }

      if (isDryRun) {
        results.push({
          member: member.full_name || '',
          email,
          status: 'dry-run',
          outstanding,
        });
        continue;
      }

      const emailRes = await sendDuesReminderEmail({
        to: email,
        fullName: member.full_name || 'Brother',
        nmsNumber: member.nms_number || undefined,
        amountOutstanding: outstanding,
        monthlyDues: MONTHLY_DUES_NGN,
        annualDiscount: ANNUAL_DISCOUNT_NGN,
      });

      logs.push({
        month: monthKey,
        date: todayKey,
        nms_number: member.nms_number || '',
        email,
        full_name: member.full_name || '',
        sent_at: new Date().toISOString(),
        status: emailRes.success ? 'sent' : 'failed',
        error: emailRes.error,
      });

      results.push({
        member: member.full_name || '',
        email,
        status: emailRes.success ? 'sent' : 'failed',
        outstanding,
        error: emailRes.error,
      });
    }

    if (!isDryRun) saveLocalLogs(logs);

    return NextResponse.json({
      ok: true,
      month: monthKey,
      date: todayKey,
      registeredCount: registered.length,
      resentCount: results.filter((r) => r.status === 'sent').length,
      skippedCount: results.filter((r) => r.status === 'skipped').length,
      failedCount: results.filter((r) => r.status === 'failed').length,
      dryRun: isDryRun,
      results,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}

export async function GET(req: Request) {
  return handleDuesReminderDispatch(req);
}

export async function POST(req: Request) {
  return handleDuesReminderDispatch(req);
}
