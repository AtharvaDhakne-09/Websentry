const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createApp } = require('../server');

let server;
let baseUrl = process.env.TARGET_URL || '';

function requestJson(urlPath, method = 'GET', body = null) {
  return new Promise((resolve, reject) => {
    const u = new URL(urlPath, baseUrl);
    const req = http.request(u, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : {}
    }, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        resolve({ status: res.statusCode, body: data });
      });
    });
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

test.before(async () => {
  if (!baseUrl) {
    const app = createApp();
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  }
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('GET /api/users?role=member returns member users', async () => {
  const res = await requestJson('/api/users?role=member');
  assert.equal(res.status, 200);
  const parsed = JSON.parse(res.body);
  assert.equal(parsed.ok, true);
  assert.ok(parsed.users.length >= 2);
});

test('GET /profile?bio=Engineer renders profile', async () => {
  const res = await requestJson('/profile?bio=Engineer');
  assert.equal(res.status, 200);
  assert.ok(res.body.includes('Engineer'));
});

test('GET /api/ping?host=localhost echoes host', async () => {
  const res = await requestJson('/api/ping?host=localhost');
  assert.equal(res.status, 200);
  const parsed = JSON.parse(res.body);
  assert.equal(parsed.ok, true);
  assert.ok(parsed.output.includes('localhost'));
});

test('GET /api/files?name=welcome.txt serves legitimate file', async () => {
  const res = await requestJson('/api/files?name=welcome.txt');
  assert.equal(res.status, 200);
  assert.ok(res.body.includes('Welcome to NodePulse Portal'));
});

test('POST /api/import imports valid JSON payload', async () => {
  const res = await requestJson('/api/import', 'POST', { payload: '{"env":"staging"}' });
  assert.equal(res.status, 200);
  const parsed = JSON.parse(res.body);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.imported.env, 'staging');
});
