import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSarvam } from '../src/sarvam.js';

const ask = { system: 's', user: 'u', name: 'n', schema: {} };
function sarvamReplying(...contents) {
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(url);
    return new Response(JSON.stringify({ choices: [{ message: { content: contents.shift() } }] }));
  };
  return { calls, sarvam: createSarvam({ apiKey: 'test', fetchImpl }) };
}

test('asks again when the model returns broken JSON', async () => {
  const { calls, sarvam } = sarvamReplying('{"line": "oops', '{"line":"ok"}');
  assert.deepEqual(await sarvam.chatJson(ask), { line: 'ok' });
  assert.equal(calls.length, 2);
});

test('gives up after a second broken reply', async () => {
  const { sarvam } = sarvamReplying('{', '{');
  await assert.rejects(sarvam.chatJson(ask), { status: 502 });
});

test('waits and tries once more when Sarvam is busy, then gives up', async () => {
  let calls = 0;
  const busyFor = (times) => async () => { calls += 1; return calls <= times ? Response.json({}, { status: 429 }) : Response.json({ transcript: 'ok' }); };
  const call = (times) => { calls = 0; return createSarvam({ apiKey: 'k', retryMs: 0, fetchImpl: busyFor(times) }).transcribe(new Uint8Array(1), 'audio/wav'); };
  await call(1);
  assert.equal(calls, 2);
  await assert.rejects(call(2), { status: 429 });
  assert.equal(calls, 2);
});
