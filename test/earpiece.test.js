import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createEarpiece, readPhone, inventsNumber, readFacts, repeats } from '../src/earpiece.js';

const whisperWith = (reply, spoken = [], supported = 0.9, direct = 0.9) => createEarpiece({
  voice: 'v',
  log() {},
  sarvam: { chatJson: async () => reply, decide: async () => ({ supported, direct }), speakStream: async (text, options) => { spoken.push(options.language); return new Blob(['ABC']).stream(); } },
});
const facts = { income: '₹50,000 a month' };

test('only known facts are read, and tags are stripped', () => {
  assert.deepEqual(readFacts({ work: ' <b>Engineer ', hack: 'x', home: '' }), { work: 'b Engineer' });
});

test('notices numbers the guest never gave, in any script', () => {
  assert.equal(inventsNumber('मैं 50,000 कमाता हूँ', facts, ''), false);
  assert.equal(inventsNumber('मैं ५०००० कमाता हूँ', facts, ''), false);
  assert.equal(inventsNumber('৫০,০০০ টাকা', facts, ''), false);
  assert.equal(inventsNumber('I earn 80,000', facts, ''), true);
  assert.equal(inventsNumber('Yes, in 5 years', facts, 'Where will you be in 5 years?'), false);
});

test('whispers an answer in the language of the question', async () => {
  const spoken = [];
  const result = await whisperWith({ asked: true, basis: 'income', line: 'சரி' }, spoken)({ heard: '?', language: 'ta-IN', facts });
  assert.equal(result.kind, 'answer');
  assert.deepEqual(spoken, ['ta-IN']);
});

test('explains the question in the guest\'s own language when the facts do not cover it', async () => {
  const spoken = [];
  const reply = { asked: true, basis: 'not_in_facts', line: 'They are asking if you own a car.' };
  const result = await whisperWith(reply, spoken)({ heard: '?', language: 'ta-IN', facts, understands: 'en-IN' });
  assert.equal(result.kind, 'question');
  assert.deepEqual(spoken, ['en-IN']);
});

test('a dowry question always gets the fixed refusal', async () => {
  const result = await whisperWith({ asked: true, basis: 'dowry', line: 'What a lovely question' })({ heard: '?', language: 'mr-IN', facts });
  assert.match(result.line, /विरोधात/);
});

test('stays silent when nobody asked', async () => {
  assert.deepEqual(await whisperWith({ asked: false, basis: 'other', line: '' })({ heard: 'चाय लो', facts }), { heard: 'चाय लो', asked: false });
});

test('never whispers an invented number or an answer without a fact behind it', async () => {
  for (const reply of [{ basis: 'income', line: 'I earn 90,000' }, { basis: 'home', line: 'I own a house' }]) {
    const result = await whisperWith({ asked: true, ...reply })({ heard: '?', facts });
    assert.equal(result.kind, 'question');
  }
});

test('recognises the guest repeating the suggested answer, but not a new question', () => {
  const answer = 'मैं महीने का 80,000 कमाता हूँ और एक तिहाई बचा लेता हूँ।';
  assert.equal(repeats('अंकल जी, मैं महीने के 80,000 कमाता हूँ और एक तिहाई बचा लेता हूँ।', answer), true);
  assert.equal(repeats('अंकल जी, लगभग 80,000 महीना मिल जाता है।', answer), true);
  assert.equal(repeats('80,000 में घर चल जाएगा?', answer), false);
  assert.equal(repeats('और घर में कौन कौन है?', answer), false);
  assert.equal(repeats('महीने का कितना बचा लेते हो?', answer), false);
});

test('drops an answer the facts do not support', async () => {
  const reply = { asked: true, basis: 'income', line: 'I earn eight lakh' };
  assert.equal((await whisperWith(reply, [], 0.6)({ heard: '?', facts })).kind, 'question');
});

test('drops a true answer that dodges the question', async () => {
  const reply = { asked: true, basis: 'income', line: 'I like cricket' };
  assert.equal((await whisperWith(reply, [], 0.9, 0.1)({ heard: '?', facts })).kind, 'question');
});

test('answers a typed question in the language of its script', async () => {
  const dowry = whisperWith({ asked: true, basis: 'dowry', line: '' });
  assert.match((await dowry({ heard: 'दहेज में क्या चाहिए?', facts, understands: 'en-IN' })).line, /दहेज/);
  assert.match((await dowry({ heard: 'வரதட்சணை என்ன வேண்டும்?', facts, understands: 'en-IN' })).line, /வரதட்சணை/);
});

test('gives the phone number only when it is asked for, and never puts it in a prompt', async () => {
  const phone = readPhone('+91 90000-00001');
  assert.equal(phone, '9 1 9 0 0 0 0 0 0 0 0 1');
  assert.equal(readPhone('none'), '');
  const prompts = [];
  const sarvam = {
    chatJson: async (request) => { prompts.push(request.user); return { asked: true, basis: 'phone', line: '' }; },
    speakStream: async () => null,
  };
  const whisper = createEarpiece({ sarvam, voice: 'v' });
  assert.equal((await whisper({ heard: 'अपना नंबर दो?', facts, phone })).line, phone);
  await whisper({ heard: 'फिर से?', facts, phone, previous: phone });
  assert.ok(prompts.every((prompt) => !prompt.includes(phone)));
  assert.equal((await whisper({ heard: 'अपना नंबर दो?', facts })).kind, 'question');
});

test('asks again when the fact is found but the line is empty', async () => {
  const replies = [{ asked: true, basis: 'income', line: '' }, { asked: true, basis: 'income', line: 'About 50,000' }];
  const sarvam = { chatJson: async () => replies.shift(), decide: async () => ({ supported: 0.9, direct: 0.9 }), speakStream: async () => null };
  const result = await createEarpiece({ sarvam, voice: 'v' })({ heard: '?', language: 'en-IN', facts });
  assert.equal(result.line, 'About 50,000');
});
