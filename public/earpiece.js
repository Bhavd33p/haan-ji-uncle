import { fillFromFile, recordDetails } from './details.js';
import { createListener } from './listener.js';
import { createPlayer } from './player.js';

const STORE = 'rishta-facts';
const $ = (id) => document.getElementById(id);
let listener = null;
let player = null;
let details = {};
let answer = null;
let asking = 0;
let wakeLock = null;

const say = (text) => { $('status').textContent = text; };
const fail = (error) => {
  if (error.name === 'AbortError') return;
  $('error').textContent = error.name === 'NotAllowedError' ? 'Allow the microphone so it can hear the question.' : error.message;
};

const toBase64 = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result.split(',')[1]);
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(blob);
});

const post = (path, body, signal) => fetch(path, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal,
});

// Muted while it plays, so a loud earphone is not heard as a new question.
function whispering() {
  listener?.mute(true);
  say('Listen…');
}
function yourTurn() {
  listener?.mute(false);
  say('Your turn. Say it in your own words.');
}

function show(result) {
  answer = result;
  $('heard').textContent = `They asked: ${result.heard}`;
  $('kind').textContent = result.kind === 'answer' ? 'Say this' : 'Only you know this one';
  $('answer').textContent = result.line ?? 'Answer this in your own words.';
  $('sayAs').textContent = $('means').textContent = '';
}

async function explain(turn, { heard, line, language }) {
  const response = await post('/api/earpiece/meaning', { heard, line, language, understands: details.understands });
  if (!response.ok || turn !== asking) return;
  const { asked, means, sayAs } = await response.json();
  if (turn !== asking) return;
  if (sayAs) $('sayAs').textContent = sayAs;
  if (means) $('means').textContent = `It means: ${means}`;
  if (asked) $('heard').textContent += ` (${asked})`;
}

// `finished` resolves once it is certain that they have stopped talking. Until then nothing is shown or played.
async function ask(question, { finished = Promise.resolve(), signal } = {}) {
  const turn = ++asking;
  const { speaksAs, understands, theySpeak, ...facts } = details;
  try {
    const response = await post('/api/earpiece', {
      ...question, facts, speaksAs, understands, theySpeak, previous: answer?.kind === 'answer' ? answer.line : '',
    }, signal);
    if (!response.ok) throw new Error((await response.json()).error);
    const reader = response.body.getReader();
    let bytes = new Uint8Array(0);
    let split = -1;
    while (split < 0) {
      const { done, value } = await reader.read();
      if (done) throw new Error('The connection dropped.');
      const joined = new Uint8Array(bytes.length + value.length);
      joined.set(bytes); joined.set(value, bytes.length);
      bytes = joined;
      split = bytes.indexOf(10);
    }
    const result = JSON.parse(new TextDecoder().decode(bytes.subarray(0, split)));
    await finished;
    if (turn !== asking) return void reader.cancel();
    $('error').textContent = '';
    if (!result.asked) return say('Listening…');
    show(result);
    if (result.kind === 'answer' && result.language) explain(turn, result).catch(() => {});
    if (!result.spoken) return say('Your turn.');
    whispering();
    const voice = player.start(yourTurn);
    try {
      voice.push(bytes.subarray(split + 1));
      for (let part = await reader.read(); !part.done; part = await reader.read()) voice.push(part.value);
    } finally {
      voice.end();
    }
  } catch (error) {
    if (turn === asking) say('Listening…');
    fail(error);
  }
}

// Starts on the answer at the first short pause, and drops it if they carry on talking.
let guess = null;
let warmed = 0;
const hearing = {
  onStart() {
    if (Date.now() - warmed < 3000) return;
    warmed = Date.now();
    fetch('/api/earpiece/warm', { method: 'POST' }).catch(() => {});
  },
  onEarly(clip) {
    const abort = new AbortController();
    const current = { abort };
    current.finished = new Promise((resolve) => { current.finish = resolve; });
    guess = current;
    say('Thinking…');
    toBase64(clip).then((audio) => {
      if (!abort.signal.aborted) ask({ audio, type: clip.type }, { finished: current.finished, signal: abort.signal });
    }).catch(fail);
  },
  onResume() {
    guess?.abort.abort();
    guess = null;
    asking += 1;
    say('Listening…');
  },
  onEnd() {
    guess?.finish();
    guess = null;
  },
  onLevel: (level) => { $('level').firstElementChild.style.width = `${Math.min(100, level * 600)}%`; },
};

async function listen(deviceId) {
  listener?.stop();
  listener = null;
  listener = await createListener({ deviceId, ...hearing });
  say('Listening…');
  $('pause').textContent = 'Pause';
  // Earphones often bring their own microphone, which hears you better than the person across the table.
  const mics = (await navigator.mediaDevices.enumerateDevices()).filter((device) => device.kind === 'audioinput');
  $('micLabel').hidden = mics.length < 2;
  $('mic').replaceChildren(...mics.map((mic, i) => new Option(mic.label || `Microphone ${i + 1}`, mic.deviceId)));
  if (deviceId) $('mic').value = deviceId;
}

const keepAwake = async () => { wakeLock = await navigator.wakeLock?.request('screen').catch(() => null); };

$('facts').onsubmit = async (event) => {
  event.preventDefault();
  details = Object.fromEntries(new FormData(event.target));
  try { localStorage.setItem(STORE, JSON.stringify(details)); } catch { /* private browsing */ }
  $('error').textContent = '';
  // Unlocks audio playback while we are inside a tap.
  player ??= createPlayer();
  player.unlock();
  $('setup').hidden = true;
  $('live').hidden = false;
  keepAwake();
  await listen().catch(fail);
};
$('repeat').onclick = () => { if (player.again(yourTurn)) whispering(); };
$('pause').onclick = () => {
  if (!listener) return listen($('mic').value).catch(fail);
  listener.stop();
  listener = null;
  asking += 1;
  player.stop();
  say('Paused. Nothing is being heard.');
  $('pause').textContent = 'Start listening';
};
$('edit').onclick = () => {
  listener?.stop();
  listener = null;
  asking += 1;
  player.stop();
  wakeLock?.release();
  $('live').hidden = true;
  $('setup').hidden = false;
};
$('biodata').onchange = (event) => fillFromFile(event.target, $('facts'), $('filled'));
$('tell').onclick = () => recordDetails($('tell'), $('facts'), $('filled'));
$('mic').onchange = () => listen($('mic').value).catch(fail);
$('typed').onsubmit = (event) => {
  event.preventDefault();
  const { text } = Object.fromEntries(new FormData(event.target));
  if (text.trim()) ask({ text });
  event.target.reset();
};
document.addEventListener('visibilitychange', () => { if (!document.hidden && listener) keepAwake(); });

try {
  const saved = JSON.parse(localStorage.getItem(STORE) ?? '{}');
  for (const [name, value] of Object.entries(saved)) if ($('facts').elements[name]) $('facts').elements[name].value = value;
} catch { /* nothing saved */ }
