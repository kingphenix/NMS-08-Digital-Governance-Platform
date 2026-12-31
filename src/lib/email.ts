/**
 * Server-side email delivery service for NMS 08 Digital Governance Platform.
 * Sends through Resend (https://api.resend.com/emails). When RESEND_API_KEY is
 * not set, the message is logged to the server console instead of delivered.
 */

export interface EmailSendResult {
  success: boolean;
  messageId?: string;
  error?: string;
  devUrl?: string;
}

interface EmailShellOptions {
  preheader: string;
  badge: string;
  title: string;
  subtitle?: string;
  bodyHtml: string;
}

function escapeHtml(value?: string | null): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getAppUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || 'https://www.nms-08-digital-governance-platform.com.ng').replace(/\/+$/, '');
}

/** Logo is served from /public so email clients can load it by absolute URL. */
function getLogoUrl(): string {
  return `${getAppUrl()}/nms08-email-logo.png`;
}

/**
 * On Resend's free plan the sender must be onboarding@resend.dev until a domain
 * is verified. Set EMAIL_FROM (e.g. "NMS 08 <noreply@nms08alumni.org>") once the
 * domain is verified in Resend.
 */
function getFromAddress(): string {
  const defaultFrom = 'NMS 08 Alumni Association <onboarding@resend.dev>';
  // Env values can arrive wrapped in quotes or with line breaks (e.g. from a dashboard).
  const raw = String(process.env.EMAIL_FROM || '')
    .replace(/[\r\n]+/g, ' ')
    .trim()
    .replace(/^["']+/, '')
    .replace(/["']+$/, '')
    .trim();
  if (!raw) return defaultFrom;
  const emailOnly = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
  const named = /^[^<>]+<[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+>$/;
  if (emailOnly.test(raw) || named.test(raw)) return raw;
  console.warn('[email] EMAIL_FROM has an invalid format. Falling back to the default sender.');
  return defaultFrom;
}

function renderEmailShell({ preheader, badge, title, subtitle, bodyHtml }: EmailShellOptions): string {
  const appUrl = getAppUrl();
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b;">
  <div style="display: none; max-height: 0; overflow: hidden; opacity: 0;">${escapeHtml(preheader)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #f1f5f9; padding: 40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 600px; background-color: #ffffff; border-radius: 24px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 18px 40px -12px rgba(15, 23, 42, 0.12);">

          <!-- Header -->
          <tr>
            <td style="background-color: #064e3b; background-image: linear-gradient(135deg, #064e3b 0%, #047857 60%, #0f766e 100%); padding: 36px 32px 32px 32px; text-align: center;">
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 0 auto 16px auto;">
                <tr>
                  <td style="background-color: #ffffff; border-radius: 20px; padding: 10px 14px; box-shadow: 0 8px 20px rgba(0, 0, 0, 0.18);">
                    <img src="${getLogoUrl()}" alt="NMS 08" width="64" height="64" style="display: block; width: 64px; height: 64px; border: 0;" />
                  </td>
                </tr>
              </table>
              <div style="display: inline-block; padding: 5px 14px; background-color: rgba(255, 255, 255, 0.14); border-radius: 9999px; font-size: 10px; font-weight: 700; color: #a7f3d0; text-transform: uppercase; letter-spacing: 0.12em; margin-bottom: 10px;">
                ${escapeHtml(badge)}
              </div>
              <h1 style="margin: 0; color: #ffffff; font-size: 25px; line-height: 1.25; font-weight: 800; letter-spacing: -0.02em;">
                ${escapeHtml(title)}
              </h1>
              ${subtitle ? `<p style="margin: 8px 0 0 0; color: #a7f3d0; font-size: 13px; font-weight: 600;">${escapeHtml(subtitle)}</p>` : ''}
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding: 36px 34px;">
              ${bodyHtml}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #f8fafc; padding: 22px 32px; text-align: center; border-top: 1px solid #e2e8f0;">
              <p style="margin: 0; color: #64748b; font-size: 11px; line-height: 1.6;">
                &copy; ${new Date().getFullYear()} Nigerian Military School Zaria &middot; Class of 2008 Alumni Association. All rights reserved.
              </p>
              <p style="margin: 4px 0 0 0; color: #94a3b8; font-size: 10px;">
                Brotherhood &bull; Discipline &bull; Digital Governance
              </p>
              <p style="margin: 8px 0 0 0;">
                <a href="${appUrl}" target="_blank" style="color: #047857; font-size: 11px; font-weight: 600; text-decoration: none;">Visit the Alumni Portal</a>
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

interface ResendAttachment {
  filename: string;
  content: string;
}

async function dispatchViaResend({
  to,
  subject,
  html,
  logLabel,
  attachments,
}: {
  to: string;
  subject: string;
  html: string;
  logLabel: string;
  attachments?: ResendAttachment[];
}): Promise<EmailSendResult> {
  const resendApiKey = process.env.RESEND_API_KEY;

  if (!resendApiKey) {
    // Fallback: no API key configured — log only.
    return { success: true };
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: getFromAddress(),
        to: [to],
        subject,
        html,
        ...(attachments && attachments.length > 0 ? { attachments } : {}),
      }),
    });

    if (!response.ok) {
      const errJson = (await response.json().catch(() => null)) as { message?: string } | null;
      console.warn(`[Resend ${logLabel} Error]:`, errJson || response.statusText);
      return {
        success: false,
        error: errJson?.message || `Failed to dispatch email via Resend`,
      };
    }

    const resData = (await response.json()) as { id?: string };
    return { success: true, messageId: resData?.id };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Network error';
    console.warn(`[${logLabel} Email Network Error]:`, message);
    return { success: false, error: message };
  }
}

// ─── Password Reset Email ────────────────────────────────────────────────────

interface SendPasswordResetParams {
  to: string;
  fullName: string;
  nmsNumber: string;
  resetUrl: string;
}

export async function sendPasswordResetEmail({
  to,
  fullName,
  nmsNumber,
  resetUrl,
}: SendPasswordResetParams): Promise<EmailSendResult> {
  const isDev = process.env.NODE_ENV !== 'production';
  const subject = 'Reset Your NMS 08 Portal Password';
  const safeName = escapeHtml(fullName || 'Member');
  const safeNms = escapeHtml(nmsNumber);

  const bodyHtml = `
    <h2 style="margin: 0 0 12px 0; color: #0f172a; font-size: 19px; font-weight: 700;">
      Password Reset Request
    </h2>
    <p style="margin: 0 0 16px 0; color: #475569; font-size: 14px; line-height: 1.6;">
      Dear Ex-Boy <strong>${safeName}</strong> (<span style="color: #047857; font-weight: 600;">${safeNms}</span>),
    </p>
    <p style="margin: 0 0 24px 0; color: #475569; font-size: 14px; line-height: 1.6;">
      We received a request to reset the password for your NMS 08 Digital Governance Portal account. Click the button below to choose a new password:
    </p>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 28px 0;">
      <tr>
        <td align="center">
          <a href="${resetUrl}" target="_blank" style="display: inline-block; background-color: #047857; background-image: linear-gradient(135deg, #059669 0%, #047857 100%); color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 700; padding: 14px 32px; border-radius: 12px; box-shadow: 0 4px 12px rgba(4, 120, 87, 0.35);">
            Reset My Password
          </a>
        </td>
      </tr>
    </table>

    <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 12px; padding: 14px 16px; margin: 24px 0;">
      <p style="margin: 0; color: #166534; font-size: 12px; line-height: 1.5;">
        <strong>Security Note:</strong> This link is unique to your account and will expire in <strong>60 minutes</strong>. Once used, it will be automatically invalidated.
      </p>
    </div>

    <p style="margin: 24px 0 6px 0; color: #64748b; font-size: 12px;">
      If the button above does not work, copy and paste this URL into your browser:
    </p>
    <p style="margin: 0 0 24px 0; word-break: break-all; font-size: 11px; color: #047857;">
      <a href="${resetUrl}" style="color: #047857; text-decoration: underline;">${resetUrl}</a>
    </p>

    <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;" />

    <p style="margin: 0; color: #94a3b8; font-size: 12px; line-height: 1.5;">
      If you did not request this password reset, you can safely ignore this email. Your existing password will remain secure and unchanged.
    </p>
  `;

  const html = renderEmailShell({
    preheader: 'Reset your NMS 08 portal password. This link expires in 60 minutes.',
    badge: 'Official Member Portal',
    title: 'Nigerian Military School Zaria',
    subtitle: 'Class of 2008 Alumni Association',
    bodyHtml,
  });

  console.log('====================================================');
  console.log('[PASSWORD RESET DISPATCH]');
  console.log(`To: ${fullName} <${to}>`);
  console.log(`NMS Number: ${nmsNumber}`);
  console.log(`Reset URL: ${resetUrl}`);
  console.log('Expires in 60 minutes');
  console.log('====================================================');

  const result = await dispatchViaResend({
    to,
    subject,
    html,
    logLabel: 'Password Reset',
  });

  return isDev ? { ...result, devUrl: resetUrl } : result;
}

// ─── Birthday Email ───────────────────────────────────────────────────────────

interface SendBirthdayEmailParams {
  to: string;
  fullName: string;
  nmsNumber?: string;
  company?: string;
}

export async function sendBirthdayEmail({
  to,
  fullName,
  nmsNumber,
  company,
}: SendBirthdayEmailParams): Promise<EmailSendResult> {
  const appUrl = getAppUrl();
  const first = firstNameOf(fullName);
  const subject = first
    ? `🎂 Happy Birthday, Ex-Boy ${first}!`
    : '🎂 Happy Birthday from the NMS 08 Brotherhood';
  const safeName = escapeHtml(fullName || 'Brother');
  const safeNms = nmsNumber ? escapeHtml(nmsNumber) : '';
  const safeCompany = company ? escapeHtml(company) : '';

  const bodyHtml = `
    <p style="margin: 0 0 16px 0; color: #475569; font-size: 15px; line-height: 1.7;">
      Dear Ex-Boy <strong style="color: #0f172a;">${safeName}</strong>${safeNms ? ` (<span style="color: #047857; font-weight: 600;">${safeNms}</span>)` : ''},
    </p>
    <p style="margin: 0 0 18px 0; color: #475569; font-size: 15px; line-height: 1.75;">
      The brotherhood of <strong style="color: #0f172a;">NMS 08</strong> is wishing you a happy birthday. Today, your brothers across the world join together to celebrate you.
    </p>
    <p style="margin: 0 0 18px 0; color: #475569; font-size: 14px; line-height: 1.75;">
      The bond we formed at Nigerian Military School Zaria has carried us far. It is a bond of discipline, loyalty and true brotherhood. On your special day, we give thanks for your life and for all that you have become.
    </p>

    <div style="background-color: #f0fdf4; background-image: linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%); border: 1px solid #86efac; border-radius: 18px; padding: 24px; margin: 26px 0; text-align: center;">
      <div style="font-size: 34px; line-height: 1; margin-bottom: 8px;">🎂</div>
      <p style="margin: 0; font-size: 19px; color: #047857; font-weight: 800; letter-spacing: -0.01em;">
        Happy Birthday, Ex-Boy ${safeName}!
      </p>
      <p style="margin: 8px 0 0 0; color: #166534; font-size: 12px; font-weight: 600; letter-spacing: 0.04em;">
        Many happy returns of the day
      </p>
    </div>

    <p style="margin: 0 0 18px 0; color: #475569; font-size: 14px; line-height: 1.75;">
      We wish you sound health, long life, peace and greater heights in all your endeavours${safeCompany ? ` at <strong style="color: #0f172a;">${safeCompany}</strong>` : ''}. May the years ahead bring you joy and honour.
    </p>
    <p style="margin: 0 0 8px 0; color: #475569; font-size: 14px; line-height: 1.7;">
      Stay close to your brothers on the alumni portal:
    </p>

    <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 18px 0 6px 0;">
      <tr>
        <td align="left">
          <a href="${appUrl}" target="_blank" style="display: inline-block; background-color: #047857; background-image: linear-gradient(135deg, #059669 0%, #047857 100%); color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 700; padding: 14px 30px; border-radius: 12px; box-shadow: 0 4px 12px rgba(4, 120, 87, 0.3);">
            Visit Alumni Portal →
          </a>
        </td>
      </tr>
    </table>

    <p style="margin: 22px 0 0 0; color: #64748b; font-size: 13px; line-height: 1.6;">
      Once again, happy birthday from all of us. <strong style="color: #0f172a;">One Set. One Vision. Lasting Legacy.</strong>
    </p>
  `;

  const html = renderEmailShell({
    preheader: `The brotherhood of NMS 08 wishes you a happy birthday, Ex-Boy ${fullName}.`,
    badge: 'NMS Class of 2008',
    title: 'Happy Birthday!',
    subtitle: 'The Brotherhood of NMS 08 Celebrates You',
    bodyHtml,
  });

  console.log('====================================================');
  console.log('[BIRTHDAY EMAIL DISPATCH]');
  console.log(`To: ${fullName} <${to}>`);
  console.log(`NMS Number: ${nmsNumber || 'N/A'}`);
  console.log('====================================================');

  return dispatchViaResend({
    to,
    subject,
    html,
    logLabel: 'Birthday',
  });
}

// ─── Dues Reminder Email ──────────────────────────────────────────────────────

interface SendDuesReminderParams {
  to: string;
  fullName: string;
  nmsNumber?: string;
  amountOutstanding: number;
  monthlyDues: number;
  annualDiscount: number;
}

function formatNaira(amount: number): string {
  return `₦${Math.max(0, Math.round(amount)).toLocaleString('en-NG')}`;
}

/** First name of a member, used to make automated emails personal. */
function firstNameOf(fullName?: string | null): string {
  const clean = String(fullName || '').trim();
  if (!clean) return '';
  return clean.split(/\s+/)[0];
}

export async function sendDuesReminderEmail({
  to,
  fullName,
  nmsNumber,
  amountOutstanding,
  monthlyDues,
  annualDiscount,
}: SendDuesReminderParams): Promise<EmailSendResult> {
  const appUrl = getAppUrl();
  const payUrl = `${appUrl}/dashboard`;
  const first = firstNameOf(fullName);
  const subject = first
    ? `${first}, a gentle reminder about your NMS 08 alumni dues`
    : 'A Gentle Reminder: Your NMS 08 Alumni Dues';
  const safeName = escapeHtml(fullName || 'Brother');
  const safeNms = nmsNumber ? escapeHtml(nmsNumber) : '';

  const bodyHtml = `
    <p style="margin: 0 0 16px 0; color: #475569; font-size: 15px; line-height: 1.7;">
      Dear Ex-Boy <strong style="color: #0f172a;">${safeName}</strong>${safeNms ? ` (<span style="color: #047857; font-weight: 600;">${safeNms}</span>)` : ''},
    </p>
    <p style="margin: 0 0 16px 0; color: #475569; font-size: 15px; line-height: 1.75;">
      Warm greetings from your brothers in the <strong style="color: #0f172a;">NMS 08</strong> family.
    </p>
    <p style="margin: 0 0 16px 0; color: #475569; font-size: 14px; line-height: 1.75;">
      We write with respect and brotherly affection to remind you of your monthly alumni dues. This notice is not a demand. It is a simple request from one brother to another.
    </p>
    <p style="margin: 0 0 16px 0; color: #475569; font-size: 14px; line-height: 1.75;">
      Our dues keep our brotherhood strong. They support the welfare of our members, help us stand with brothers in times of joy and loss, and keep the programmes of our set alive.
    </p>

    <div style="background-color: #f0fdf4; background-image: linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%); border: 1px solid #86efac; border-radius: 18px; padding: 22px 24px; margin: 26px 0;">
      <p style="margin: 0 0 6px 0; color: #166534; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em;">
        Your Dues Summary
      </p>
      <p style="margin: 0; color: #047857; font-size: 28px; font-weight: 800; letter-spacing: -0.02em; line-height: 1.2;">
        ${formatNaira(amountOutstanding)}
      </p>
      <p style="margin: 6px 0 0 0; color: #166534; font-size: 12px; line-height: 1.6;">
        Outstanding balance so far this cycle<br />
        Monthly dues: <strong>${formatNaira(monthlyDues)}</strong> &middot; Full year settlement: <strong>${formatNaira(annualDiscount)}</strong>
      </p>
    </div>

    <p style="margin: 0 0 8px 0; color: #475569; font-size: 14px; line-height: 1.7;">
      You can settle your dues in a minute on the member portal:
    </p>

    <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 18px 0 6px 0;">
      <tr>
        <td align="left">
          <a href="${payUrl}" target="_blank" style="display: inline-block; background-color: #047857; background-image: linear-gradient(135deg, #059669 0%, #047857 100%); color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 700; padding: 14px 30px; border-radius: 12px; box-shadow: 0 4px 12px rgba(4, 120, 87, 0.3);">
            Pay My Dues →
          </a>
        </td>
      </tr>
    </table>

    <p style="margin: 22px 0 0 0; color: #64748b; font-size: 13px; line-height: 1.7;">
      If you have already paid this month, we thank you. Please ignore this reminder and accept our gratitude.
    </p>
    <p style="margin: 14px 0 0 0; color: #475569; font-size: 14px; line-height: 1.7;">
      Thank you for keeping the NMS 08 brotherhood alive.<br />
      <strong style="color: #0f172a;">One Set. One Vision. Lasting Legacy.</strong>
    </p>
  `;

  const html = renderEmailShell({
    preheader: `A respectful reminder from the NMS 08 brotherhood about your alumni dues. Outstanding: ${formatNaira(amountOutstanding)}.`,
    badge: 'NMS 08 Alumni Dues',
    title: 'A Brotherly Reminder',
    subtitle: 'Keeping the Brotherhood Strong',
    bodyHtml,
  });

  console.log('====================================================');
  console.log('[DUES REMINDER EMAIL DISPATCH]');
  console.log(`To: ${fullName} <${to}>`);
  console.log(`NMS Number: ${nmsNumber || 'N/A'}`);
  console.log(`Outstanding: ${formatNaira(amountOutstanding)}`);
  console.log('====================================================');

  return dispatchViaResend({
    to,
    subject,
    html,
    logLabel: 'Dues Reminder',
  });
}

// ─── Happy New Month Email ────────────────────────────────────────────────────

interface SendNewMonthParams {
  to: string;
  fullName: string;
  nmsNumber?: string;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export async function sendNewMonthEmail({
  to,
  fullName,
  nmsNumber,
}: SendNewMonthParams): Promise<EmailSendResult> {
  const appUrl = getAppUrl();
  const first = firstNameOf(fullName);
  const monthName = MONTH_NAMES[new Date().getMonth()] || '';
  const subject = first
    ? `Happy New Month, Ex-Boy ${first}!`
    : 'Happy New Month from the NMS 08 Brotherhood';
  const safeName = escapeHtml(fullName || 'Brother');
  const safeNms = nmsNumber ? escapeHtml(nmsNumber) : '';
  const safeMonth = escapeHtml(monthName);

  const bodyHtml = `
    <p style="margin: 0 0 16px 0; color: #475569; font-size: 15px; line-height: 1.7;">
      Dear Ex-Boy <strong style="color: #0f172a;">${safeName}</strong>${safeNms ? ` (<span style="color: #047857; font-weight: 600;">${safeNms}</span>)` : ''},
    </p>
    <p style="margin: 0 0 18px 0; color: #475569; font-size: 15px; line-height: 1.75;">
      Happy New Month from your brothers in the <strong style="color: #0f172a;">NMS 08</strong> family. As we step into <strong style="color: #0f172a;">${safeMonth}</strong>, we thank God for your life and for the bond that keeps us together.
    </p>

    <div style="background-color: #f0fdf4; background-image: linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%); border: 1px solid #86efac; border-radius: 18px; padding: 24px; margin: 26px 0; text-align: center;">
      <div style="font-size: 32px; line-height: 1; margin-bottom: 8px;">🎉</div>
      <p style="margin: 0; font-size: 19px; color: #047857; font-weight: 800; letter-spacing: -0.01em;">
        Happy New Month, Ex-Boy ${safeName}!
      </p>
      <p style="margin: 8px 0 0 0; color: #166534; font-size: 12px; font-weight: 600; letter-spacing: 0.04em;">
        ${safeMonth} &middot; One Set. One Vision. Lasting Legacy.
      </p>
    </div>

    <p style="margin: 0 0 18px 0; color: #475569; font-size: 14px; line-height: 1.75;">
      May this month bring you good health, peace, favour and greater success in all that you do. Continue to carry the discipline and honour of Nigerian Military School Zaria wherever you go.
    </p>
    <p style="margin: 0 0 8px 0; color: #475569; font-size: 14px; line-height: 1.7;">
      Stay close to your brothers on the alumni portal:
    </p>

    <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 18px 0 6px 0;">
      <tr>
        <td align="left">
          <a href="${appUrl}" target="_blank" style="display: inline-block; background-color: #047857; background-image: linear-gradient(135deg, #059669 0%, #047857 100%); color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 700; padding: 14px 30px; border-radius: 12px; box-shadow: 0 4px 12px rgba(4, 120, 87, 0.3);">
            Visit Alumni Portal →
          </a>
        </td>
      </tr>
    </table>

    <p style="margin: 22px 0 0 0; color: #64748b; font-size: 13px; line-height: 1.6;">
      Your brothers are wishing you a blessed month.<br />
      <strong style="color: #0f172a;">One Set. One Vision. Lasting Legacy.</strong>
    </p>
  `;

  const html = renderEmailShell({
    preheader: `Happy New Month, Ex-Boy ${fullName}. The NMS 08 brotherhood wishes you a blessed ${monthName}.`,
    badge: 'NMS Class of 2008',
    title: 'Happy New Month!',
    subtitle: 'From the Brotherhood of NMS 08',
    bodyHtml,
  });

  console.log('====================================================');
  console.log('[NEW MONTH EMAIL DISPATCH]');
  console.log(`To: ${fullName} <${to}>`);
  console.log(`NMS Number: ${nmsNumber || 'N/A'}`);
  console.log('====================================================');

  return dispatchViaResend({
    to,
    subject,
    html,
    logLabel: 'New Month',
  });
}

// ─── Admin Broadcast Email ────────────────────────────────────────────────────

export interface EmailAttachmentRef {
  url: string;
  filename: string;
}

/** Largest document we will attach to one email. */
const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;

function cleanAttachmentName(name?: string | null): string {
  const cleaned = String(name || 'attachment')
    .replace(/[\\/:*?"<>|\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
  return cleaned || 'attachment';
}

/**
 * Loads each attached document and turns it into the base64 form Resend needs.
 * Accepts an uploaded data URL (local dev) or a stored https link.
 */
async function resolveAttachments(
  attachments?: EmailAttachmentRef[] | null
): Promise<{ ok: true; list: ResendAttachment[] } | { ok: false; error: string }> {
  const list: ResendAttachment[] = [];
  for (const item of attachments || []) {
    const url = String(item?.url || '').trim();
    const filename = cleanAttachmentName(item?.filename);
    if (!url) return { ok: false, error: `Attachment "${filename}" has no file link.` };
    try {
      if (/^data:[^;]+;base64,/i.test(url)) {
        const base64 = url.slice(url.indexOf(',') + 1);
        const size = Buffer.from(base64, 'base64').length;
        if (size > MAX_ATTACHMENT_BYTES) {
          return { ok: false, error: `Attachment "${filename}" is too large.` };
        }
        list.push({ filename, content: base64 });
      } else if (/^https?:\/\//i.test(url)) {
        const response = await fetch(url);
        if (!response.ok) {
          return { ok: false, error: `Could not load attachment "${filename}".` };
        }
        const buffer = Buffer.from(await response.arrayBuffer());
        if (buffer.length > MAX_ATTACHMENT_BYTES) {
          return { ok: false, error: `Attachment "${filename}" is too large.` };
        }
        list.push({ filename, content: buffer.toString('base64') });
      } else {
        return { ok: false, error: `Attachment "${filename}" has an invalid link.` };
      }
    } catch {
      return { ok: false, error: `Could not load attachment "${filename}".` };
    }
  }
  return { ok: true, list };
}

export interface BroadcastEmailContent {
  subject: string;
  heading: string;
  body: string;
  imageUrl?: string | null;
  attachments?: EmailAttachmentRef[] | null;
}

function renderBroadcastBody(body: string): string {
  return String(body || '')
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map(
      (block) =>
        `<p style="margin: 0 0 16px 0; color: #475569; font-size: 15px; line-height: 1.75; white-space: pre-wrap;">${escapeHtml(block)}</p>`
    )
    .join('\n');
}

/** Builds the full HTML for one admin broadcast email, personalised for one member. */
export function renderBroadcastEmailHtml({
  toName,
  subject,
  heading,
  body,
  imageUrl,
}: BroadcastEmailContent & { toName?: string }): string {
  const appUrl = getAppUrl();
  const safeName = escapeHtml(toName || 'Ex-Boy');
  const safeImageUrl = String(imageUrl || '').trim();
  const imageBlock = /^(https?:\/\/|data:image\/)/i.test(safeImageUrl)
    ? `
    <div style="margin: 0 0 22px 0; text-align: center;">
      <img src="${escapeHtml(safeImageUrl)}" alt="${escapeHtml(heading)}" style="display: block; width: 100%; max-width: 532px; height: auto; border: 0; border-radius: 14px; margin: 0 auto;" />
    </div>`
    : '';

  const bodyHtml = `
    ${imageBlock}
    <p style="margin: 0 0 16px 0; color: #475569; font-size: 15px; line-height: 1.7;">
      Dear Ex-Boy <strong style="color: #0f172a;">${safeName}</strong>,
    </p>
    ${renderBroadcastBody(body)}
    <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 22px 0 6px 0;">
      <tr>
        <td align="left">
          <a href="${appUrl}" target="_blank" style="display: inline-block; background-color: #047857; background-image: linear-gradient(135deg, #059669 0%, #047857 100%); color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 700; padding: 14px 30px; border-radius: 12px; box-shadow: 0 4px 12px rgba(4, 120, 87, 0.3);">
            Visit Alumni Portal →
          </a>
        </td>
      </tr>
    </table>
    <p style="margin: 22px 0 0 0; color: #64748b; font-size: 13px; line-height: 1.6;">
      <strong style="color: #0f172a;">One Set. One Vision. Lasting Legacy.</strong>
    </p>
  `;

  return renderEmailShell({
    preheader: subject,
    badge: 'NMS 08 Official Notice',
    title: heading,
    subtitle: 'NMS 08 Alumni Association',
    bodyHtml,
  });
}

/**
 * Sends the broadcast draft to one single address (a test email).
 */
export async function sendBroadcastEmailToAddress(
  to: { email: string; full_name?: string | null },
  content: BroadcastEmailContent
): Promise<EmailSendResult> {
  const resolved = await resolveAttachments(content.attachments);
  if (!resolved.ok) return { success: false, error: resolved.error };
  const html = renderBroadcastEmailHtml({
    toName: to.full_name || undefined,
    subject: content.subject,
    heading: content.heading,
    body: content.body,
    imageUrl: content.imageUrl,
  });
  return dispatchViaResend({
    to: to.email,
    subject: content.subject,
    html,
    logLabel: 'Test Broadcast',
    attachments: resolved.list,
  });
}

/**
 * Sends one private email per recipient through Resend's batch endpoint.
 * Each message has exactly one recipient, so no member sees another's address.
 */
export async function sendBroadcastEmailBatch(
  recipients: Array<{ email: string; full_name?: string | null }>,
  content: BroadcastEmailContent
): Promise<{ sent: number; failed: number; errors: string[] }> {
  const resendApiKey = process.env.RESEND_API_KEY;
  if (!resendApiKey) {
    return {
      sent: 0,
      failed: recipients.length,
      errors: ['Email service is not configured (RESEND_API_KEY is missing).'],
    };
  }

  let sent = 0;
  let failed = 0;
  const errors: string[] = [];

  const resolved = await resolveAttachments(content.attachments);
  if (!resolved.ok) {
    return { sent: 0, failed: recipients.length, errors: [resolved.error] };
  }
  const attachments = resolved.list;

  // Resend accepts up to 100 messages per batch call.
  for (let i = 0; i < recipients.length; i += 100) {
    const chunk = recipients.slice(i, i + 100);
    const payload = chunk.map((r) => ({
      from: getFromAddress(),
      to: [r.email],
      subject: content.subject,
      html: renderBroadcastEmailHtml({
        toName: r.full_name || undefined,
        subject: content.subject,
        heading: content.heading,
        body: content.body,
        imageUrl: content.imageUrl,
      }),
      ...(attachments.length > 0 ? { attachments } : {}),
    }));

    try {
      const response = await fetch('https://api.resend.com/emails/batch', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errJson = (await response.json().catch(() => null)) as { message?: string } | null;
        const message = errJson?.message || `Resend batch failed (HTTP ${response.status})`;
        console.warn('[Resend Broadcast Batch Error]:', message);
        failed += chunk.length;
        if (!errors.includes(message)) errors.push(message);
      } else {
        sent += chunk.length;
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Network error';
      failed += chunk.length;
      if (!errors.includes(message)) errors.push(message);
    }
  }

  return { sent, failed, errors };
}
