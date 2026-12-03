import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';
import {
  WEDDING_COMPANIES,
  WEDDING_GOAL_NGN,
  WEDDING_SEED_CONTRIBUTIONS,
} from '@/lib/wedding-contributions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_CACHE = { 'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0' };
const LOCAL_FILE = path.join(process.cwd(), '.data', 'wedding_contributions.json');

function readLocalOverrides(): Record<string, number> {
  try {
    if (!fs.existsSync(LOCAL_FILE)) return {};
    return JSON.parse(fs.readFileSync(LOCAL_FILE, 'utf8'));
  } catch {
    return {};
  }
}

function buildPayload(amounts: Record<string, number>, targets: Record<string, number>) {
  const contributions = WEDDING_COMPANIES.map((company) => ({
    ...company,
    amount: amounts[company.id] ?? 0,
    target: targets[company.id] ?? WEDDING_GOAL_NGN,
  }));
  return {
    ok: true,
    goal: WEDDING_GOAL_NGN,
    totalTarget: contributions.reduce((sum, c) => sum + c.target, 0),
    totalContributed: contributions.reduce((sum, c) => sum + c.amount, 0),
    contributions,
  };
}

/**
 * GET /api/wedding-contributions
 * Public feed of company wedding-fund contributions and per-company targets,
 * consumed by the Companies page and Admin dashboard.
 */
export async function GET() {
  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceKey) {
    const local = readLocalOverrides();
    const amounts: Record<string, number> = { ...WEDDING_SEED_CONTRIBUTIONS };
    const targets: Record<string, number> = {};
    for (const c of WEDDING_COMPANIES) {
      if (typeof local[c.id] === 'number') amounts[c.id] = local[c.id];
      if (typeof local[`${c.id}_goal`] === 'number') targets[c.id] = local[`${c.id}_goal`];
    }
    return NextResponse.json(buildPayload(amounts, targets), { headers: NO_CACHE });
  }

  try {
    const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
    const { data, error } = await supabase
      .from('wedding_contributions')
      .select('company, amount_ngn');

    if (error || !Array.isArray(data)) {
      return NextResponse.json(buildPayload(WEDDING_SEED_CONTRIBUTIONS, {}), { headers: NO_CACHE });
    }

    // Start from the seed figures so a company missing a row still shows its total.
    const amounts: Record<string, number> = { ...WEDDING_SEED_CONTRIBUTIONS };
    const targets: Record<string, number> = {};

    for (const row of data as Array<{ company?: string; amount_ngn?: number | string }>) {
      const id = String(row.company || '').trim().toLowerCase();
      if (!id) continue;
      if (id.endsWith('_goal')) {
        const companyId = id.slice(0, -5);
        targets[companyId] = Number(row.amount_ngn) || WEDDING_GOAL_NGN;
      } else {
        amounts[id] = Number(row.amount_ngn) || 0;
      }
    }

    return NextResponse.json(buildPayload(amounts, targets), { headers: NO_CACHE });
  } catch {
    return NextResponse.json(buildPayload(WEDDING_SEED_CONTRIBUTIONS, {}), { headers: NO_CACHE });
  }
}
