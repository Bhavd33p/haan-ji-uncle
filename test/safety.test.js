import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createApp } from '../src/app.js';
import { createCall } from '../src/call.js';
import { createLimits } from '../src/limits.js';
import { SarvamError } from '../src/sarvam.js';

const ids = { apiKey: 'secret', org: 'o', workspace: 'w', agent: 'a', log() {} };

test('hands the browser a call link that does not contain the key', async () => {
  const call = createCall({ ...ids, fetchImpl: async (url, { headers }) => {
    assert.equal(headers['X-API-Key'], 'secret');
    return Response.json({ url: 'wss://calls.example/x?sig=1', reference_id: 'r' });
  } });
  const link = await call.link();
  assert.match(link, /^wss:.*interaction_type=call/);
  assert.ok(!link.includes('secret'));
});

test('a missing key, a refusal or an unsafe link gives a clear message', async () => {
  assert.equal(createCall({}).ready, false);
  await assert.rejects(createCall({}).link(), { status: 503 });
  await assert.rejects(createCall({ ...ids, fetchImpl: async () => new Response('', { status: 401 }) }).link(), { status: 502 });
  await assert.rejects(createCall({ ...ids, fetchImpl: async () => Response.json({ url: 'http://x' }) }).link(), { status: 502 });
});

test('limits each visitor, then everyone, and starts again later', () => {
  let time = 0;
  const spend = createLimits({ now: () => time, rules: { ask: { window: 1000, each: 2, all: 3 } } });
  spend('ask', 'a'); spend('ask', 'a');
  assert.throws(() => spend('ask', 'a'), { status: 429 });
  spend('ask', 'b');
  assert.throws(() => spend('ask', 'c'), { status: 429 });
  time = 1000;
  spend('ask', 'a');
});

test('serves pages with a content policy, and explains when credits run out', async () => {
  const app = createApp({ sarvam: { chatJson: async () => { throw new SarvamError('quota', 402); } }, log() {} });
  await new Promise((resolve) => app.listen(0, resolve));
  const base = `http://127.0.0.1:${app.address().port}`;
  assert.match((await fetch(base)).headers.get('content-security-policy'), /default-src 'self'/);
  const response = await fetch(`${base}/api/debrief`, { method: 'POST', body: JSON.stringify({ turns: [{ heard: 'Q', kind: 'question' }] }) });
  assert.match((await response.json()).error, /run out/);
  assert.deepEqual(await (await fetch(`${base}/api/call`)).json(), { ready: false });
  app.close();
});
