import assert from 'node:assert/strict';
import { test } from 'node:test';
import { writeMessage } from '../src/message.js';

const sarvam = { chatJson: async () => ({ text: ' नमस्ते ' }), translate: async () => 'Hello' };

test('writes in the family’s language and shows what it means', async () => {
  assert.deepEqual(await writeMessage(sarvam, { wish: 'no', language: 'mr-IN', understands: 'en-IN' }), { text: 'नमस्ते', means: 'Hello', language: 'mr-IN' });
  assert.equal((await writeMessage(sarvam, { wish: 'yes', language: '', understands: 'hi-IN' })).means, null);
});

test('refuses an unknown wish and a blank message', async () => {
  await assert.rejects(writeMessage(sarvam, { wish: 'toString' }), { status: 400 });
  await assert.rejects(writeMessage({ chatJson: async () => ({ text: ' ' }) }, { wish: 'yes' }), { status: 502 });
});
