import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { sendNewMonthEmail } from '@/lib/email';
import fs from 'fs';
import path from 'path';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const DATA_DIR = path.join(process.cwd(), '.data');
const LOGS_FILE = path.join(DATA_DIR, 'new_month_dispatch_logs.json');

interface DispatchLog {
  month: string; // YYYY-MM
  date: string; // YYYY-MM-DD
  nms_number: string;
  email: string;
  full_name: string;
  sent_at: string;
  status: 'sent' | 'failed';
  error?: string;
}

function getLocalLogs(): DispatchLog[] {
  try {
    if (!fs.existsSync(LOGS_FILE)) return [];
    return JSON.parse(fs.readFileSync(LOGS_FILE, 'utf8'));
  } catch {
    return [];
  }
}

function saveLocalLogs(logs: DispatchLog[]) {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(LOGS_FILE, JSON.stringify(logs, null, 2), 'utf8');
  } catch {
    // best-effort — do not crash the route
  }
}

async function handleNewMonthDispatch(req: Request) {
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

    const { data: members, error: membersError } = await supabase
      .from('member_profiles')
      .select('id, nms_number, full_name, email');

    if (membersError || !members) {
      return NextResponse.json(
        { ok: false, message: membersError?.message || 'DB error' },
        { status: 500 }
      );
    }

    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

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
      reason?: string;
      error?: string;
    }> = [];

    for (const member of registered) {
      const email = String(member.email).trim();
      const nmsKey = String(member.nms_number || '').trim().toUpperCase();

      const alreadySent = logs.some(
        (l) =>
          l.date === todayStr &&
          ((nmsKey && String(l.nms_number || '').trim().toUpperCase() === nmsKey) ||
            l.email === email) &&
          l.status === 'sent'
      );

      if (alreadySent) {
        results.push({
          member: member.full_name || '',
          email,
          status: 'skipped',
          reason: 'Already sent today',
        });
        continue;
      }

      if (isDryRun) {
        results.push({
          member: member.full_name || '',
          email,
          status: 'dry-run',
        });
        continue;
      }

      const emailRes = await sendNewMonthEmail({
        to: email,
        fullName: member.full_name || 'Brother',
        nmsNumber: member.nms_number || undefined,
      });

      logs.push({
        month: monthKey,
        date: todayStr,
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
        error: emailRes.error,
      });
    }

    if (!isDryRun) saveLocalLogs(logs);

    return NextResponse.json({
      ok: true,
      date: todayStr,
      registeredCount: registered.length,
      dispatchedCount: results.filter((r) => r.status === 'sent').length,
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
  return handleNewMonthDispatch(req);
}

export async function POST(req: Request) {
  return handleNewMonthDispatch(req);
}
