import nodemailer from 'nodemailer';

const APP_ORIGIN = process.env.NEXT_PUBLIC_APP_URL?.trim() || 'https://cuzmify.com';
const LOGO_URL = `${APP_ORIGIN}/cuzmify-meta-icon-1024.png`;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function cleanEnv(value?: string): string {
  return (value || '').trim().replace(/^["']|["']$/g, '').trim();
}

function getSmtpConfig() {
  const user = cleanEnv(process.env.ZOHO_SMTP_USER) || cleanEnv(process.env.SMTP_USER);
  const pass = cleanEnv(process.env.ZOHO_SMTP_PASS) || cleanEnv(process.env.SMTP_PASS);
  const host = cleanEnv(process.env.ZOHO_SMTP_HOST) || cleanEnv(process.env.SMTP_HOST) || 'smtp.zoho.com';
  const port = Number(cleanEnv(process.env.ZOHO_SMTP_PORT) || cleanEnv(process.env.SMTP_PORT) || '465') || 465;
  const fromEmail = cleanEnv(process.env.ZOHO_FROM_EMAIL) || user || 'hello@cuzmify.com';
  return { user, pass, host, port, fromEmail };
}

export function isEmailConfigured(): boolean {
  const { user, pass } = getSmtpConfig();
  return Boolean(user && pass);
}

function renderBrandedEmailLayout(opts: {
  preheader: string;
  heading: string;
  bodyHtml: string;
  ctaLabel: string;
  ctaUrl: string;
  footerNote?: string;
}): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(opts.heading)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0F172A;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(opts.preheader)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#FFFFFF;border:1px solid #E2E8F0;border-radius:20px;overflow:hidden;">
          <tr>
            <td style="padding:28px 32px 20px;border-bottom:1px solid #F1F5F9;">
              <table role="presentation" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="vertical-align:middle;padding-right:12px;">
                    <img src="${LOGO_URL}" alt="Cuzmify" width="36" height="36" style="display:block;border-radius:10px;" />
                  </td>
                  <td style="vertical-align:middle;">
                    <div style="font-size:18px;font-weight:800;letter-spacing:-0.02em;color:#0F172A;">CUZMIFY</div>
                    <div style="font-size:10px;font-weight:700;letter-spacing:0.12em;color:#0D5771;text-transform:uppercase;">By Bram Intel</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 32px;">
              <h1 style="margin:0 0 14px;font-size:22px;line-height:1.3;font-weight:800;color:#0F172A;">
                ${escapeHtml(opts.heading)}
              </h1>
              <div style="font-size:15px;line-height:1.65;color:#334155;">
                ${opts.bodyHtml}
              </div>
              <div style="margin-top:26px;">
                <a href="${escapeHtml(opts.ctaUrl)}" style="display:inline-block;background-color:#0D5771;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:700;padding:13px 24px;border-radius:12px;">
                  ${escapeHtml(opts.ctaLabel)}
                </a>
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 32px;background-color:#F8FAFC;border-top:1px solid #F1F5F9;font-size:12px;line-height:1.6;color:#64748B;">
              ${opts.footerNote ? `<div style="margin-bottom:8px;">${escapeHtml(opts.footerNote)}</div>` : ''}
              <div>
                Need help? Reply to <a href="mailto:hello@cuzmify.com" style="color:#0D5771;font-weight:600;text-decoration:none;">hello@cuzmify.com</a> or visit <a href="${APP_ORIGIN}/support" style="color:#0D5771;font-weight:600;text-decoration:none;">cuzmify.com/support</a>.
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

async function sendMail(opts: { to: string; subject: string; html: string; text: string }): Promise<boolean> {
  const { user, pass, host, port, fromEmail } = getSmtpConfig();
  if (!user || !pass) {
    console.warn('[email] Skipping send — ZOHO_SMTP_USER or ZOHO_SMTP_PASS is not set.');
    return false;
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
  });

  try {
    const info = await transporter.sendMail({
      from: `"Cuzmify" <${fromEmail}>`,
      to: opts.to,
      subject: opts.subject,
      text: opts.text,
      html: opts.html,
    });
    console.info(`[email] Sent "${opts.subject}" to ${opts.to} via ${host}:${port} (id=${info.messageId})`);
    return true;
  } catch (err) {
    const e = err as { code?: string; responseCode?: number; response?: string; message?: string };
    console.error(
      `[email] Failed to send "${opts.subject}" to ${opts.to} via ${host}:${port}:`,
      e?.code || '',
      e?.responseCode || '',
      e?.response || e?.message || err
    );
    throw err;
  } finally {
    transporter.close();
  }
}

export async function sendWelcomeEmail(to: string, name?: string | null): Promise<boolean> {
  const displayName = escapeHtml(name?.trim() || to.split('@')[0] || 'there');
  const html = renderBrandedEmailLayout({
    preheader: 'Your Cuzmify Studio account is ready — launch your portfolio and WhatsApp booking site.',
    heading: `Welcome to Cuzmify, ${displayName}!`,
    bodyHtml: `
      <p style="margin:0 0 12px;">Your Cuzmify Studio workspace is ready. You can now:</p>
      <ul style="margin:0 0 12px;padding-left:20px;">
        <li style="margin-bottom:6px;">Switch between <strong>Editorial Atelier</strong>, <strong>Noir Showcase</strong>, and <strong>Modern Studio</strong> without losing your content.</li>
        <li style="margin-bottom:6px;">Add your service packages, Instagram portfolio media, and WhatsApp booking link.</li>
        <li>Publish live to your own <strong>.cuzmify.com</strong> subdomain in one click.</li>
      </ul>
    `,
    ctaLabel: 'Open Cuzmify Studio →',
    ctaUrl: `${APP_ORIGIN}/dashboard`,
    footerNote: 'You received this email because you created a Cuzmify account.',
  });

  const text = `Welcome to Cuzmify, ${name?.trim() || 'there'}!\n\nYour Cuzmify Studio workspace is ready. Open your dashboard at ${APP_ORIGIN}/dashboard to customize your template, add services, and publish live.`;

  return sendMail({
    to,
    subject: 'Welcome to Cuzmify Studio',
    html,
    text,
  });
}

export async function sendPasswordResetEmail(to: string, resetUrl: string): Promise<boolean> {
  const html = renderBrandedEmailLayout({
    preheader: 'Reset your Cuzmify Studio password (link expires in 30 minutes).',
    heading: 'Reset your Cuzmify password',
    bodyHtml: `
      <p style="margin:0 0 12px;">We received a request to reset the password for your Cuzmify account (<strong>${escapeHtml(to)}</strong>).</p>
      <p style="margin:0;">Click the button below to choose a new password. This link expires in <strong>30 minutes</strong>.</p>
    `,
    ctaLabel: 'Reset Password →',
    ctaUrl: resetUrl,
    footerNote: 'If you did not request a password reset, you can safely ignore this email.',
  });

  const text = `Reset your Cuzmify password:\n\n${resetUrl}\n\nThis link expires in 30 minutes. If you did not request this, ignore this email.`;

  return sendMail({
    to,
    subject: 'Reset your Cuzmify password',
    html,
    text,
  });
}

export interface EnquiryEmailPayload {
  ownerName?: string | null;
  businessName: string;
  clientName: string;
  clientPhone?: string | null;
  clientEmail?: string | null;
  serviceName?: string | null;
  eventDate?: string | null;
  location?: string | null;
  notes?: string | null;
  whatsappReplyUrl?: string | null;
}

export async function sendEnquiryNotificationEmail(
  to: string,
  payload: EnquiryEmailPayload
): Promise<boolean> {
  const rows: Array<[string, string]> = [
    ['Client', payload.clientName],
    ...(payload.serviceName ? ([['Service', payload.serviceName]] as [string, string][]) : []),
    ...(payload.eventDate ? ([['Preferred Date', payload.eventDate]] as [string, string][]) : []),
    ...(payload.location ? ([['Location', payload.location]] as [string, string][]) : []),
    ...(payload.clientPhone ? ([['Phone / WhatsApp', payload.clientPhone]] as [string, string][]) : []),
    ...(payload.clientEmail ? ([['Email', payload.clientEmail]] as [string, string][]) : []),
  ];

  const rowsHtml = rows
    .map(
      ([label, val]) => `
        <tr>
          <td style="padding:8px 12px;border-bottom:1px solid #F1F5F9;font-size:12px;font-weight:700;color:#64748B;width:140px;vertical-align:top;">${escapeHtml(label)}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #F1F5F9;font-size:14px;font-weight:600;color:#0F172A;">${escapeHtml(val)}</td>
        </tr>`
    )
    .join('');

  const notesBlock = payload.notes
    ? `<div style="margin-top:14px;padding:12px 14px;background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;font-size:14px;color:#334155;">
         <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#64748B;margin-bottom:4px;">Client Notes</div>
         ${escapeHtml(payload.notes)}
       </div>`
    : '';

  const dashboardUrl = `${APP_ORIGIN}/dashboard#enquiries`;
  const primaryUrl = payload.whatsappReplyUrl || dashboardUrl;
  const primaryLabel = payload.whatsappReplyUrl ? 'Reply on WhatsApp →' : 'Open Leads Inbox →';

  const html = renderBrandedEmailLayout({
    preheader: `New booking enquiry from ${payload.clientName}${payload.serviceName ? ` for ${payload.serviceName}` : ''}.`,
    heading: `New Booking Enquiry for ${payload.businessName}`,
    bodyHtml: `
      <p style="margin:0 0 14px;">Hi ${escapeHtml(payload.ownerName?.trim() || 'there')}, a visitor just submitted a booking request on your <strong>${escapeHtml(payload.businessName)}</strong> website:</p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #E2E8F0;border-radius:12px;overflow:hidden;border-collapse:separate;">
        ${rowsHtml}
      </table>
      ${notesBlock}
      ${
        payload.whatsappReplyUrl
          ? `<p style="margin:16px 0 0;font-size:13px;color:#64748B;">You can also track and update this lead anytime in your <a href="${escapeHtml(dashboardUrl)}" style="color:#0D5771;font-weight:600;text-decoration:none;">Cuzmify Leads Inbox</a>.</p>`
          : ''
      }
    `,
    ctaLabel: primaryLabel,
    ctaUrl: primaryUrl,
    footerNote: `Sent automatically by Cuzmify whenever a client enquires on ${payload.businessName}.`,
  });

  const textLines = [
    `New Booking Enquiry for ${payload.businessName}`,
    '',
    ...rows.map(([k, v]) => `${k}: ${v}`),
    ...(payload.notes ? [`Notes: ${payload.notes}`] : []),
    '',
    ...(payload.whatsappReplyUrl ? [`Reply on WhatsApp: ${payload.whatsappReplyUrl}`] : []),
    `Manage in Dashboard: ${dashboardUrl}`,
  ];

  return sendMail({
    to,
    subject: `New Booking Enquiry: ${payload.clientName} — ${payload.businessName}`,
    html,
    text: textLines.join('\n'),
  });
}

export async function sendProUpgradeEmail(
  to: string,
  opts: { ownerName?: string | null; siteName?: string | null; planLabel?: string }
): Promise<boolean> {
  const siteName = opts.siteName?.trim() || 'your Cuzmify website';
  const html = renderBrandedEmailLayout({
    preheader: 'Your Cuzmify Pro subscription is now active — custom domains and Pro features are unlocked.',
    heading: 'Welcome to Cuzmify Pro!',
    bodyHtml: `
      <p style="margin:0 0 12px;">Hi ${escapeHtml(opts.ownerName?.trim() || 'there')}, thank you for upgrading <strong>${escapeHtml(siteName)}</strong> to <strong>${escapeHtml(opts.planLabel || 'Cuzmify Pro')}</strong>.</p>
      <ul style="margin:0 0 12px;padding-left:20px;">
        <li style="margin-bottom:6px;">Connect your custom <strong>.com</strong> or <strong>.com.ng</strong> domain with automatic SSL.</li>
        <li style="margin-bottom:6px;">The "Built with Cuzmify" footer badge has been removed from your live site.</li>
        <li>Enjoy priority WhatsApp &amp; AI Studio upgrades across your workspace.</li>
      </ul>
    `,
    ctaLabel: 'Connect Your Custom Domain →',
    ctaUrl: `${APP_ORIGIN}/dashboard`,
    footerNote: 'Thank you for building your business with Cuzmify.',
  });

  const text = `Welcome to Cuzmify Pro!\n\nYour upgrade for ${siteName} is active. Connect your custom domain and manage your site at ${APP_ORIGIN}/dashboard.`;

  return sendMail({
    to,
    subject: 'Your Cuzmify Pro Subscription is Active',
    html,
    text,
  });
}

export interface PromoCampaignEmailPayload {
  recipientName?: string | null;
  subject: string;
  message: string;
  imageUrl?: string | null;
  ctaLabel?: string | null;
  ctaUrl?: string | null;
}

export async function sendPromotionalCampaignEmail(
  to: string,
  payload: PromoCampaignEmailPayload
): Promise<boolean> {
  const firstName = escapeHtml(payload.recipientName?.trim()?.split(' ')[0] || 'there');
  const paragraphsHtml = payload.message
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p style="margin:0 0 12px;">${escapeHtml(p).replace(/\n/g, '<br />')}</p>`)
    .join('');

  const bannerHtml =
    payload.imageUrl && /^https?:\/\//i.test(payload.imageUrl)
      ? `<div style="margin:0 0 18px;border-radius:14px;overflow:hidden;border:1px solid #E2E8F0;">
           <img src="${escapeHtml(payload.imageUrl)}" alt="${escapeHtml(payload.subject)}" style="display:block;width:100%;max-height:240px;object-fit:cover;" />
         </div>`
      : '';

  const resolvedUrl = payload.ctaUrl?.trim()
    ? payload.ctaUrl.startsWith('http')
      ? payload.ctaUrl
      : `${APP_ORIGIN}${payload.ctaUrl.startsWith('/') ? '' : '/'}${payload.ctaUrl}`
    : `${APP_ORIGIN}/dashboard`;

  const html = renderBrandedEmailLayout({
    preheader: payload.message.slice(0, 120),
    heading: payload.subject,
    bodyHtml: `
      ${bannerHtml}
      <p style="margin:0 0 12px;">Hi ${firstName},</p>
      ${paragraphsHtml || `<p style="margin:0;">${escapeHtml(payload.message)}</p>`}
    `,
    ctaLabel: payload.ctaLabel?.trim() || 'Open Cuzmify Studio →',
    ctaUrl: resolvedUrl,
    footerNote: 'You received this update as a registered Cuzmify creator.',
  });

  const text = `Hi ${payload.recipientName?.trim()?.split(' ')[0] || 'there'},\n\n${payload.message}\n\n${payload.ctaLabel?.trim() || 'Open Cuzmify'}: ${resolvedUrl}`;

  return sendMail({
    to,
    subject: payload.subject,
    html,
    text,
  });
}
