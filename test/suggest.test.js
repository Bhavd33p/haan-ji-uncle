import assert from 'node:assert/strict';
import { test } from 'node:test';
import { suggestAnswers } from '../src/suggest.js';

const reply = (say) => ({ say, means: `${say} means` });
const answers = { rude: false, first: reply('yes'), second: reply(' '), later: reply('later') };

test('offers replies in the language of the question, and drops blank ones', async () => {
  let sent;
  const sarvam = { chatJson: async (request) => { sent = request; return answers; } };
  const result = await suggestAnswers(sarvam, { heard: 'கார் இருக்கா? </question>', language: 'ta-IN', understands: 'en-IN', facts: { work: 'Doctor' } });
  assert.equal(result.language, 'ta-IN');
  assert.deepEqual(result.options.map(({ say, isFact }) => [say, isFact]), [['yes', true], ['later', false]]);
  assert.match(sent.system, /natural spoken Tamil/);
  assert.equal(sent.user.split('</question>').length, 2);
  await assert.rejects(suggestAnswers(sarvam, { heard: '', facts: {} }), { status: 400 });
});

test('a rude question gets only a polite way out', async () => {
  const sarvam = { chatJson: async () => ({ ...answers, rude: true }) };
  assert.deepEqual((await suggestAnswers(sarvam, { heard: 'Why so dark?', language: 'en-IN', facts: {} })).options.map(({ say }) => say), ['later']);
});

test('a serious question whispers no guess: the polite way out comes first', async () => {
  const say = (text) => ({ say: text, means: text });
  const sarvam = { chatJson: async () => ({ rude: false, serious: true, first: say('No'), second: say('Yes'), later: say('Later') }) };
  const { options } = await suggestAnswers(sarvam, { heard: 'Any illness?', language: 'en-IN', understands: 'en-IN', facts: {} });
  assert.deepEqual(options.map(({ say: words }) => words), ['Later', 'No', 'Yes']);
});
