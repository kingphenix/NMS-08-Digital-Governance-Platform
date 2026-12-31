import { NextResponse } from 'next/server';
import {
  listCampaigns,
  saveCampaign,
  sendNextCampaignBatch,
  type EmailCampaign,
} from '@/lib/email-campaigns';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const TIME_BUDGET_MS = 45_000;
const MAX_BATCHES_PER_RUN = 30;

function isAuthorized(req: Request): boolean {
  const authHeader = req.headers.get('authorization');
  const { searchParams } = new URL(req.url);
  const secretQuery = searchParams.get('secret') || searchParams.get('key');
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) return true;
  return authHeader === `Bearer ${cronSecret}` || secretQuery === cronSecret;
}

async function runScheduledEmails(req: Request) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 });
  }

  const startedAt = Date.now();
  const now = new Date();
  const campaigns = await listCampaigns();
  const summary: Array<{
    id: string;
    subject: string;
    status: string;
    sent: number;
    failed: number;
    remaining: number;
    errors: string[];
  }> = [];

  // 1) Move due scheduled emails into the sending state.
  const toProcess: EmailCampaign[] = [];
  for (const campaign of campaigns) {
    if (
      campaign.status === 'scheduled' &&
      campaign.scheduled_for &&
      new Date(campaign.scheduled_for).getTime() <= now.getTime()
    ) {
      const started = { ...campaign, status: 'sending' as const, started_at: now.toISOString(), updated_at: now.toISOString() };
      await saveCampaign(started);
      toProcess.push(started);
    } else if (campaign.status === 'sending') {
      toProcess.push(campaign);
    }
  }

  // 2) Push each sending campaign forward, batch by batch, within the time budget.
  for (const campaign of toProcess) {
    let current = campaign;
    let batches = 0;
    const errors: string[] = [];
    let failedInRun = 0;
    let sentInRun = 0;

    while (
      current.status === 'sending' &&
      batches < MAX_BATCHES_PER_RUN &&
      Date.now() - startedAt < TIME_BUDGET_MS
    ) {
      try {
        const outcome = await sendNextCampaignBatch(current);
        current = outcome.campaign;
        batches += 1;
        sentInRun += outcome.sent;
        failedInRun += outcome.failed;
        for (const e of outcome.errors) if (!errors.includes(e)) errors.push(e);
        if (outcome.processed === 0) break;
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Server error';
        if (!errors.includes(message)) errors.push(message);
        break;
      }
    }

    summary.push({
      id: current.id,
      subject: current.subject,
      status: current.status,
      sent: sentInRun,
      failed: failedInRun,
      remaining: Math.max(0, current.recipients_total - current.cursor_index),
      errors,
    });
  }

  return NextResponse.json({
    ok: true,
    processed: summary.length,
    campaigns: summary,
    durationMs: Date.now() - startedAt,
  });
}

export async function GET(req: Request) {
  return runScheduledEmails(req);
}

export async function POST(req: Request) {
  return runScheduledEmails(req);
}
