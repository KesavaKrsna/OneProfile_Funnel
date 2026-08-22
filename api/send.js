import { createEmailClient } from '../lib/email.mjs';
import { bearerToken } from '../lib/env.mjs';
import { createHandlers } from '../lib/handlers.mjs';

const handlers = createHandlers({
  emailClient: createEmailClient(),
  notifyEmail: process.env.NOTIFY_EMAIL,
  appSendSecret: process.env.APP_SEND_SECRET,
});

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }

  const result = await handlers.send({
    authToken: bearerToken(req.headers.authorization || req.headers['x-app-secret']),
    ...(req.body || {}),
  });
  res.status(result.status).json(result.body);
}
