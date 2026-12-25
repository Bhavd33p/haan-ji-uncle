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
