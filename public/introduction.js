import { toggleRecording } from './record.js';
import { $, api, explain } from './ui.js';
import { toWav } from './wav.js';

const LIMIT_MS = 28_000;
const RATE = 24_000;
const POLL_MS = 4000;
const TRIES = 75;
const say = (text) => { $('introStatus').textContent = text; };
const progress = (share) => { $('introBar').firstElementChild.style.width = `${share * 100}%`; };
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let working = false;

async function asWav(blob) {
  const context = new OfflineAudioContext(1, 1, RATE);
  const audio = await context.decodeAudioData(await blob.arrayBuffer()).catch(() => { throw new Error('That recording could not be read. Try again.'); });
  const samples = audio.getChannelData(0);
  if (!samples.some((value) => Math.abs(value) > 0.02)) throw new Error('No voice was heard. Check your microphone and try again.');
  return toWav(samples, audio.sampleRate, RATE);
}

async function poll(job) {
  let misses = 0;
  for (let tries = 1; tries <= TRIES; tries += 1) {
    await wait(POLL_MS);
    progress(Math.min(0.95, tries / 16));
    try {
      const result = await api(`/api/introduction/${job}`);
      misses = 0;
      if (result.status === 'failed') throw Object.assign(new Error('It could not be made. Try again somewhere quieter.'), { final: true });
      if (result.status === 'done') return result;
    } catch (error) {
      // One dropped request should not lose a recording that is still being made.
      misses += 1;
      if (error.final || misses > 3) throw error;
    }
  }
  throw new Error('It is taking too long. Try again later.');
}

async function make(blob) {
  working = true;
  $('introResult').hidden = true;
  $('introRecord').disabled = $('introFrom').disabled = $('introTo').disabled = true;
  try {
    say('Sending…');
    const query = new URLSearchParams({ from: $('introFrom').value, to: $('introTo').value, own: 'yes' });
    const { job } = await api(`/api/introduction?${query}`, { method: 'POST', headers: { 'content-type': 'audio/wav' }, body: await asWav(blob) });
    say('Making it in your voice. This takes about a minute, so keep this page open.');
    progress(0.03);
    const { audio, text } = await poll(job);
    progress(1);
    $('introAudio').src = $('introSave').href = audio;
    $('introText').textContent = text;
    $('introText').lang = $('introTo').value;
    $('introResult').hidden = false;
    say('Ready. Listen to it before you send it.');
  } catch (error) {
    $('introBar').hidden = true;
    say(explain(error));
  } finally {
    working = false;
    $('introRecord').disabled = $('introFrom').disabled = $('introTo').disabled = false;
  }
}

$('introRecord').onclick = () => {
  if (!$('introOwn').checked) { $('introOwn').focus(); return say('Tick the box first: record only your own voice.'); }
  if ($('introFrom').value === $('introTo').value) return say('Choose two different languages.');
  return toggleRecording($('introRecord'), {
    limitMs: LIMIT_MS,
    recordingLabel: 'Stop and make it',
    onStart: () => { $('introBar').hidden = false; say('Introduce yourself. You have 28 seconds.'); },
    onTick: progress,
    onDone: make,
    onFail: (error) => say(explain(error)),
  });
};
addEventListener('beforeunload', (event) => { if (working) event.preventDefault(); });
