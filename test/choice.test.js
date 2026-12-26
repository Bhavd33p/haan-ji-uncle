import assert from 'node:assert/strict';
import { test } from 'node:test';
import { numberSaid } from '../web/src/lib/choice.js';
import { LANGUAGES, isLanguage, voiceFor } from '../shared/languages.js';
import { createSarvam } from '../src/sarvam.js';

test('a bare number picks a reply, in English or Hindi', () => {
  assert.deepEqual(['1.', 'Two', 'Number 2.', '3।', 'दो नंबर', 'तीन', '2 2'].map(numberSaid), [0, 1, 1, 2, 1, 2, 1]);
});

test('anything else said in the room picks nothing', () => {
  for (const heard of ['Do you have a car?', 'एक घर है', '4', 'one two', 'yes', '', null]) assert.equal(numberSaid(heard), null);
});

test('a language without its own voice borrows a real one', async () => {
  for (const [code, { voice }] of Object.entries(LANGUAGES)) if (voice) assert.equal(LANGUAGES[voice].voice, undefined, code);
  assert.equal(isLanguage('toString'), false);
  assert.equal(voiceFor('ta-IN'), 'ta-IN');
  const sent = [];
  const sarvam = createSarvam({ apiKey: 'k', fetchImpl: async (url, { body }) => { sent.push(JSON.parse(body)); return new Response('x'); } });
  await sarvam.speakStream('x', { speaker: 'v', language: 'as-IN', pace: 1.2 });
  assert.equal(sent[0].language_code, 'bn-IN');
  assert.equal(sent[0].pace, 1.2);
});
