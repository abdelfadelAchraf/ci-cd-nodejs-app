import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createApp } from '../src/server.js';

async function open(t, filename) {
  const server = createApp(filename).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.listening && close());
  function close() {
    return new Promise((resolve) => server.close(resolve));
  }
  async function request(method, path, status, body) {
    const res = await fetch('http://127.0.0.1:' + server.address().port + path, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    assert.equal(res.status, status);
    return res.json();
  }
  return { request, close };
}

const url = '/api/issues';
test('create, prioritize, move and delete an issue', async (t) => {
  const { request } = await open(t);
  assert.deepEqual(await request('GET', '/health', 200), { status: 'ok' });
  const issue = await request('POST', url, 201, { title: ' Fix navigation ' });
  assert.equal(issue.title, 'Fix navigation');
  assert.equal(issue.status, 'Backlog');
  const path = url + '/' + issue.id;
  const edited = { ...issue, priority: 'High', status: 'Done', notes: 'Verified' };
  await request('PUT', path, 200, edited);
  assert.deepEqual(await request('GET', url, 200), [edited]);
  await request('DELETE', path, 200);
  await request('DELETE', path, 404);
  assert.deepEqual(await request('GET', url, 200), []);
});

test('reject invalid writes without changing the board', async (t) => {
  const { request } = await open(t);
  for (const fields of [
    { title: ' ' },
    { title: 'x'.repeat(121) },
    { priority: 'urgent' },
    { status: 'unknown' },
    { notes: 12 },
  ]) {
    await request('POST', url, 422, { title: 'Example', ...fields });
  }
  await request('POST', url, 400);
  await request('POST', url, 413, { title: 'x'.repeat(9000) });
  assert.deepEqual(await request('GET', url, 200), []);
});

test('issues survive a restart', async (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'dayboard-'));
  const file = join(folder, 'test.sqlite');
  try {
    const first = await open(t, file);
    const issue = await first.request('POST', url, 201, { title: 'Keep me' });
    await first.close();
    const next = await open(t, file);
    assert.deepEqual(await next.request('GET', url, 200), [issue]);
    await next.close();
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
