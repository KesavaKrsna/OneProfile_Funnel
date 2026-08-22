import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createServer } from '../server.mjs';

function listen(server) {
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve(`http://127.0.0.1:${port}`);
    });
  });
}

describe('http server', () => {
  it('serves the landing page and health check', async () => {
    const server = createServer({
      skipEnv: true,
      emailClient: { configured: false, send: async () => ({}) },
      appSendSecret: '',
    });
    const base = await listen(server);
    try {
      const page = await fetch(base + '/');
      const html = await page.text();
      assert.equal(page.status, 200);
      assert.match(html, /OneProfile/);

      const health = await fetch(base + '/api/health');
      const body = await health.json();
      assert.equal(health.status, 200);
      assert.equal(body.resendConfigured, false);
    } finally {
      server.close();
    }
  });

  it('does not accept /api/send without a secret', async () => {
    const server = createServer({
      skipEnv: true,
      emailClient: { configured: true, send: async () => ({ id: 'x' }) },
      appSendSecret: 'only-on-the-server',
    });
    const base = await listen(server);
    try {
      const response = await fetch(base + '/api/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: 'a@b.co', subject: 'Hi', text: 'Hello' }),
      });
      assert.equal(response.status, 401);
    } finally {
      server.close();
    }
  });
});
