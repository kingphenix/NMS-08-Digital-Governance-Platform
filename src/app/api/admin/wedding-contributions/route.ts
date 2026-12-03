import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';
import { requireAdmin } from '@/lib/server-auth';
import {
  isWeddingCompany,
  WEDDING_GOAL_NGN,
  WEDDING_SEED_CONTRIBUTIONS,
} from '@/lib/wedding-contributions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type WeddingActionMode =
  | 'add'
  | 'reduce'
  | 'set'
  | 'add_target'
  | 'reduce_target'
  | 'set_target';

const VALID_MODES = new Set<WeddingActionMode>([
  'add',
  'reduce',
  'set',
  'add_target',
  'reduce_target',
  'set_target',
]);

const DATA_DIR = path.join(process.cwd(), '.data');
const LOCAL_FILE = path.join(DATA_DIR, 'wedding_contributions.json');

function readLocalOverrides(): Record<string, number> {
  try {
    if (!fs.existsSync(LOCAL_FILE)) return {};
    return JSON.parse(fs.readFileSync(LOCAL_FILE, 'utf8'));
  } catch {
    return {};
  }
}

function writeLocalOverrides(data: Record<string, number>) {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(LOCAL_FILE, JSON.stringify(data, null, 2), 'utf8');
}

/**
 * POST /api/admin/wedding-contributions
 * Body: { company: string, amount: number, mode?: WeddingActionMode }
 * - add / reduce / set: adjusts a company's contributed wedding-fund amount.
 * - add_target / reduce_target / set_target: adjusts a company's wedding-fund target.
 */
export async function POST(request: Request) {
  if (!requireAdmin(request)) {
    return NextResponse.json({ ok: false, message: 'Administrator authentication required.' }, { status: 401 });
  }

  let body: Record<string, unknown> | null = null;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, message: 'Invalid request body.' }, { status: 400 });
  }

  const company = String(body?.company || '').trim().toLowerCase();
  const rawMode = String(body?.mode || 'add') as WeddingActionMode;
  const mode: WeddingActionMode = VALID_MODES.has(rawMode) ? rawMode : 'add';
  const amount = Number(body?.amount);
  const isTargetMode = mode === 'add_target' || mode === 'reduce_target' || mode === 'set_target';

  if (!isWeddingCompany(company)) {
    return NextResponse.json({ ok: false, message: 'Unknown company.' }, { status: 400 });
  }

  const allowsZero = mode === 'set';
  if (!Number.isFinite(amount) || (allowsZero ? amount < 0 : amount <= 0)) {
    return NextResponse.json({ ok: false, message: 'Enter a valid amount.' }, { status: 400 });
  }

  const storageKey = isTargetMode ? `${company}_goal` : company;
  const defaultBaseline = isTargetMode
    ? WEDDING_GOAL_NGN
    : (WEDDING_SEED_CONTRIBUTIONS[company] ?? 0);

  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceKey) {
    const local = readLocalOverrides();
    const current = typeof local[storageKey] === 'number' ? local[storageKey] : defaultBaseline;
    const next = computeNext(mode, current, amount);
    local[storageKey] = next;
    writeLocalOverrides(local);
    return NextResponse.json({ ok: true, company, amount: next, mode, isTarget: isTargetMode });
  }

  try {
    const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

    const { data: existing, error: readError } = await supabase
      .from('wedding_contributions')
      .select('amount_ngn')
      .eq('company', storageKey)
      .maybeSingle();

    if (readError) {
      return NextResponse.json({ ok: false, message: 'Could not read the current figure.' }, { status: 500 });
    }

    const current = existing ? Number(existing.amount_ngn) || 0 : defaultBaseline;
    const next = computeNext(mode, current, amount);

    const { error: writeError } = await supabase
      .from('wedding_contributions')
      .upsert(
        { company: storageKey, amount_ngn: next, updated_at: new Date().toISOString() },
        { onConflict: 'company' }
      );

    if (writeError) {
      return NextResponse.json({ ok: false, message: 'Could not save the update.' }, { status: 500 });
    }

    return NextResponse.json({ ok: true, company, amount: next, mode, isTarget: isTargetMode });
  } catch {
    return NextResponse.json({ ok: false, message: 'Could not save the update.' }, { status: 500 });
  }
}

function computeNext(mode: WeddingActionMode, current: number, amount: number): number {
  switch (mode) {
    case 'add':
    case 'add_target':
      return current + amount;
    case 'reduce':
    case 'reduce_target':
      return Math.max(0, current - amount);
    case 'set':
      return Math.max(0, amount);
    case 'set_target':
      return Math.max(1, amount);
  }
}
