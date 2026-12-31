import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { sendBroadcastEmailBatch, type EmailAttachmentRef } from '@/lib/email';

export type CampaignStatus = 'scheduled' | 'sending' | 'sent' | 'failed' | 'cancelled';

export interface EmailCampaign {
  id: string;
  subject: string;
  title: string;
  body: string;
  image_url: string | null;
  attachments?: EmailAttachmentRef[] | null;
  status: CampaignStatus;
  scheduled_for: string | null;
  batch_size: number;
  recipients_total: number;
  sent_count: number;
  failed_count: number;
  cursor_index: number;
  last_error: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  started_at: string | null;
  completed_at: string | null;
}

export interface EmailRecipient {
  email: string;
  full_name: string | null;
  nms_number: string | null;
}

const DATA_DIR = path.join(process.cwd(), '.data');
const FILE = path.join(DATA_DIR, 'email_campaigns.json');

/** In-process guard so two batch calls cannot send the same slice at once. */
const activeCampaigns = new Set<string>();

function getSupabase(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

function isMissingTable(error: unknown): boolean {
  const e = error as { code?: string; message?: string } | null;
  const msg = String(e?.message || '');
  return (
    e?.code === '42P01' ||
    e?.code === 'PGRST205' ||
    msg.includes('schema cache') ||
    msg.includes('does not exist')
  );
}

function readLocal(): EmailCampaign[] {
  try {
    if (!fs.existsSync(FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    return Array.isArray(parsed) ? (parsed as EmailCampaign[]) : [];
  } catch {
    return [];
  }
}

function writeLocal(list: EmailCampaign[]): void {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(FILE, JSON.stringify(list, null, 2), 'utf8');
  } catch {
    // best effort
  }
}

export async function listCampaigns(): Promise<EmailCampaign[]> {
  const supabase = getSupabase();
  if (supabase) {
    const { data, error } = await supabase
      .from('email_campaigns')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);
    if (!error && Array.isArray(data)) return data as EmailCampaign[];
    if (!isMissingTable(error)) {
      // Fall through to local list instead of failing the admin screen.
    }
  }
  return readLocal().sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
}

export async function getCampaign(id: string): Promise<EmailCampaign | null> {
  const supabase = getSupabase();
  if (supabase) {
    const { data, error } = await supabase
      .from('email_campaigns')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (!error && data) return data as EmailCampaign;
  }
  return readLocal().find((c) => c.id === id) || null;
}

export async function saveCampaign(campaign: EmailCampaign): Promise<void> {
  const supabase = getSupabase();
  if (supabase) {
    const { error } = await supabase.from('email_campaigns').upsert(campaign, { onConflict: 'id' });
    if (!error) {
      // Keep local mirror in sync only when the table is usable; skip otherwise.
      return;
    }
    if (!isMissingTable(error)) {
      console.warn('[Email Campaigns] Supabase save failed:', error.message);
    }
  }

  const list = readLocal();
  const idx = list.findIndex((c) => c.id === campaign.id);
  if (idx >= 0) list[idx] = campaign;
  else list.unshift(campaign);
  writeLocal(list);
}

export async function deleteCampaign(id: string): Promise<void> {
  const supabase = getSupabase();
  if (supabase) {
    const { error } = await supabase.from('email_campaigns').delete().eq('id', id);
    if (!error) return;
  }
  writeLocal(readLocal().filter((c) => c.id !== id));
}

export function newCampaignId(): string {
  return crypto.randomUUID();
}

/**
 * Registered members with an email address. Server-only: the list is never
 * returned to the browser, only used here to send one private email per member.
 */
export async function getRecipients(): Promise<EmailRecipient[]> {
  const supabase = getSupabase();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('member_profiles')
    .select('id, email, full_name, nms_number')
    .order('id', { ascending: true });

  if (error || !Array.isArray(data)) return [];

  const seen = new Set<string>();
  const list: EmailRecipient[] = [];
  for (const row of data as Array<{ email?: string | null; full_name?: string | null; nms_number?: string | null }>) {
    const email = String(row.email || '').trim();
    if (!email || !email.includes('@')) continue;
    const key = email.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    list.push({ email, full_name: row.full_name || null, nms_number: row.nms_number || null });
  }
  return list;
}

export interface BatchOutcome {
  campaign: EmailCampaign;
  processed: number;
  sent: number;
  failed: number;
  errors: string[];
}

/**
 * Sends the next batch for a campaign and moves its cursor forward.
 * One recipient per email so members never see each other's addresses.
 */
export async function sendNextCampaignBatch(campaign: EmailCampaign): Promise<BatchOutcome> {
  if (campaign.status !== 'sending') {
    return { campaign, processed: 0, sent: 0, failed: 0, errors: [] };
  }
  if (activeCampaigns.has(campaign.id)) {
    throw new Error('A batch for this email is already being sent. Please wait.');
  }
  activeCampaigns.add(campaign.id);

  try {
    const recipients = await getRecipients();
    const total = Math.min(recipients.length, campaign.recipients_total);
    const start = Math.min(campaign.cursor_index, total);
    const end = Math.min(start + Math.max(1, campaign.batch_size), total);
    const batch = recipients.slice(start, end);
    const nowIso = new Date().toISOString();

    if (batch.length === 0) {
      const finished: EmailCampaign = {
        ...campaign,
        cursor_index: total,
        status: campaign.sent_count > 0 ? 'sent' : 'failed',
        completed_at: nowIso,
        updated_at: nowIso,
      };
      await saveCampaign(finished);
      return { campaign: finished, processed: 0, sent: 0, failed: 0, errors: [] };
    }

    const result = await sendBroadcastEmailBatch(batch, {
      subject: campaign.subject,
      heading: campaign.title,
      body: campaign.body,
      imageUrl: campaign.image_url || null,
      attachments: campaign.attachments || null,
    });

    const sentCount = campaign.sent_count + result.sent;
    const failedCount = campaign.failed_count + result.failed;
    const finished = end >= total;
    const updated: EmailCampaign = {
      ...campaign,
      cursor_index: end,
      sent_count: sentCount,
      failed_count: failedCount,
      status: finished ? (sentCount > 0 ? 'sent' : 'failed') : 'sending',
      last_error: result.errors[0] || null,
      started_at: campaign.started_at || nowIso,
      completed_at: finished ? nowIso : null,
      updated_at: nowIso,
    };
    await saveCampaign(updated);

    return {
      campaign: updated,
      processed: batch.length,
      sent: result.sent,
      failed: result.failed,
      errors: result.errors,
    };
  } finally {
    activeCampaigns.delete(campaign.id);
  }
}
