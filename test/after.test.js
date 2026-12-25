import assert from 'node:assert/strict';
import { test } from 'node:test';
import { debrief } from '../src/debrief.js';
import { createIntroduction } from '../src/introduction.js';
import { createSarvam } from '../src/sarvam.js';

const wav = (seconds) => {
  const file = Buffer.alloc(44 + seconds * 48_000);
  file.write('RIFF', 0); file.write('WAVE', 8); file.writeUInt32LE(48_000, 28);
  return file;
};

test('looks back without sending a phone number, and counts what the guest answered alone', async () => {
  let sent;
  const sarvam = { chatJson: async (request) => { sent = request; return { summary: 's', prepare: [], askThem: [] }; } };
  const result = await debrief(sarvam, { understands: 'en-IN', turns: [{ heard: 'Number?', line: '9 0 0 0 0 0 0 0 0 1', kind: 'answer' }, { heard: 'Which car?', line: 'They are asking about a car', kind: 'question' }] });
  assert.deepEqual([result.asked, result.alone], [2, ['Which car?']]);
  assert.ok(!/0 0 0/.test(sent.user));
  await assert.rejects(debrief(sarvam, { turns: [] }), { status: 400 });
});

test('refuses an introduction that is too long, too short, not a recording or not translated', async () => {
  const intro = createIntroduction({ sarvam: { dub: async () => 'job-12345' } });
  const languages = { from: 'en-IN', to: 'ta-IN' };
  assert.deepEqual(await intro.start(wav(10), languages), { job: 'job-12345' });
  await assert.rejects(intro.start(wav(31), languages), { status: 413 });
  await assert.rejects(intro.start(wav(1), languages), { status: 400 });
  await assert.rejects(intro.start(Buffer.from('x'), languages), { status: 415 });
  await assert.rejects(intro.start(wav(10), { from: 'en-IN', to: 'en-IN' }), { status: 400 });
  await assert.rejects(intro.check('../balance'), { status: 404 });
});

test('waits until both the voice and its words are ready', async () => {
  let ready = false;
  const fetchImpl = async (url) => {
    if (url === 'words') return new Response('1\n00:00:00,0 --> 00:00:02,0\nVanakkam aunty\n');
    if (url.endsWith('live-status')) return Response.json({ data: { status: 'completed' } });
    return Response.json({ data: { exports: [{ export_type: 'audio', status: 'completed', download_url: 'voice' }, { export_type: 'srt', status: ready ? 'completed' : 'queued', download_url: 'words' }] } });
  };
  const sarvam = createSarvam({ apiKey: 'k', fetchImpl });
  assert.deepEqual(await sarvam.dubbed('job'), { status: 'working' });
  ready = true;
  assert.deepEqual(await sarvam.dubbed('job'), { status: 'done', audio: 'voice', text: 'Vanakkam aunty' });
});
