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
