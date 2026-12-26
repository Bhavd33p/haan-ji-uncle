import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSegmenter } from '../web/src/lib/segmenter.js';
import { toWav } from '../web/src/lib/wav.js';

const RATE = 16_000;
function run(...parts) {
  const events = [];
  const clips = [];
  const segmenter = createSegmenter({
    sampleRate: RATE,
    onEarly: (clip) => { events.push('early'); clips.push(clip.length / RATE); },
    onResume: () => events.push('resume'),
    onEnd: () => events.push('end'),
  });
  for (const [seconds, level] of parts) {
    for (let i = 0; i < Math.round((seconds * RATE) / 512); i += 1) segmenter.push(new Float32Array(512).fill(level));
  }
  return { events, clips };
}
const QUIET = 0.001;
const LOUD = 0.2;

test('starts at a short pause and finishes at a long one', () => {
  const { events, clips } = run([1, QUIET], [2, LOUD], [1.2, QUIET]);
  assert.deepEqual(events, ['early', 'end']);
  assert.ok(clips[0] > 2.5 && clips[0] < 3);
});

test('drops the early clip when they carry on, then sends the whole question', () => {
  const { events, clips } = run([1, QUIET], [1, LOUD], [0.6, QUIET], [1, LOUD], [1.2, QUIET]);
  assert.deepEqual(events, ['early', 'resume', 'early', 'end']);
  assert.ok(clips[1] > 2.9);
});

test('ignores a cough and silence', () => {
  assert.deepEqual(run([1, QUIET], [0.1, LOUD], [2, QUIET]).events, []);
});

test('makes 16 kHz mono WAV from any microphone rate', async () => {
  const view = new DataView(await toWav(new Float32Array(48_000).fill(0.5), 48_000).arrayBuffer());
  assert.equal(view.getUint32(24, true), 16_000);
  assert.equal(view.byteLength, 44 + 32_000);
  assert.equal(view.getInt16(1000, true), Math.trunc(0.5 * 0x7fff));
});
