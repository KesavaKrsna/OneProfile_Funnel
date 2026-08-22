import { timingSafeEqual } from 'node:crypto';
import {
  createEmailClient,
  isValidEmail,
  waitlistConfirmation,
  waitlistNotify,
} from './email.mjs';

export function secretsMatch(expected, provided) {
  if (!expected || !provided) return false;
  const a = Buffer.from(String(expected));
  const b = Buffer.from(String(provided));
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function createHandlers({
  emailClient = createEmailClient(),
  notifyEmail = process.env.NOTIFY_EMAIL,
  appSendSecret = process.env.APP_SEND_SECRET,
} = {}) {
  async function waitlist({ email } = {}) {
    const address = String(email || '').trim();
    if (!isValidEmail(address)) {
      return { status: 400, body: { error: 'Enter a valid email so we can send your profile invite.' } };
    }
    if (!emailClient.configured) {
      return { status: 503, body: { error: 'Email sending is not configured yet.' } };
    }

    const results = { confirmationId: null, notifyId: null };

    try {
      const confirmation = await emailClient.send(waitlistConfirmation({ email: address }));
      results.confirmationId = confirmation.id || null;
    } catch (error) {
      if (error.code === 'NOT_CONFIGURED') {
        return { status: 503, body: { error: 'Email sending is not configured yet.' } };
      }
      return {
        status: error.status && error.status < 500 ? error.status : 502,
        body: {
          error: 'We saved your interest, but the invite email could not be sent. Verify your Resend domain and try again.',
        },
      };
    }

    if (notifyEmail && isValidEmail(notifyEmail) && notifyEmail.toLowerCase() !== address.toLowerCase()) {
      try {
        const notify = await emailClient.send(waitlistNotify({ email: address, notifyEmail }));
        results.notifyId = notify.id || null;
      } catch {
        // Confirmation already went out; a notify failure should not fail the signup.
      }
    }

    return { status: 200, body: { ok: true, email: address, ...results } };
  }

  async function send({ authToken, to, subject, html, text, replyTo } = {}) {
    if (!appSendSecret) {
      return { status: 503, body: { error: 'APP_SEND_SECRET is not configured.' } };
    }
    if (!secretsMatch(appSendSecret, authToken)) {
      return { status: 401, body: { error: 'Invalid app send secret.' } };
    }
    if (!emailClient.configured) {
      return { status: 503, body: { error: 'Email sending is not configured yet.' } };
    }

    try {
      const sent = await emailClient.send({ to, subject, html, text, replyTo });
      return { status: 200, body: { ok: true, id: sent.id || null } };
    } catch (error) {
      return {
        status: error.status || 502,
        body: { error: error.message || 'Could not send email.' },
      };
    }
  }

  function health() {
    return {
      status: 200,
      body: {
        ok: true,
        resendConfigured: emailClient.configured,
        appSendConfigured: Boolean(appSendSecret),
      },
    };
  }

  return { waitlist, send, health };
}
