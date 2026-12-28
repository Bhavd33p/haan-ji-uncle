import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createEarpiece, hasBlank, isWrittenIn } from '../src/earpiece.js';
import { createInEar, join } from '../src/in-ear.js';

const streamOf = (...sizes) => new ReadableStream({ start(controller) { sizes.forEach((size) => controller.enqueue(new Uint8Array(size).fill(1))); controller.close(); } });
const bytesOf = async (stream) => new Uint8Array(await new Response(stream).arrayBuffer());
function setUp({ failsIn } = {}) {
  const spoken = [];
  const speakStream = async (text, { language, pace }) => {
    if (language === failsIn) throw new Error('down');
    spoken.push([language, text, pace]);
    return streamOf(4);
  };
  return { spoken, inEar: createInEar({ sarvam: { speakStream }, voice: 'v', log() {} }) };
}
const said = { line: 'வாடகை வீடு', language: 'ta-IN', means: 'ਕਿਰਾਏ ਦਾ ਘਰ', own: 'pa-IN' };

test('the guest hears what it means in their own language, and then the words to say, slower', async () => {
  const { spoken, inEar } = setUp();
  const bytes = await bytesOf(await inEar.answer(said));
  assert.deepEqual(Object.fromEntries(spoken.map(([language, text]) => [language, text])), { 'pa-IN': said.means, 'ta-IN': said.line });
  const paces = Object.fromEntries(spoken.map(([language, , pace]) => [language, pace]));
  assert.ok(paces['ta-IN'] < paces['pa-IN'] && paces['pa-IN'] <= 1);
  assert.ok(bytes.length > 8);
});

test('the guest can choose to hear only one of the two', async () => {
  for (const [hears, language] of [['theirs', 'ta-IN'], ['own', 'pa-IN']]) {
    const { spoken, inEar } = setUp();
    await inEar.answer({ ...said, hears });
    assert.deepEqual(spoken.map(([code]) => code), [language]);
  }
});

test('one line is enough when both speak the same language or the meaning is missing', async () => {
  for (const change of [{ own: 'ta-IN' }, { means: null }, { means: null, hears: 'own' }]) {
    const { spoken, inEar } = setUp();
    assert.ok(await inEar.answer({ ...said, ...change }));
    assert.deepEqual(spoken.map(([code]) => code), ['ta-IN']);
  }
  assert.ok(await setUp({ failsIn: 'pa-IN' }).inEar.answer(said));
});

test('joined voices keep their order, and an odd byte does not spoil the second one', async () => {
  const bytes = await bytesOf(join([streamOf(3), streamOf(4)]));
  const second = bytes.lastIndexOf(0) + 1;
  assert.equal(bytes.length - second, 4);
  assert.equal(second % 2, 0);
});

test('stopping early stops both voices', async () => {
  let stopped = 0;
  const endless = () => new ReadableStream({ cancel() { stopped += 1; } });
  await join([endless(), endless()]).cancel();
  assert.equal(stopped, 2);
});

test('the whisper carries the meaning, and a failed translation still gives the answer', async () => {
  const using = (meaning, translate = async () => { throw new Error('down'); }) => createEarpiece({ voice: 'v', log() {}, sarvam: { chatJson: async ({ name }) => (name === 'text' ? meaning() : { asked: true, basis: 'home', line: said.line }), decide: async () => ({ supported: 0.9, direct: 0.9 }), speakStream: async () => streamOf(4), translate } });
  const question = { heard: 'சொந்த வீடா?', language: 'ta-IN', facts: { home: 'Rented flat' }, understands: 'pa-IN' };
  assert.equal((await using(async () => ({ text: said.means }))(question)).means, said.means);
  assert.equal((await using(async () => ({ text: said.line }), async () => said.means)(question)).means, said.means);
  const without = await using(async () => { throw new Error('down'); })(question);
  assert.equal(without.line, said.line);
  assert.ok(without.audio);
});

test('a line left in the wrong script is noticed', () => {
  assert.equal(isWrittenIn('నేను ఇంజనీర్‌ని', 'en-IN'), false);
  assert.equal(isWrittenIn('I am an engineer', 'en-IN'), true);
  assert.equal(isWrittenIn('मी software engineer आहे, बंगळुरूमध्ये राहतो', 'mr-IN'), true);
});

test('a blank the model left is never said aloud', async () => {
  assert.equal(hasBlank('मी [नाव], शिक्षक'), true);
  assert.equal(hasBlank('मैं 80,000 कमाता हूँ।'), false);
  const whisper = createEarpiece({ voice: 'v', log() {}, sarvam: { chatJson: async ({ name }) => (name === 'meaning' ? { line: 'Who is at home?' } : { asked: true, basis: 'home', line: 'I am [name]' }), decide: async () => ({ supported: 0.9, direct: 0.9 }), speakStream: async () => streamOf(4) } });
  assert.equal((await whisper({ heard: 'Who?', language: 'en-IN', facts: { home: 'Flat' }, understands: 'en-IN' })).kind, 'question');
});
