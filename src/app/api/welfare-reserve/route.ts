import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';
import { requireAdmin } from '@/lib/server-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_CACHE = { 'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0' };
const STORAGE_KEY = 'welfare_reserve';
const DATA_DIR = path.join(process.cwd(), '.data');
const LOCAL_FILE = path.join(DATA_DIR, 'welfare_reserve.json');

function readLocalReserve(): number {
  try {
    if (!fs.existsSync(LOCAL_FILE)) return 0;
    const parsed = JSON.parse(fs.readFileSync(LOCAL_FILE, 'utf8'));
    return Number(parsed?.amount) || 0;
  } catch {
    return 0;
  }
}

function writeLocalReserve(amount: number) {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(LOCAL_FILE, JSON.stringify({ amount, updatedAt: new Date().toISOString() }, null, 2), 'utf8');
}

function getSupabase() {
  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) return null;
  return createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
}

/**
 * GET /api/welfare-reserve
 * Returns the live Welfare Reserve figure set by an Exco (defaults to 0).
 */
export async function GET() {
  const supabase = getSupabase();
  if (!supabase) {
    return NextResponse.json({ ok: true, amount: readLocalReserve() }, { headers: NO_CACHE });
  }

  try {
    const { data, error } = await supabase
      .from('wedding_contributions')
      .select('amount_ngn')
      .eq('company', STORAGE_KEY)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ ok: true, amount: readLocalReserve() }, { headers: NO_CACHE });
    }

    const amount = data ? Math.max(0, Number(data.amount_ngn) || 0) : 0;
    return NextResponse.json({ ok: true, amount }, { headers: NO_CACHE });
  } catch {
    return NextResponse.json({ ok: true, amount: readLocalReserve() }, { headers: NO_CACHE });
  }
}

/**
 * POST /api/welfare-reserve
 * Body: { amount: number, mode?: 'set' | 'add' | 'reduce' }
 * Updates the Welfare Reserve figure shown on the Home page hero section.
 */
export async function POST(request: Request) {
  if (!requireAdmin(request)) {
    return NextResponse.json({ ok: false, message: 'Administrator authentication required.' }, { status: 401 });
  }

  let body: any = null;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, message: 'Invalid request body.' }, { status: 400 });
  }

  const mode: 'set' | 'add' | 'reduce' =
    body?.mode === 'add' ? 'add' : body?.mode === 'reduce' ? 'reduce' : 'set';
  const amount = Number(body?.amount);

  if (!Number.isFinite(amount) || (mode === 'set' ? amount < 0 : amount <= 0)) {
    return NextResponse.json({ ok: false, message: 'Enter a valid amount.' }, { status: 400 });
  }

  const supabase = getSupabase();
  if (!supabase) {
    const current = readLocalReserve();
    const next =
      mode === 'add'
        ? current + amount
        : mode === 'reduce'
          ? Math.max(0, current - amount)
          : amount;
    writeLocalReserve(next);
    return NextResponse.json({ ok: true, amount: next, mode });
  }

  try {
    const { data: existing, error: readError } = await supabase
      .from('wedding_contributions')
      .select('amount_ngn')
      .eq('company', STORAGE_KEY)
      .maybeSingle();

    if (readError) {
      return NextResponse.json({ ok: false, message: 'Could not read current Welfare Reserve.' }, { status: 500 });
    }

    const current = existing ? Math.max(0, Number(existing.amount_ngn) || 0) : 0;
    const next =
      mode === 'add'
        ? current + amount
        : mode === 'reduce'
          ? Math.max(0, current - amount)
          : amount;

    const { error: writeError } = await supabase
      .from('wedding_contributions')
      .upsert(
        { company: STORAGE_KEY, amount_ngn: next, updated_at: new Date().toISOString() },
        { onConflict: 'company' }
      );

    if (writeError) {
      return NextResponse.json({ ok: false, message: 'Could not save Welfare Reserve.' }, { status: 500 });
    }

    return NextResponse.json({ ok: true, amount: next, mode });
  } catch {
    return NextResponse.json({ ok: false, message: 'Could not save Welfare Reserve.' }, { status: 500 });
  }
}
