import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createHandlers, secretsMatch } from '../lib/handlers.mjs';

function mockClient(sendImpl) {
  return {
    configured: true,
    send: sendImpl,
  };
}

describe('secretsMatch', () => {
  it('compares secrets in constant time when lengths match', () => {
    assert.equal(secretsMatch('abc123', 'abc123'), true);
    assert.equal(secretsMatch('abc123', 'abc124'), false);
    assert.equal(secretsMatch('abc123', ''), false);
  });
});

describe('waitlist', () => {
  it('rejects invalid email', async () => {
    const handlers = createHandlers({ emailClient: mockClient(async () => ({ id: 'x' })) });
    const result = await handlers.waitlist({ email: 'nope' });
    assert.equal(result.status, 400);
  });

  it('sends confirmation and optional notify', async () => {
    const sent = [];
    const handlers = createHandlers({
      emailClient: mockClient(async (payload) => {
        sent.push(payload);
        return { id: `id_${sent.length}` };
      }),
      notifyEmail: 'ops@oneprofile.test',
    });

    const result = await handlers.waitlist({ email: 'user@example.com' });
    assert.equal(result.status, 200);
    assert.equal(sent.length, 2);
    assert.equal(sent[0].to, 'user@example.com');
    assert.equal(sent[1].to, 'ops@oneprofile.test');
  });
});

describe('send', () => {
  it('requires a configured app secret', async () => {
    const handlers = createHandlers({
      emailClient: mockClient(async () => ({ id: 'x' })),
      appSendSecret: '',
    });
    const result = await handlers.send({
      authToken: 'anything',
      to: 'user@example.com',
      subject: 'Hi',
      text: 'Hello',
    });
    assert.equal(result.status, 503);
  });

  it('rejects a bad secret and sends with a good one', async () => {
    const handlers = createHandlers({
      emailClient: mockClient(async () => ({ id: 'sent_1' })),
      appSendSecret: 'super-secret',
    });

    const denied = await handlers.send({
      authToken: 'wrong',
      to: 'user@example.com',
      subject: 'Hi',
      text: 'Hello',
    });
    assert.equal(denied.status, 401);

    const allowed = await handlers.send({
      authToken: 'super-secret',
      to: 'user@example.com',
      subject: 'Hi',
      text: 'Hello',
    });
    assert.equal(allowed.status, 200);
    assert.equal(allowed.body.id, 'sent_1');
  });
});
