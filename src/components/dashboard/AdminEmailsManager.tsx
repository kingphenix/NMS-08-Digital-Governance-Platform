'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Mail,
  Eye,
  Send,
  Clock,
  Users,
  Trash2,
  RefreshCw,
  X,
  CheckCircle2,
  AlertTriangle,
  Play,
  Image as ImageIcon,
  Upload,
  Paperclip,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

interface EmailAttachment {
  url: string;
  filename: string;
  size?: number;
}

interface EmailCampaign {
  id: string;
  subject: string;
  title: string;
  body: string;
  image_url?: string | null;
  attachments?: EmailAttachment[] | null;
  status: 'scheduled' | 'sending' | 'sent' | 'failed' | 'cancelled';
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

const inputCls =
  'w-full px-3 py-2 rounded-xl bg-white border border-slate-200 outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800 text-sm';
const labelCls = 'block text-xs font-bold text-slate-700 mb-1.5';

function statusBadge(status: EmailCampaign['status']) {
  switch (status) {
    case 'scheduled':
      return <Badge variant="blue" size="sm">Scheduled</Badge>;
    case 'sending':
      return <Badge variant="amber" size="sm" dot>Sending</Badge>;
    case 'sent':
      return <Badge variant="emerald" size="sm">Sent</Badge>;
    case 'failed':
      return <Badge variant="rose" size="sm">Failed</Badge>;
    default:
      return <Badge variant="subtle" size="sm">Cancelled</Badge>;
  }
}

function defaultScheduleValue(): string {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  d.setSeconds(0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function AdminEmailsManager() {
  const [loading, setLoading] = useState(true);
  const [memberCount, setMemberCount] = useState(0);
  const [emailConfigured, setEmailConfigured] = useState(true);
  const [campaigns, setCampaigns] = useState<EmailCampaign[]>([]);

  const [subject, setSubject] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const [attachments, setAttachments] = useState<EmailAttachment[]>([]);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const attachmentInputRef = useRef<HTMLInputElement | null>(null);
  const MAX_ATTACHMENTS = 3;
  const [sampleName, setSampleName] = useState('Ex-Boy Sample Name');
  const [scheduleAt, setScheduleAt] = useState('');
  const [batchSize, setBatchSize] = useState(25);
  const [testEmail, setTestEmail] = useState('');

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const loadCampaigns = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/emails', { cache: 'no-store' });
      const data = await res.json();
      if (data?.ok) {
        setMemberCount(Number(data.memberCount) || 0);
        setCampaigns(Array.isArray(data.campaigns) ? data.campaigns : []);
        setEmailConfigured(data.emailConfigured !== false);
      } else {
        setMessage({ type: 'error', text: data?.message || 'Could not load the email tools.' });
      }
    } catch {
      setMessage({ type: 'error', text: 'Could not load the email tools.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCampaigns();
  }, [loadCampaigns]);

  const formContent = () => ({
    subject: subject.trim(),
    title: title.trim(),
    body: body.trim(),
    imageUrl: imageUrl.trim() || null,
    attachments: attachments.map((a) => ({ url: a.url, filename: a.filename })),
  });

  const validateForm = (): string | null => {
    const c = formContent();
    if (!c.subject) return 'Please enter an email subject.';
    if (!c.title) return 'Please enter an email heading.';
    if (!c.body) return 'Please enter the email message.';
    return null;
  };

  const upsertCampaign = (campaign: EmailCampaign) => {
    setCampaigns((prev) => {
      const idx = prev.findIndex((c) => c.id === campaign.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = campaign;
        return next;
      }
      return [campaign, ...prev];
    });
  };

  const handleImageUpload = async (file: File) => {
    setUploadingImage(true);
    setMessage(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/admin/emails/image', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.url) {
        setMessage({ type: 'error', text: data?.message || 'Could not upload the image.' });
        return;
      }
      setImageUrl(data.url);
      if (data.notice) {
        setMessage({ type: 'success', text: data.notice });
      }
    } catch {
      setMessage({ type: 'error', text: 'Network error while uploading the image.' });
    } finally {
      setUploadingImage(false);
      if (imageInputRef.current) imageInputRef.current.value = '';
    }
  };

  const handleAttachmentUpload = async (files: FileList) => {
    setUploadingAttachment(true);
    setMessage(null);
    try {
      const next: EmailAttachment[] = [...attachments];
      for (const file of Array.from(files)) {
        if (next.length >= MAX_ATTACHMENTS) {
          setMessage({ type: 'error', text: `You can attach up to ${MAX_ATTACHMENTS} documents to one email.` });
          break;
        }
        const fd = new FormData();
        fd.append('file', file);
        const res = await fetch('/api/admin/emails/attachment', { method: 'POST', body: fd });
        const data = await res.json();
        if (!res.ok || !data?.ok || !data?.attachment) {
          setMessage({ type: 'error', text: data?.message || `Could not upload ${file.name}.` });
          continue;
        }
        next.push(data.attachment);
        setAttachments([...next]);
        if (data.notice) {
          setMessage({ type: 'success', text: data.notice });
        }
      }
    } catch {
      setMessage({ type: 'error', text: 'Network error while uploading a document.' });
    } finally {
      setUploadingAttachment(false);
      if (attachmentInputRef.current) attachmentInputRef.current.value = '';
    }
  };

  const handlePreview = async () => {
    const err = validateForm();
    if (err) {
      setMessage({ type: 'error', text: err });
      return;
    }
    setPreviewLoading(true);
    setMessage(null);
    try {
      const res = await fetch('/api/admin/emails', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'preview', ...formContent(), sampleName: sampleName.trim() || undefined }),
      });
      const data = await res.json();
      if (data?.ok && data.html) {
        setPreviewHtml(data.html);
      } else {
        setMessage({ type: 'error', text: data?.message || 'Could not build the preview.' });
      }
    } catch {
      setMessage({ type: 'error', text: 'Could not build the preview.' });
    } finally {
      setPreviewLoading(false);
    }
  };

  /** Sends the remaining batches for a campaign until it finishes. */
  const finishCampaignBatches = async (campaignId: string) => {
    let guard = 0;
    while (guard < 400) {
      guard += 1;
      let data: any = null;
      try {
        const res = await fetch('/api/admin/emails/batch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: campaignId }),
        });
        data = await res.json();
        if (!res.ok && !data?.campaign) {
          setMessage({ type: 'error', text: data?.message || 'Sending stopped. You can continue from the campaign list.' });
          break;
        }
      } catch {
        setMessage({ type: 'error', text: 'Network error while sending. You can continue from the campaign list.' });
        break;
      }
      const updated: EmailCampaign | undefined = data?.campaign;
      if (!updated) break;
      upsertCampaign(updated);
      if (updated.status !== 'sending') {
        if (updated.status === 'sent') {
          setMessage({
            type: updated.failed_count > 0 ? 'error' : 'success',
            text:
              updated.failed_count > 0
                ? `Email sent to ${updated.sent_count} members. ${updated.failed_count} failed${updated.last_error ? `: ${updated.last_error}` : '.'}`
                : `Email sent privately to ${updated.sent_count} members.`,
          });
        } else if (updated.status === 'failed') {
          setMessage({
            type: 'error',
            text: `Email could not be sent. ${updated.last_error || 'Check the email service settings.'}`,
          });
        }
        break;
      }
    }
  };

  const handleSendTest = async () => {
    const err = validateForm();
    if (err) {
      setMessage({ type: 'error', text: err });
      return;
    }
    const target = testEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) {
      setMessage({ type: 'error', text: 'Please enter a valid test email address.' });
      return;
    }
    setBusyAction('test');
    setMessage(null);
    try {
      const res = await fetch('/api/admin/emails', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'test',
          ...formContent(),
          testEmail: target,
          sampleName: sampleName.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!data?.ok) {
        setMessage({ type: 'error', text: data?.message || 'Could not send the test email.' });
        return;
      }
      setMessage({ type: 'success', text: data.message || `Test email sent to ${target}.` });
    } catch {
      setMessage({ type: 'error', text: 'Network error while sending the test email.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSendNow = async () => {
    const err = validateForm();
    if (err) {
      setMessage({ type: 'error', text: err });
      return;
    }
    if (memberCount === 0) {
      setMessage({ type: 'error', text: 'No registered members with a valid email address were found.' });
      return;
    }
    if (!window.confirm(`Send this email privately to ${memberCount} registered members now?`)) return;

    setBusyAction('send');
    setMessage(null);
    try {
      const res = await fetch('/api/admin/emails', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'send', ...formContent(), batchSize }),
      });
      const data = await res.json();
      if (!data?.ok) {
        setMessage({ type: 'error', text: data?.message || 'Could not start sending.' });
        return;
      }
      const campaign: EmailCampaign = data.campaign;
      upsertCampaign(campaign);
      setMessage({ type: 'success', text: data.message || 'Sending started.' });
      if (campaign.status === 'sending') {
        await finishCampaignBatches(campaign.id);
      } else if (campaign.status === 'sent') {
        setMessage({
          type: 'success',
          text: `Email sent privately to ${campaign.sent_count} members.`,
        });
      }
    } catch {
      setMessage({ type: 'error', text: 'Network error while starting the email.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSchedule = async () => {
    const err = validateForm();
    if (err) {
      setMessage({ type: 'error', text: err });
      return;
    }
    if (!scheduleAt) {
      setMessage({ type: 'error', text: 'Please choose a date and time to schedule the email.' });
      return;
    }
    setBusyAction('schedule');
    setMessage(null);
    try {
      const when = new Date(scheduleAt);
      const res = await fetch('/api/admin/emails', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'schedule',
          ...formContent(),
          scheduleAt: when.toISOString(),
          batchSize,
        }),
      });
      const data = await res.json();
      if (!data?.ok) {
        setMessage({ type: 'error', text: data?.message || 'Could not schedule the email.' });
        return;
      }
      upsertCampaign(data.campaign);
      setMessage({ type: 'success', text: data.message || 'Email scheduled.' });
    } catch {
      setMessage({ type: 'error', text: 'Network error while scheduling.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleContinue = async (campaign: EmailCampaign) => {
    setBusyAction(`continue-${campaign.id}`);
    setMessage(null);
    try {
      await finishCampaignBatches(campaign.id);
    } finally {
      setBusyAction(null);
    }
  };

  const handleDelete = async (campaign: EmailCampaign) => {
    const label = campaign.status === 'scheduled' ? 'Cancel this scheduled email?' : 'Delete this email record?';
    if (!window.confirm(label)) return;
    setBusyAction(`delete-${campaign.id}`);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/emails?id=${encodeURIComponent(campaign.id)}`, { method: 'DELETE' });
      const data = await res.json();
      if (!data?.ok) {
        setMessage({ type: 'error', text: data?.message || 'Could not remove the email.' });
        return;
      }
      setCampaigns((prev) => prev.filter((c) => c.id !== campaign.id));
      setMessage({
        type: 'success',
        text: campaign.status === 'scheduled' ? 'Scheduled email cancelled.' : 'Email record deleted.',
      });
    } catch {
      setMessage({ type: 'error', text: 'Network error.' });
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Member count + privacy note */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-100 text-emerald-700">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-700">Registered members</p>
            <p className="text-2xl font-extrabold text-emerald-900">
              {loading ? '…' : memberCount}
            </p>
            <p className="text-[11px] text-emerald-700/80">with a valid email address</p>
          </div>
        </div>
        <div className="sm:col-span-2 rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-bold text-slate-800 flex items-center gap-2">
            <Mail className="w-4 h-4 text-emerald-700" /> Private, one email per member
          </p>
          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
            Every member receives their own separate email, addressed to them by name. No member sees any other
            member&apos;s email address. Emails are sent in small batches so the mail service is not overloaded.
          </p>
          {!emailConfigured && (
            <p className="mt-2 text-[11px] font-semibold text-rose-600">
              Email service is not configured (RESEND_API_KEY is missing). Emails will fail to send.
            </p>
          )}
        </div>
      </div>

      {message && (
        <div
          className={`rounded-2xl border px-4 py-3 text-xs font-semibold flex items-start gap-2 ${
            message.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          {message.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      {/* Compose */}
      <Card variant="glass">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <CardTitle>Compose Email to Members</CardTitle>
              <CardDescription>
                Preview first, then send now or schedule it for later. Member count: {loading ? '…' : memberCount}.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelCls} htmlFor="email-subject">Subject line</label>
              <input
                id="email-subject"
                className={inputCls}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                maxLength={180}
                placeholder="e.g. Important Update from NMS 08 Secretariat"
              />
            </div>
            <div>
              <label className={labelCls} htmlFor="email-heading">Email heading</label>
              <input
                id="email-heading"
                className={inputCls}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={120}
                placeholder="e.g. National General Meeting Notice"
              />
            </div>
          </div>

          <div>
            <label className={labelCls} htmlFor="email-body">Message</label>
            <textarea
              id="email-body"
              className={`${inputCls} min-h-[160px] leading-relaxed`}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              maxLength={20000}
              placeholder={'Write your message here.\n\nLeave a blank line between paragraphs.'}
            />
            <p className="mt-1 text-[11px] text-slate-400">
              Each member is greeted by name automatically: &ldquo;Dear Ex-Boy [Name],&rdquo;
            </p>
          </div>

          <div>
            <label className={labelCls} htmlFor="email-image-url">Image (optional)</label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="email-image-url"
                className={inputCls}
                value={imageUrl.startsWith('data:') ? '' : imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder={imageUrl.startsWith('data:') ? 'Uploaded image is attached' : 'Paste an image link (https://...)'}
              />
              <input
                ref={imageInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleImageUpload(f);
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => imageInputRef.current?.click()}
                disabled={uploadingImage || busyAction !== null}
                icon={<Upload className="w-4 h-4" />}
              >
                {uploadingImage ? 'Uploading…' : 'Upload image'}
              </Button>
            </div>
            <p className="mt-1 text-[11px] text-slate-400">
              JPEG, PNG, WEBP or GIF up to 5MB. The image appears at the top of the email body.
            </p>
            {imageUrl && (
              <div className="mt-2 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={imageUrl} alt="Email image" className="h-16 w-24 object-cover rounded-lg border border-slate-200" />
                <span className="text-[11px] text-slate-500 flex-1 truncate flex items-center gap-1">
                  <ImageIcon className="w-3.5 h-3.5 shrink-0" /> Image added
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setImageUrl('')}
                  icon={<X className="w-3.5 h-3.5" />}
                >
                  Remove
                </Button>
              </div>
            )}
          </div>

          <div>
            <label className={labelCls}>Documents attached (optional)</label>
            <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
              <input
                ref={attachmentInputRef}
                id="email-attachments"
                type="file"
                multiple
                accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt,.zip,image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                onChange={(e) => {
                  const files = e.target.files;
                  if (files && files.length > 0) handleAttachmentUpload(files);
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => attachmentInputRef.current?.click()}
                disabled={uploadingAttachment || uploadingImage || busyAction !== null || attachments.length >= MAX_ATTACHMENTS}
                icon={<Paperclip className="w-4 h-4" />}
              >
                {uploadingAttachment ? 'Uploading…' : 'Attach documents'}
              </Button>
              <span className="text-[11px] text-slate-400">
                PDF, Word, Excel, PowerPoint, CSV, TXT, ZIP or an image. Up to {MAX_ATTACHMENTS} files, 5MB each.
                Each member gets a private copy of the file with their email.
              </span>
            </div>
            {attachments.length > 0 && (
              <div className="mt-2 space-y-1.5">
                {attachments.map((a, idx) => (
                  <div
                    key={`${a.filename}-${idx}`}
                    className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
                  >
                    <Paperclip className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                    <span className="text-[11px] text-slate-600 flex-1 truncate">
                      {a.filename}
                      {typeof a.size === 'number' && a.size > 0 ? ` (${Math.max(1, Math.round(a.size / 1024))} KB)` : ''}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                      icon={<X className="w-3.5 h-3.5" />}
                    >
                      Remove
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className={labelCls} htmlFor="email-batch">Batch size</label>
              <select
                id="email-batch"
                className={inputCls}
                value={batchSize}
                onChange={(e) => setBatchSize(Number(e.target.value))}
              >
                <option value={10}>10 emails per batch</option>
                <option value={25}>25 emails per batch</option>
                <option value={50}>50 emails per batch</option>
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="email-sample">Preview name</label>
              <input
                id="email-sample"
                className={inputCls}
                value={sampleName}
                onChange={(e) => setSampleName(e.target.value)}
                placeholder="Ex-Boy Sample Name"
              />
            </div>
            <div>
              <label className={labelCls} htmlFor="email-schedule">Schedule date &amp; time</label>
              <input
                id="email-schedule"
                type="datetime-local"
                className={inputCls}
                value={scheduleAt}
                onChange={(e) => setScheduleAt(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button
              variant="outline"
              size="sm"
              onClick={handlePreview}
              disabled={previewLoading || busyAction !== null}
              icon={<Eye className="w-4 h-4" />}
            >
              {previewLoading ? 'Building preview…' : 'Preview Email'}
            </Button>
            <Button
              variant="emerald"
              size="sm"
              onClick={handleSendNow}
              disabled={busyAction !== null || loading || memberCount === 0}
              icon={<Send className="w-4 h-4" />}
            >
              {busyAction === 'send' ? 'Sending…' : `Send Now to ${memberCount} Members`}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleSchedule}
              disabled={busyAction !== null || loading}
              icon={<Clock className="w-4 h-4" />}
            >
              {busyAction === 'schedule' ? 'Scheduling…' : 'Schedule Email'}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setScheduleAt(defaultScheduleValue())}
              disabled={busyAction !== null}
              icon={<Clock className="w-4 h-4" />}
            >
              Set time to 1 hour from now
            </Button>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3 space-y-2">
            <label className={labelCls} htmlFor="email-test-address">
              Send a single test email
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="email-test-address"
                type="email"
                className={inputCls}
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                placeholder="you@example.com"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleSendTest}
                disabled={busyAction !== null || uploadingImage}
                icon={<Send className="w-4 h-4" />}
              >
                {busyAction === 'test' ? 'Sending test…' : 'Send test email'}
              </Button>
            </div>
            <p className="text-[11px] text-slate-400">
              Sends this draft to one address only. No member gets it and it is not added to the history.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Campaign history */}
      <Card variant="glass">
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle>Email History</CardTitle>
              <CardDescription>Scheduled, sending, and completed emails to registered members.</CardDescription>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setLoading(true);
                loadCampaigns();
              }}
              icon={<RefreshCw className="w-4 h-4" />}
            >
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="p-8 text-center text-xs text-slate-400">Loading emails…</div>
          ) : campaigns.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400 bg-slate-50/50 rounded-2xl border border-dashed border-slate-200">
              No emails yet. Compose one above.
            </div>
          ) : (
            <div className="space-y-3">
              {campaigns.map((c) => {
                const done = c.cursor_index >= c.recipients_total && c.recipients_total > 0;
                const progress = c.recipients_total > 0 ? Math.min(100, Math.round((c.cursor_index / c.recipients_total) * 100)) : 0;
                return (
                  <div
                    key={c.id}
                    className="p-4 rounded-2xl border border-slate-200/80 bg-white flex flex-col gap-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          {statusBadge(c.status)}
                          <h4 className="font-bold text-sm text-slate-900 break-words">{c.subject}</h4>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1">
                          Created {new Date(c.created_at).toLocaleString('en-NG')}
                          {c.scheduled_for ? ` • Scheduled for ${new Date(c.scheduled_for).toLocaleString('en-NG')}` : ''}
                          {c.completed_at ? ` • Finished ${new Date(c.completed_at).toLocaleString('en-NG')}` : ''}
                          {Array.isArray(c.attachments) && c.attachments.length > 0
                            ? ` • ${c.attachments.length} attachment${c.attachments.length > 1 ? 's' : ''}`
                            : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {c.status === 'sending' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleContinue(c)}
                            disabled={busyAction !== null}
                            icon={<Play className="w-3.5 h-3.5" />}
                          >
                            {busyAction === `continue-${c.id}` ? 'Sending…' : 'Continue sending'}
                          </Button>
                        )}
                        {c.status !== 'sending' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(c)}
                            disabled={busyAction !== null}
                            className="text-rose-600 hover:text-rose-800 hover:bg-rose-100/50"
                            icon={<Trash2 className="w-4 h-4" />}
                          >
                            {c.status === 'scheduled' ? 'Cancel' : 'Delete'}
                          </Button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                        <span>
                          {c.cursor_index} of {c.recipients_total} processed
                          {c.sent_count > 0 ? ` • ${c.sent_count} sent` : ''}
                          {c.failed_count > 0 ? ` • ${c.failed_count} failed` : ''}
                        </span>
                        <span>{done ? 'Complete' : `${progress}%`}</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            c.status === 'failed' ? 'bg-rose-500' : 'bg-emerald-600'
                          }`}
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                      {c.last_error && (
                        <p className="text-[11px] text-rose-600 font-medium break-words">Last error: {c.last_error}</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Preview modal */}
      {previewHtml !== null && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-3xl max-h-[92vh] flex flex-col bg-white rounded-3xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 shrink-0">
              <div>
                <h3 className="text-base font-bold text-slate-900">Email Preview</h3>
                <p className="text-[11px] text-slate-500">
                  This is how the email looks. The name shown is a sample.
                </p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setPreviewHtml(null)} icon={<X className="w-4 h-4" />}>
                Close
              </Button>
            </div>
            <div className="flex-1 overflow-auto bg-slate-100 p-2">
              <iframe
                title="Email preview"
                srcDoc={previewHtml}
                sandbox=""
                className="w-full h-[70vh] bg-white rounded-xl border border-slate-200"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
