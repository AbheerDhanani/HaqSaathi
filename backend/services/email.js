// Email delivery via Resend or SendGrid. Errors are surfaced (never silently swallowed).
export const EMAIL_REGEX = /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[a-z]{2,}$/i;

export function normalizeEmail(value) {
  if (typeof value !== 'string') return null;
  // Strip "Name <a@b.com>" wrappers, quotes and whitespace that users paste in.
  const angle = value.match(/<([^>]+)>/);
  const raw = (angle ? angle[1] : value).trim().replace(/^["']|["']$/g, '').toLowerCase();
  return EMAIL_REGEX.test(raw) && raw.length <= 254 ? raw : null;
}

export function getEmailProvider() {
  const explicit = (process.env.EMAIL_PROVIDER || '').trim().toLowerCase();
  if (explicit === 'resend' || explicit === 'sendgrid' || explicit === 'console') return explicit;
  if (process.env.RESEND_API_KEY) return 'resend';
  if (process.env.SENDGRID_API_KEY) return 'sendgrid';
  return 'console';
}

export function isEmailConfigured() {
  const p = getEmailProvider();
  if (p === 'resend') return Boolean(process.env.RESEND_API_KEY);
  if (p === 'sendgrid') return Boolean(process.env.SENDGRID_API_KEY);
  return false;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function textToHtml(text) {
  return `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.55;color:#1f2933">${escapeHtml(text)
    .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>')
    .replace(/\n/g, '<br>')}</div>`;
}

/**
 * Sends one email. Returns { delivered, provider, id }.
 * delivered=false only in console mode (no provider configured). Provider errors throw with a readable message.
 */
export async function sendEmail({ to, subject, text }) {
  const recipient = normalizeEmail(to);
  if (!recipient) throw new Error(`Invalid recipient email address: "${String(to).slice(0, 80)}"`);

  const provider = getEmailProvider();
  const from = (process.env.EMAIL_FROM || 'Haq Saathi <onboarding@resend.dev>').trim();
  const html = textToHtml(text);

  if (provider === 'resend' && process.env.RESEND_API_KEY) {
    const res = await fetch(process.env.RESEND_API_URL || 'https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [recipient], subject, text, html }),
      signal: AbortSignal.timeout(15_000),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(`Resend rejected the email (HTTP ${res.status}): ${body.message || body.error || 'unknown error'}`);
    }
    return { delivered: true, provider, id: body.id || null };
  }

  if (provider === 'sendgrid' && process.env.SENDGRID_API_KEY) {
    const fromMatch = from.match(/^(.*)<([^>]+)>$/);
    const fromObj = fromMatch ? { email: fromMatch[2].trim(), name: fromMatch[1].trim() || undefined } : { email: from };
    const res = await fetch(process.env.SENDGRID_API_URL || 'https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.SENDGRID_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        personalizations: [{ to: [{ email: recipient }] }],
        from: fromObj,
        subject,
        content: [
          { type: 'text/plain', value: text },
          { type: 'text/html', value: html },
        ],
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      const detail = body?.errors?.map((e) => e.message).join('; ') || 'unknown error';
      throw new Error(`SendGrid rejected the email (HTTP ${res.status}): ${detail}`);
    }
    return { delivered: true, provider, id: res.headers.get('x-message-id') };
  }

  console.log(`[email] No email provider configured (set RESEND_API_KEY or SENDGRID_API_KEY). Would send "${subject}" -> ${recipient}`);
  return { delivered: false, provider: 'console', id: null };
}
