import { createServer as createHttpServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createEmailClient } from './lib/email.mjs';
import { loadEnvFile, bearerToken } from './lib/env.mjs';
import { createHandlers } from './lib/handlers.mjs';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

export function createServer(options = {}) {
  if (!options.skipEnv) loadEnvFile(options.envPath || join(ROOT, '.env'));

  const handlers = options.handlers || createHandlers({
    emailClient: options.emailClient || createEmailClient(),
    notifyEmail: options.notifyEmail ?? process.env.NOTIFY_EMAIL,
    appSendSecret: options.appSendSecret ?? process.env.APP_SEND_SECRET,
  });

  return createHttpServer(async (req, res) => {
    try {
      await route(req, res, handlers);
    } catch {
      json(res, 500, { error: 'Unexpected server error.' });
    }
  });
}

async function route(req, res, handlers) {
  const url = new URL(req.url || '/', 'http://127.0.0.1');
  const path = url.pathname;

  if (req.method === 'OPTIONS' && path.startsWith('/api/')) {
    res.writeHead(204, corsHeaders(req, path));
    res.end();
    return;
  }

  if (path === '/api/health' && req.method === 'GET') {
    const result = handlers.health();
    json(res, result.status, result.body, req, path);
    return;
  }

  if (path === '/api/waitlist' && req.method === 'POST') {
    const body = await readJson(req);
    if (body.error) {
      json(res, 400, { error: body.error }, req, path);
      return;
    }
    const result = await handlers.waitlist(body);
    json(res, result.status, result.body, req, path);
    return;
  }

  if (path === '/api/send' && req.method === 'POST') {
    const body = await readJson(req);
    if (body.error) {
      json(res, 400, { error: body.error }, req, path);
      return;
    }
    const result = await handlers.send({
      authToken: bearerToken(req.headers.authorization || req.headers['x-app-secret']),
      ...body,
    });
    json(res, result.status, result.body, req, path);
    return;
  }

  if (path.startsWith('/api/')) {
    json(res, 404, { error: 'Not found.' }, req, path);
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    json(res, 405, { error: 'Method not allowed.' });
    return;
  }

  await serveStatic(req, res, path);
}

async function serveStatic(req, res, pathname) {
  const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const filePath = normalize(join(ROOT, relative));
  if (!filePath.startsWith(ROOT)) {
    json(res, 403, { error: 'Forbidden.' });
    return;
  }

  try {
    const data = await readFile(filePath);
    res.writeHead(200, { 'Content-Type': TYPES[extname(filePath)] || 'application/octet-stream' });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch {
    json(res, 404, { error: 'Not found.' });
  }
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 200_000) {
      return { error: 'Request body is too large.' };
    }
    chunks.push(chunk);
  }
  if (chunks.length === 0) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return { error: 'Invalid JSON body.' };
  }
}

function corsHeaders(req, path) {
  const headers = {
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-App-Secret',
    'Access-Control-Max-Age': '86400',
  };
  // Public waitlist may be called from the landing page. /api/send is server-to-server.
  if (path === '/api/waitlist' || path === '/api/health') {
    headers['Access-Control-Allow-Origin'] = req.headers.origin || '*';
  }
  return headers;
}

function json(res, status, body, req, path) {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    ...(req && path ? corsHeaders(req, path) : {}),
  };
  res.writeHead(status, headers);
  res.end(JSON.stringify(body));
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const port = Number(process.env.PORT) || 8080;
  const server = createServer();
  server.listen(port, () => {
    console.log(`OneProfile funnel running on http://127.0.0.1:${port}`);
  });
}
