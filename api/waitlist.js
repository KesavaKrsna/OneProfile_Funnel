import { createEmailClient } from '../lib/email.mjs';
import { createHandlers } from '../lib/handlers.mjs';

const handlers = createHandlers({
  emailClient: createEmailClient(),
  notifyEmail: process.env.NOTIFY_EMAIL,
  appSendSecret: process.env.APP_SEND_SECRET,
});

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }

  const result = await handlers.waitlist(req.body || {});
  res.status(result.status).json(result.body);
}
