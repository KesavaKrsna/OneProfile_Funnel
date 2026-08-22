const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL_LEN = 254;
const MAX_SUBJECT_LEN = 200;
const MAX_BODY_LEN = 100_000;

export function isValidEmail(value) {
  return typeof value === 'string'
    && value.length > 2
    && value.length <= MAX_EMAIL_LEN
    && EMAIL_RE.test(value.trim());
}

export function normalizeRecipients(to) {
  const list = Array.isArray(to) ? to : [to];
  const emails = list.map((item) => String(item || '').trim()).filter(Boolean);
  if (emails.length === 0 || emails.length > 50 || !emails.every(isValidEmail)) {
    return null;
  }
  return emails;
}

export function createEmailClient({
  apiKey = process.env.RESEND_API_KEY,
  from = process.env.RESEND_FROM || 'OneProfile <onboarding@resend.dev>',
  fetchImpl = globalThis.fetch,
} = {}) {
  async function send({ to, subject, html, text, replyTo } = {}) {
    if (!apiKey) {
      const error = new Error('Email sending is not configured');
      error.code = 'NOT_CONFIGURED';
      error.status = 503;
      throw error;
    }

    const recipients = normalizeRecipients(to);
    if (!recipients) {
      const error = new Error('A valid to address is required');
      error.code = 'VALIDATION';
      error.status = 400;
      throw error;
    }

    const cleanSubject = typeof subject === 'string' ? subject.trim() : '';
    if (!cleanSubject || cleanSubject.length > MAX_SUBJECT_LEN) {
      const error = new Error('A subject of 1–200 characters is required');
      error.code = 'VALIDATION';
      error.status = 400;
      throw error;
    }

    if (!html && !text) {
      const error = new Error('html or text is required');
      error.code = 'VALIDATION';
      error.status = 400;
      throw error;
    }
    if ((html && html.length > MAX_BODY_LEN) || (text && text.length > MAX_BODY_LEN)) {
      const error = new Error('Email body is too large');
      error.code = 'VALIDATION';
      error.status = 400;
      throw error;
    }

    const payload = {
      from,
      to: recipients,
      subject: cleanSubject,
    };
    if (html) payload.html = html;
    if (text) payload.text = text;
    if (replyTo && isValidEmail(replyTo)) payload.reply_to = replyTo;

    const response = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(data.message || 'Resend could not send this email');
      error.code = data.name || 'RESEND_ERROR';
      error.status = response.status;
      throw error;
    }
    return data;
  }

  return {
    send,
    configured: Boolean(apiKey),
    from,
  };
}

export function waitlistConfirmation({ email }) {
  return {
    to: email,
    subject: 'You are on the OneProfile list',
    text: [
      'Thanks for starting your OneProfile.',
      '',
      'We will send your profile invite to this address. No cost to consumers — your data, your consent, always revocable.',
      '',
      '— OneProfile',
    ].join('\n'),
    html: `<div style="font-family:Inter,Arial,sans-serif;background:#F6F2E9;padding:32px;color:#20201C;">
  <div style="max-width:480px;margin:0 auto;background:#fff;border:1px solid #D9D2C0;border-radius:14px;padding:28px;">
    <p style="font-family:Georgia,serif;font-size:22px;color:#0A2B2C;margin:0 0 12px;">You are on the list.</p>
    <p style="margin:0 0 16px;color:#5C594E;line-height:1.6;">Thanks for starting your OneProfile. We will send your profile invite to <strong>${escapeHtml(email)}</strong>.</p>
    <p style="margin:0;color:#5C594E;font-size:13px;">No cost to consumers. Your data, your consent, always revocable.</p>
  </div>
</div>`,
  };
}

export function waitlistNotify({ email, notifyEmail }) {
  return {
    to: notifyEmail,
    subject: `New OneProfile waitlist signup`,
    text: `New waitlist signup: ${email}`,
    html: `<p>New waitlist signup: <strong>${escapeHtml(email)}</strong></p>`,
  };
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
