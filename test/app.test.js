import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createApp } from '../src/app.js';
import { linesFor, PEOPLE } from '../src/people.js';
import { isCasual } from '../src/polite.js';
import { PRACTICE } from '../shared/languages.js';
import { createSarvam } from '../src/sarvam.js';

let server;
let base;
let broken = '';
let score = 0.9;

const QUESTIONS = linesFor('father', 'hi-IN').questions;
const reply = (data, status = 200) => new Response(JSON.stringify(data), { status });
async function fakeSarvam(url, options) {
  if (broken && url.endsWith(broken)) return reply({ error: { message: 'busy' } }, 503);
  if (url.endsWith('/speech-to-text')) return reply({ transcript: 'जी, मैं सॉफ़्टवेयर बनाता हूँ' });
  if (url.endsWith('/text-to-speech')) return reply({ audios: ['QUJD'] });
  const body = JSON.parse(options.body);
  if (url.endsWith('/systemone')) {
    return reply({ answers: Object.fromEntries(Object.keys(body.questions).map((id) => [id, { noul: score }])) });
  }
  const coaching = body.response_format.json_schema.name === 'coaching';
  return reply({ choices: [{ message: { content: JSON.stringify(coaching ? { reply: 'c' } : { line: 'अच्छा।', text: 'I see.' }) } }] });
}

before(async () => {
  const sarvam = createSarvam({ apiKey: 'test', fetchImpl: fakeSarvam });
  server = createApp({ sarvam, log() {} });
  await new Promise((resolve) => server.listen(0, resolve));
  base = `http://127.0.0.1:${server.address().port}/api/meetings`;
});
after(() => server.close());

const post = (path, body = {}) => fetch(base + path, {
  method: 'POST',
  headers: { 'content-type': body instanceof Buffer ? 'audio/webm;codecs=opus' : 'application/json' },
  body: body instanceof Buffer ? body : JSON.stringify(body),
});
const open = async () => (await post('', { name: 'Asha' })).json();
const clip = Buffer.from('x');

test('a spoken answer is scored and the next question asked', async () => {
  const { id, interruption } = await open();
  assert.equal(interruption.audio, 'QUJD');
  const result = await (await post(`/${id}/answer`, clip)).json();
  assert.ok(result.mood > 50);
  assert.ok(result.line.endsWith(QUESTIONS[1]));
});

test('scoring and voice failures do not stop the meeting', async () => {
  const { id } = await open();
  broken = '/systemone';
  const unscored = await (await post(`/${id}/answer`, clip)).json();
  broken = '/text-to-speech';
  const silent = await (await post(`/${id}/answer`, clip)).json();
  broken = '';
  assert.equal(unscored.mood, 50);
  assert.equal(unscored.turn.marks, null);
  assert.equal(silent.audio, null);
});

test('a transcription failure does not use up the question', async () => {
  const { id } = await open();
  broken = '/speech-to-text';
  assert.equal((await post(`/${id}/answer`, clip)).status, 502);
  broken = '';
  assert.ok((await (await post(`/${id}/answer`, clip)).json()).line.endsWith(QUESTIONS[1]));
});

test('a full meeting reaches a verdict, coaching and a retry', async () => {
  const { id } = await open();
  assert.equal((await post(`/${id}/retry/0`, clip)).status, 409);
  score = 0.3;
  let last;
  do last = await (await post(`/${id}/answer`, clip)).json(); while (!last.verdict);
  assert.equal(last.verdict, 'walkout');
  assert.equal((await (await post(`/${id}/coach/${last.weakest}`)).json()).try_saying, linesFor('father', 'hi-IN').answers[last.weakest]);
  score = 0.9;
  const retry = await (await post(`/${id}/retry/${last.weakest}`, clip)).json();
  assert.ok(retry.change > retry.before);
  assert.equal((await post(`/${id}/answer`, clip)).status, 409);
});

test('a good answer is not criticised', async () => {
  const { id } = await open();
  let last;
  do last = await (await post(`/${id}/answer`, clip)).json(); while (!last.verdict);
  assert.match((await (await post(`/${id}/coach/0`)).json()).why, /good answer/);
});

test('each person asks their own questions in their own voice, and a stranger is refused', async () => {
  const { opening } = await (await post('', { name: 'Asha', person: 'mother' })).json();
  assert.ok(opening.line.endsWith(linesFor('mother', 'hi-IN').questions[0]));
  assert.equal(new Set(Object.values(PEOPLE).map(({ voice }) => voice)).size, 3);
  assert.equal((await post('', { name: 'Asha', person: 'toString' })).status, 400);
});

test('the family speaks the chosen language and shows what it means', async () => {
  const { id, opening } = await (await post('', { name: 'Asha', person: 'aunty', language: 'ta-IN' })).json();
  const [first, second] = linesFor('aunty', 'en-IN').questions;
  assert.ok(opening.line.includes('Asha') && opening.line.endsWith(linesFor('aunty', 'ta-IN').questions[0]));
  assert.ok(opening.means.endsWith(first));
  const next = await (await post(`/${id}/answer`, clip)).json();
  assert.equal(next.means, `I see. ${second}`);
  assert.equal(next.turn.means, first);
  assert.equal((await post('', { name: 'Asha', language: 'ur-IN' })).status, 400);
});

test('every language has every line, with the same slots as the English one', () => {
  const slots = (line) => line.match(/\[[^\][]+\]/g)?.length ?? 0;
  for (const language of PRACTICE) {
    for (const person of Object.keys(PEOPLE)) {
      const [lines, english] = [linesFor(person, language), linesFor(person, 'en-IN')];
      assert.deepEqual([lines.questions.length, lines.answers.length], [6, 6]);
      assert.ok(lines.welcome.includes('{name}'));
      for (const line of [lines.interruption, lines.reaction, ...Object.values(lines.closing), ...lines.questions]) assert.ok(line.trim() && !isCasual(line, language), `${language}: ${line}`);
      lines.answers.forEach((line, i) => {
        assert.equal(slots(line), slots(english.answers[i]), `${language} ${person} ${i}: ${line}`);
        assert.doesNotMatch(line.replace(/\[[^\][]+\]/g, ''), /[[\]_]|\p{L}\/\p{L}/u);
      });
    }
  }
});

test('a link checker that asks with HEAD gets the page headers', async () => {
  const origin = new URL(base).origin;
  const [page, asked] = await Promise.all([fetch(`${origin}/`), fetch(`${origin}/`, { method: 'HEAD' })]);
  assert.equal(asked.status, page.status);
  assert.equal(asked.headers.get('content-type'), page.headers.get('content-type'));
  assert.equal(await asked.text(), '');
});
