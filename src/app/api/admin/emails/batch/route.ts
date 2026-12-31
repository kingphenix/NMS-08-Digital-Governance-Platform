import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/server-auth';
import { getCampaign, sendNextCampaignBatch } from '@/lib/email-campaigns';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/admin/emails/batch  { id }
 * Sends the next batch of a campaign that is in progress.
 */
export async function POST(request: Request) {
  if (!requireAdmin(request)) {
    return NextResponse.json({ ok: false, message: 'Administrator authentication required.' }, { status: 401 });
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, message: 'Invalid request body.' }, { status: 400 });
  }

  const id = String(body?.id || '').trim();
  if (!id) {
    return NextResponse.json({ ok: false, message: 'Campaign ID is required.' }, { status: 400 });
  }

  const campaign = await getCampaign(id);
  if (!campaign) {
    return NextResponse.json({ ok: false, message: 'Email not found.' }, { status: 404 });
  }
  if (campaign.status !== 'sending') {
    return NextResponse.json({ ok: true, campaign, batch: { processed: 0, sent: 0, failed: 0, errors: [] } });
  }

  try {
    const outcome = await sendNextCampaignBatch(campaign);
    return NextResponse.json({
      ok: true,
      campaign: outcome.campaign,
      batch: {
        processed: outcome.processed,
        sent: outcome.sent,
        failed: outcome.failed,
        errors: outcome.errors,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Server error';
    const fresh = await getCampaign(id);
    return NextResponse.json({ ok: false, message, campaign: fresh }, { status: 500 });
  }
}
