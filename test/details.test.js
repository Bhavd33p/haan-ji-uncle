import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDetails } from '../src/details.js';
import { explainAnswer } from '../src/meaning.js';

test('keeps what a biodata states and drops filler for what it does not', async () => {
  const sarvam = { extract: async () => ({ name: 'Asha', work: 'Doctor', income: 'Not mentioned', home: null, phone: '90000 00001', extra: 'x' }) };
  assert.deepEqual(await createDetails({ sarvam }).fromDocument(), { name: 'Asha', work: 'Doctor', phone: '90000 00001' });
});

test('translates only what the guest cannot follow, and survives a failure', async () => {
  const calls = [];
  const sarvam = {
    translate: async (text) => { calls.push(text); return 'meaning'; },
    chatJson: async ({ user }) => { if (user === 'Q') throw new Error('down'); return { text: 'naan' }; },
  };
  assert.deepEqual(await explainAnswer(sarvam, { heard: 'Q', line: 'A', language: 'ta-IN', understands: 'en-IN' }), { asked: null, means: 'meaning', sayAs: 'naan' });
  calls.length = 0;
  assert.deepEqual(await explainAnswer(sarvam, { heard: 'Q', line: 'A', language: 'hi-IN', understands: 'hi-IN' }), { asked: null, means: null, sayAs: 'naan' });
  assert.deepEqual(calls, []);
  await assert.rejects(explainAnswer(sarvam, { language: 'xx' }));
});
