import { createEmailClient } from '../lib/email.mjs';
import { createHandlers } from '../lib/handlers.mjs';

const handlers = createHandlers({
  emailClient: createEmailClient(),
  appSendSecret: process.env.APP_SEND_SECRET,
});

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  const result = handlers.health();
  res.status(result.status).json(result.body);
}
