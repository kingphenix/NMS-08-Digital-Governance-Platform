import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/server-auth';
import {
  renderBroadcastEmailHtml,
  sendBroadcastEmailToAddress,
  type EmailAttachmentRef,
} from '@/lib/email';
import {
  deleteCampaign,
  getCampaign,
  getRecipients,
  listCampaigns,
  newCampaignId,
  saveCampaign,
  sendNextCampaignBatch,
  type EmailCampaign,
} from '@/lib/email-campaigns';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_SUBJECT = 180;
const MAX_TITLE = 120;
const MAX_BODY = 20000;
const MAX_ATTACHMENTS = 3;
const MAX_ATTACHMENT_URL = 7_000_000;
const ALLOWED_ATTACHMENT_EXT = new Set([
  'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'csv', 'txt', 'zip', 'jpg', 'jpeg', 'png', 'webp', 'gif',
]);

function validateContent(
  body: any
):
  | { ok: true; subject: string; title: string; body: string; imageUrl: string | null; attachments: EmailAttachmentRef[] }
  | { ok: false; message: string } {
  const subject = String(body?.subject || '').trim();
  const title = String(body?.title || '').trim();
  const text = String(body?.body || '').trim();
  const imageUrl = String(body?.imageUrl || '').trim();
  if (!subject) return { ok: false, message: 'Please enter an email subject.' };
  if (!title) return { ok: false, message: 'Please enter an email heading.' };
  if (!text) return { ok: false, message: 'Please enter the email message.' };
  if (subject.length > MAX_SUBJECT) return { ok: false, message: `Subject must be ${MAX_SUBJECT} characters or less.` };
  if (title.length > MAX_TITLE) return { ok: false, message: `Heading must be ${MAX_TITLE} characters or less.` };
  if (text.length > MAX_BODY) return { ok: false, message: `Message must be ${MAX_BODY} characters or less.` };
  if (imageUrl) {
    if (imageUrl.length > 2000) return { ok: false, message: 'Image link is too long.' };
    const isUploaded = /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(imageUrl);
    const isHttp = /^https?:\/\//i.test(imageUrl);
    if (!isUploaded && !isHttp) {
      return { ok: false, message: 'Image must be an uploaded image or a link that starts with http:// or https://.' };
    }
  }
  const rawAttachments = Array.isArray(body?.attachments) ? body.attachments : [];
  if (rawAttachments.length > MAX_ATTACHMENTS) {
    return { ok: false, message: `You can attach up to ${MAX_ATTACHMENTS} documents to one email.` };
  }
  const attachments: EmailAttachmentRef[] = [];
  for (const item of rawAttachments) {
    const url = String(item?.url || '').trim();
    const filename =
      String(item?.filename || '')
        .replace(/[\\/:*?"<>|\r\n]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 120) || 'attachment';
    const dot = filename.lastIndexOf('.');
    const ext = dot >= 0 ? filename.slice(dot + 1).toLowerCase() : '';
    if (!ALLOWED_ATTACHMENT_EXT.has(ext)) {
      return { ok: false, message: `Attachment "${filename}" has a file type that is not allowed.` };
    }
    if (!url) return { ok: false, message: `Attachment "${filename}" has no file.` };
    if (url.length > MAX_ATTACHMENT_URL) {
      return { ok: false, message: `Attachment "${filename}" is too large.` };
    }
    const isData = /^data:[a-z0-9.+-]+\/[a-z0-9.+-]+;base64,/i.test(url);
    const isHttp = /^https?:\/\//i.test(url);
    if (!isData && !isHttp) {
      return { ok: false, message: `Attachment "${filename}" has an invalid link.` };
    }
    attachments.push({ url, filename });
  }
  return { ok: true, subject, title, body: text, imageUrl: imageUrl || null, attachments };
}

/** GET /api/admin/emails — member count and campaign history (never returns member emails). */
export async function GET(request: Request) {
  if (!requireAdmin(request)) {
    return NextResponse.json({ ok: false, message: 'Administrator authentication required.' }, { status: 401 });
  }

  try {
    const [recipients, campaigns] = await Promise.all([getRecipients(), listCampaigns()]);
    return NextResponse.json({
      ok: true,
      memberCount: recipients.length,
      campaigns,
      emailConfigured: Boolean(process.env.RESEND_API_KEY),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}

/**
 * POST /api/admin/emails
 * action "preview"  — returns the email HTML with a sample member name.
 * action "send"     — starts sending to all registered members in batches.
 * action "schedule" — saves the email to send at scheduleAt.
 * action "test"     — sends the draft to one address (testEmail) only.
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

  const action = String(body?.action || 'send');
  const content = validateContent(body);
  if (!content.ok) {
    return NextResponse.json({ ok: false, message: content.message }, { status: 400 });
  }

  if (action === 'preview') {
    const sampleName = String(body?.sampleName || '').trim() || 'Ex-Boy Sample Name';
    return NextResponse.json({
      ok: true,
      html: renderBroadcastEmailHtml({
        toName: sampleName,
        subject: content.subject,
        heading: content.title,
        body: content.body,
        imageUrl: content.imageUrl,
      }),
    });
  }

  if (action === 'test') {
    const testEmail = String(body?.testEmail || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(testEmail) || testEmail.length > 254) {
      return NextResponse.json({ ok: false, message: 'Please enter a valid test email address.' }, { status: 400 });
    }
    if (!process.env.RESEND_API_KEY) {
      return NextResponse.json(
        { ok: false, message: 'Email service is not configured (RESEND_API_KEY is missing).' },
        { status: 400 }
      );
    }
    const testName = String(body?.sampleName || '').trim() || undefined;
    const result = await sendBroadcastEmailToAddress(
      { email: testEmail, full_name: testName || null },
      {
        subject: content.subject,
        heading: content.title,
        body: content.body,
        imageUrl: content.imageUrl,
        attachments: content.attachments,
      }
    );
    if (!result.success) {
      return NextResponse.json(
        { ok: false, message: `Test email could not be sent: ${result.error || 'unknown error'}` },
        { status: 502 }
      );
    }
    return NextResponse.json({ ok: true, message: `Test email sent to ${testEmail}.` });
  }

  if (action !== 'send' && action !== 'schedule') {
    return NextResponse.json({ ok: false, message: 'Unknown action.' }, { status: 400 });
  }

  try {
    const recipients = await getRecipients();
    if (recipients.length === 0) {
      return NextResponse.json(
        { ok: false, message: 'No registered members with a valid email address were found.' },
        { status: 400 }
      );
    }

    const batchSizeRaw = Number(body?.batchSize);
    const batchSize = Number.isFinite(batchSizeRaw)
      ? Math.min(50, Math.max(1, Math.round(batchSizeRaw)))
      : 25;

    const now = new Date();
    let scheduledFor: string | null = null;
    let scheduledLabel = '';
    if (action === 'schedule') {
      const when = new Date(String(body?.scheduleAt || ''));
      if (!body?.scheduleAt || Number.isNaN(when.getTime())) {
        return NextResponse.json({ ok: false, message: 'Please choose a valid schedule date and time.' }, { status: 400 });
      }
      if (when.getTime() <= now.getTime() + 30_000) {
        return NextResponse.json({ ok: false, message: 'Schedule time must be in the future.' }, { status: 400 });
      }
      scheduledFor = when.toISOString();
      scheduledLabel = when.toLocaleString('en-NG');
    }

    const session = requireAdmin(request);
    const nowIso = now.toISOString();
    let campaign: EmailCampaign = {
      id: newCampaignId(),
      subject: content.subject,
      title: content.title,
      body: content.body,
      image_url: content.imageUrl,
      attachments: content.attachments,
      status: scheduledFor ? 'scheduled' : 'sending',
      scheduled_for: scheduledFor,
      batch_size: batchSize,
      recipients_total: recipients.length,
      sent_count: 0,
      failed_count: 0,
      cursor_index: 0,
      last_error: null,
      created_by: session?.name || 'Administrator',
      created_at: nowIso,
      updated_at: nowIso,
      started_at: scheduledFor ? null : nowIso,
      completed_at: null,
    };
    await saveCampaign(campaign);

    if (scheduledFor) {
      return NextResponse.json({
        ok: true,
        campaign,
        message: `Email scheduled for ${scheduledLabel} for ${recipients.length} members.`,
      });
    }

    const outcome = await sendNextCampaignBatch(campaign);
    return NextResponse.json({
      ok: true,
      campaign: outcome.campaign,
      batch: { processed: outcome.processed, sent: outcome.sent, failed: outcome.failed, errors: outcome.errors },
      message:
        outcome.campaign.status === 'sending'
          ? `Sending started. ${outcome.campaign.sent_count} of ${outcome.campaign.recipients_total} emails sent.`
          : `Email finished. ${outcome.campaign.sent_count} sent, ${outcome.campaign.failed_count} failed.`,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}

/**
 * DELETE /api/admin/emails?id=...
 * Cancels a scheduled email, or removes a finished/failed/cancelled one.
 * An email that is currently sending cannot be deleted.
 */
export async function DELETE(request: Request) {
  if (!requireAdmin(request)) {
    return NextResponse.json({ ok: false, message: 'Administrator authentication required.' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const id = String(searchParams.get('id') || '').trim();
  if (!id) {
    return NextResponse.json({ ok: false, message: 'Campaign ID is required.' }, { status: 400 });
  }

  const campaign = await getCampaign(id);
  if (!campaign) {
    return NextResponse.json({ ok: false, message: 'Email not found.' }, { status: 404 });
  }
  if (campaign.status === 'sending') {
    return NextResponse.json(
      { ok: false, message: 'This email is sending right now and cannot be deleted.' },
      { status: 409 }
    );
  }

  await deleteCampaign(id);
  return NextResponse.json({ ok: true });
}
