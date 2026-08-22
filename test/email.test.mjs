import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createEmailClient, isValidEmail, normalizeRecipients } from '../lib/email.mjs';

describe('email validation', () => {
  it('accepts ordinary addresses', () => {
    assert.equal(isValidEmail('name@example.com'), true);
  });

  it('rejects empty or malformed values', () => {
    assert.equal(isValidEmail(''), false);
    assert.equal(isValidEmail('invalid'), false);
    assert.equal(isValidEmail('a@b'), false);
  });

  it('normalizes recipient lists', () => {
    assert.deepEqual(normalizeRecipients('a@b.co'), ['a@b.co']);
    assert.equal(normalizeRecipients(['bad']), null);
  });
});

describe('createEmailClient', () => {
  it('refuses to send without an API key', async () => {
    const client = createEmailClient({ apiKey: '', from: 'OneProfile <onboarding@resend.dev>' });
    await assert.rejects(() => client.send({
      to: 'name@example.com',
      subject: 'Hi',
      text: 'Hello',
    }), (error) => error.code === 'NOT_CONFIGURED');
  });

  it('posts to Resend with a bearer key that never appears in the URL', async () => {
    const calls = [];
    const client = createEmailClient({
      apiKey: 're_test_key',
      from: 'OneProfile <hello@oneprofile.test>',
      fetchImpl: async (url, init) => {
        calls.push({ url, init });
        return {
          ok: true,
          json: async () => ({ id: 'msg_1' }),
        };
      },
    });

    const result = await client.send({
      to: 'name@example.com',
      subject: 'Invite',
      text: 'Welcome',
    });

    assert.equal(result.id, 'msg_1');
    assert.equal(calls[0].url, 'https://api.resend.com/emails');
    assert.match(calls[0].init.headers.Authorization, /^Bearer re_test_key$/);
    const payload = JSON.parse(calls[0].init.body);
    assert.deepEqual(payload.to, ['name@example.com']);
    assert.equal(payload.from, 'OneProfile <hello@oneprofile.test>');
  });
});
