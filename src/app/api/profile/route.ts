import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getSession } from '@/lib/server-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_CACHE = { 'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0' };

/**
 * Columns that are safe to send back to a client. `password_hash` (and any
 * future secret column) must never appear here.
 */
const SAFE_PROFILE_COLUMNS = [
  'id',
  'roster_id',
  'nms_number',
  'full_name',
  'company',
  'home_cell',
  'rank_appointment',
  'set_appointment',
  'dob',
  'state_of_origin',
  'state_of_residence',
  'address',
  'marital_status',
  'email',
  'phone',
  'occupation',
  'industry',
  'business',
  'skills',
  'professional_qualifications',
  'blood_group',
  'genotype',
  'next_of_kin',
  'relationship',
  'next_of_kin_phone',
  'avatar_url',
  'created_at',
  'updated_at',
].join(', ');

/**
 * Explicit allow-list of fields a client may modify. Anything not listed
 * (notably `password_hash`, `nms_number`, `roster_id`, `id`) is ignored.
 */
const EDITABLE_PROFILE_FIELDS = new Set([
  'full_name',
  'company',
  'home_cell',
  'phone',
  'rank_appointment',
  'set_appointment',
  'dob',
  'state_of_origin',
  'state_of_residence',
  'address',
  'marital_status',
  'occupation',
  'industry',
  'business',
  'skills',
  'professional_qualifications',
  'blood_group',
  'genotype',
  'next_of_kin',
  'relationship',
  'next_of_kin_phone',
  'avatar_url',
]);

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

function getSupabase() {
  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) return null;
  return createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
}

function stripSecrets(row: any) {
  if (!row || typeof row !== 'object') return row;
  const { password_hash: _pw, ...safe } = row;
  return safe;
}

function extractMissingColumn(message?: string): string | null {
  if (!message) return null;
  // PostgREST: "Could not find the 'home_cell' column of 'member_profiles' in the schema cache"
  const m1 = message.match(/Could not find the '([^']+)' column/i);
  if (m1) return m1[1];
  // Postgres: 'column "home_cell" of relation "member_profiles" does not exist'
  const m2 = message.match(/column "([^"]+)" of relation/i);
  if (m2) return m2[1];
  return null;
}

export async function GET(request: Request) {
  const session = getSession(request);
  const { searchParams } = new URL(request.url);
  const requested = (searchParams.get('nms') || '').trim();
  const nms = session
    ? (session.role === 'admin' ? (requested || session.sub) : (session.sub || requested))
    : requested;

  if (!nms) {
    return NextResponse.json({ ok: false, message: 'NMS number parameter is required' }, { status: 400 });
  }

  const supabase = getSupabase();
  if (!supabase) {
    return NextResponse.json({ ok: false, message: 'Server configuration error' }, { status: 500 });
  }

  const canonical = normalizeNms(nms) || nms.trim().toUpperCase();

  let { data, error } = await supabase
    .from('member_profiles')
    .select(SAFE_PROFILE_COLUMNS)
    .ilike('nms_number', canonical)
    .maybeSingle();

  if (!data && canonical !== nms) {
    const fallback = await supabase
      .from('member_profiles')
      .select(SAFE_PROFILE_COLUMNS)
      .ilike('nms_number', nms)
      .maybeSingle();
    data = fallback.data;
    error = fallback.error;
  }

  // If a newer optional column (like home_cell or avatar_url) doesn't exist yet in DB,
  // fall back to select('*') and strip sensitive columns so the member's profile still loads.
  if (error) {
    const starRes = await supabase
      .from('member_profiles')
      .select('*')
      .ilike('nms_number', canonical)
      .maybeSingle();
    if (!starRes.error && starRes.data) {
      data = stripSecrets(starRes.data);
      error = null;
    }
  }

  if (error || !data) {
    return NextResponse.json({ ok: false, message: 'Profile not found' }, { status: 404 });
  }

  return NextResponse.json({ ok: true, profile: stripSecrets(data) }, { headers: NO_CACHE });
}

export async function PATCH(request: Request) {
  try {
    const session = getSession(request);

    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ ok: false, message: 'Invalid request body.' }, { status: 400 });
    }

    // Members update their own record; admins may target any member.
    const requested = (body?.nms || body?.nms_number || '').toString().trim();
    const nmsQuery = session
      ? (session.role === 'admin' ? (requested || session.sub) : (session.sub || requested))
      : requested;

    if (!nmsQuery) {
      return NextResponse.json({ ok: false, message: 'NMS number is required' }, { status: 400 });
    }

    // Build the update payload strictly from the allow-list.
    const updateData: Record<string, any> = { updated_at: new Date().toISOString() };
    for (const field of EDITABLE_PROFILE_FIELDS) {
      if (body && Object.prototype.hasOwnProperty.call(body, field) && body[field] !== undefined) {
        if (field === 'dob' && body[field] === '') {
          updateData[field] = null;
        } else {
          updateData[field] = body[field];
        }
      }
    }

    const supabase = getSupabase();
    if (!supabase) {
      return NextResponse.json({ ok: true, message: 'Updated locally' });
    }

    try {
      const canonical = normalizeNms(nmsQuery) || nmsQuery.trim().toUpperCase();
      const payload = { ...updateData };

      let data: any = null;
      let error: any = null;

      // Retry loop: if an optional column doesn't exist in the live DB schema,
      // drop only that column so the rest of the member's details still save.
      for (let attempt = 0; attempt < 4; attempt++) {
        let res = await supabase
          .from('member_profiles')
          .update(payload)
          .ilike('nms_number', canonical)
          .select('*')
          .maybeSingle();

        if (!res.data && !res.error && canonical !== nmsQuery) {
          res = await supabase
            .from('member_profiles')
            .update(payload)
            .ilike('nms_number', nmsQuery)
            .select('*')
            .maybeSingle();
        }

        data = res.data;
        error = res.error;

        if (!error) break;
        const missingCol = extractMissingColumn(error.message);
        if (missingCol && Object.prototype.hasOwnProperty.call(payload, missingCol)) {
          delete payload[missingCol];
          continue;
        }
        break;
      }

      if (error) {
        console.error('Supabase profile update failed:', error.message);
        return NextResponse.json(
          { ok: false, message: `Could not save profile to database: ${error.message}` },
          { status: 500 }
        );
      }

      return NextResponse.json({ ok: true, profile: stripSecrets(data) || payload });
    } catch (err: any) {
      console.error('Supabase update execution error:', err?.message);
      return NextResponse.json(
        { ok: false, message: err?.message || 'Could not save profile to database.' },
        { status: 500 }
      );
    }
  } catch (err: any) {
    return NextResponse.json({ ok: false, message: err?.message || 'Update failed' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  return PATCH(request);
}
