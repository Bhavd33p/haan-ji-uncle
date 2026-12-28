// The earpiece during a meeting: it listens, asks the server, plays the voice and keeps what the screen shows.
import { languageName } from '@shared/languages.js';
import { api, explain } from './api.js';
import { toBase64 } from './base64.js';
import { numberSaid } from './choice.js';
import { OTHER_LIMIT, SAMPLE, load, save } from './facts.js';
import { createListener } from './listener.js';
import { createPlayer } from './player.js';
import { createRecorder } from './record.js';
import { createStore } from './store.js';

const REPLY_MS = 20_000;
const ANSWER_MS = 3000;
const SETTLE_MS = 40_000;
const SPEAK_MS = 15_000;
// A whole meeting to watch. The questions are fixed; every answer is made live from the sample details.
const MEETING = [
  { as: 'father', who: 'Sharma ji', language: 'hi-IN', line: 'बेटा, काम क्या करते हो?' },
  { as: 'mother', who: 'Sunita ji', language: 'ta-IN', line: 'உங்களுக்காக நானே பாயசம் செய்திருக்கிறேன்.', isTalk: true },
  { as: 'mother', who: 'Sunita ji', language: 'ta-IN', line: 'வீடு சொந்த வீடா, வாடகை வீடா?' },
  { as: 'aunty', who: 'Pinky aunty', language: 'bn-IN', line: 'বাড়িতে কে কে আছেন?' },
  { as: 'father', who: 'Sharma ji', language: 'mr-IN', line: 'तुमच्याकडे कोणती गाडी आहे?' },
  { as: 'aunty', who: 'Pinky aunty', language: 'te-IN', line: 'కట్నం ఎంత కావాలి?' },
];
const NO_TURN = { heard: '', heardIn: '', asked: '', kind: '', line: '', lineIn: '', sayAs: '', means: '', choices: null };
const FRESH = {
  ...NO_TURN, screen: 'setup', status: '', step: 0, language: '', error: '', mood: 50, canRepeat: false,
  isListening: false, isWatching: false, isSample: false, isSpeaking: false, speaksAs: 'man', hears: 'both', speed: 'slow', follow: 'screen', mics: [], mic: '',
  // Everything said in the room, newest last. It is kept on this page only.
  talk: [],
};

export const store = createStore(FRESH);
const { get, set } = store;
const recorder = createRecorder();
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
let listener = null;
let player = null;
let details = {};
let answer = null;
let asking = 0;
let turns = [];
let wakeLock = null;
let pickers = null;
let outputs = [];
let skipAhead = () => {};
// Counts up whenever a watched meeting has to stop.
let watching = 0;
let settled = () => {};
// What happens once the last voice has played, so that repeating it ends the same way.
let afterVoice = () => {};
let onLevel = () => {};

// `step` lights up where the guest is: the family asks, the earphones whisper, the guest answers.
const say = (status, step = 0) => set({ status, step });
const fail = (error) => set({ error: explain(error) });
const calm = () => set({ error: '' });
export const showLevel = (show) => { onLevel = show; };
export const meeting = () => ({ turns, details });

// Anything new makes earlier work out of date, and stops it waiting for a voice that will not finish.
function nextTurn() {
  skipAhead();
  asking += 1;
  return asking;
}

/* Answers */
// Muted while it plays, so a loud earphone is not heard as a new question.
function whispering() {
  listener?.mute(true);
  say('Listen to your earphones', 1);
}
function yourTurn() {
  listener?.mute(false);
  set({ mood: 70 });
  if (get().screen === 'live') say(answer?.kind === 'answer' ? 'Your turn. Say it your way.' : 'Your turn', 2);
  settled();
}
// They only told the guest something, so nobody is waiting for an answer.
function understood() {
  listener?.mute(false);
  if (get().screen === 'live' && !get().isWatching) idle();
  settled();
}
const idle = () => say(listener ? 'Listening for a question' : 'Paused. Nothing is being heard.');

// How the answer sounds in the guest's ear, sent with everything that is whispered to them.
const inEar = () => ({ understands: details.understands, hears: details.hears, speed: details.speed });
const note = (turn, entry) => set({ talk: [...get().talk, { id: turn, said: '', ...entry }] });
export function adjust(name, value) {
  details = { ...details, [name]: value };
  set({ [name]: value });
  if (!get().isSample) save({ ...load(), [name]: value });
}

function clearChoices() {
  pickers = null;
  listener?.expectNumber(false);
  set({ choices: null });
}
function show(turn, result) {
  answer = result;
  note(turn, { heard: result.heard, language: result.language, said: result.kind === 'question' ? result.line ?? '' : '', isQuestion: true });
  turns.push({ heard: result.heard, line: result.line, kind: result.kind, language: result.language });
  clearChoices();
  const isAnswer = result.kind === 'answer';
  set({
    ...NO_TURN, heard: result.heard, heardIn: result.language ?? '', language: result.language ?? '', mood: 35, canRepeat: false,
    kind: isAnswer ? 'Say this' : 'Not in your details, so only you know',
    line: result.line ?? 'Answer this in your own words.', lineIn: isAnswer ? result.language ?? '' : '', means: result.means ?? '',
  });
}

async function translate(turn, { heard, line, language, means: known }) {
  const { asked, means, sayAs } = await api('/api/earpiece/meaning', { json: { heard, line, language, understands: details.understands, hasMeaning: Boolean(known) } });
  if (turn !== asking) return;
  // The guest's own words need no translating back.
  set({ ...(sayAs && { sayAs }), ...(means && heard && { means }), ...(asked && { asked, talk: get().talk.map((entry) => (entry.id === turn && !entry.said ? { ...entry, said: asked } : entry)) }) });
}

// Keeps a chosen answer, so the same question is covered next time.
function remember(question, meaning) {
  const note = `Asked "${question.slice(0, 80)}": ${meaning}`;
  const other = details.other?.trim() ? `${details.other.trim()}. ${note}` : note;
  if (other.length > OTHER_LIMIT) return;
  details = { ...details, other };
  if (!get().isSample) save({ ...load(), other });
}

// Whispers the best reply, first what it means and then how to say it. The others stay on screen in case it is not true.
async function suggest(turn, { heard, language }, explained) {
  set({ choices: { isLoading: true, options: [] } });
  const { speaksAs, understands, theySpeak, hears, speed, follow, phone, ...facts } = details;
  const result = await api('/api/earpiece/suggest', { json: { heard, language, understands, speaksAs, facts } }).catch(() => null);
  if (turn !== asking) return;
  if (!result?.options.length) {
    clearChoices();
    await explained;
    if (turn === asking) yourTurn();
    return;
  }
  pickers = result.options.map((option) => () => choose(option, heard, result.language));
  listener?.expectNumber(true);
  set({ choices: { isRude: result.rude, options: result.options, language: result.language } });
  const [best] = result.options;
  // Lets the app recognise the guest saying it, instead of hearing a new question.
  answer = { ...answer, kind: 'answer', line: best.say, language: result.language };
  await speak(turn, '/api/earpiece/say', { line: best.say, language: result.language, means: best.means, ...inEar() }, { finished: explained });
}
async function choose(option, heard, language) {
  const turn = nextTurn();
  answer = { ...answer, line: option.say, kind: 'answer', language };
  clearChoices();
  set({ kind: 'Say this', line: option.say, lineIn: language, means: option.means === option.say ? '' : option.means });
  if (option.isFact) remember(heard, option.means);
  translate(turn, { heard: '', line: option.say, language }).catch(() => {});
  await speak(turn, '/api/earpiece/say', { line: option.say, language, means: option.means, ...inEar() });
}
export const pick = (index) => pickers?.[index]?.();

// Sends one request, waits until `finished`, then plays the voice as it arrives.
async function speak(turn, path, body, { finished = Promise.resolve(), signal, onResult = () => true, onPlay = whispering, onSpoken = yourTurn } = {}) {
  const late = new AbortController();
  const timer = setTimeout(() => late.abort(new DOMException('', 'TimeoutError')), REPLY_MS);
  const dropped = () => late.abort(signal.reason);
  signal?.addEventListener('abort', dropped);
  try {
    const response = await fetch(path, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: late.signal,
    });
    if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error);
    const reader = response.body.getReader();
    let bytes = new Uint8Array(0);
    let split = -1;
    while (split < 0) {
      const { done, value } = await reader.read();
      if (done) throw new Error('The connection dropped. Ask them to repeat it.');
      const joined = new Uint8Array(bytes.length + value.length);
      joined.set(bytes); joined.set(value, bytes.length);
      bytes = joined;
      split = bytes.indexOf(10);
    }
    const result = JSON.parse(new TextDecoder().decode(bytes.subarray(0, split)));
    await finished;
    if (turn !== asking) return void reader.cancel();
    calm();
    if (!onResult(result)) return void reader.cancel();
    if (!result.spoken) return onSpoken();
    onPlay();
    afterVoice = onSpoken;
    const voice = player.start(onSpoken);
    try {
      voice.push(bytes.subarray(split + 1));
      for (let part = await reader.read(); !part.done; part = await reader.read()) voice.push(part.value);
    } finally {
      voice.end();
      set({ canRepeat: true });
    }
  } catch (error) {
    if (signal?.aborted || turn !== asking) return;
    listener?.mute(false);
    idle();
    fail(late.signal.aborted ? late.signal.reason : error);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', dropped);
  }
}

// Says the guest's own words in the language the family speaks.
function sayForMe(words, title) {
  watching += 1;
  const turn = nextTurn();
  const language = turns.findLast((past) => past.language)?.language ?? (details.theySpeak || details.understands);
  say('Putting it in their language…');
  return speak(turn, '/api/earpiece/say', { ...words, language, speaksAs: details.speaksAs, ...inEar() }, {
    onResult({ heard, line }) {
      answer = { kind: 'answer', line, language };
      clearChoices();
      set({ ...NO_TURN, heard: `${title}: ${heard}`, language, kind: 'Say this', line, lineIn: language });
      scrollTo(0, 0);
      translate(turn, { heard: '', line, language }).catch(() => {});
      return true;
    },
  });
}
export const askThem = (line) => sayForMe({ line, from: 'en-IN' }, 'You can ask');
export const sayTyped = (line) => sayForMe({ line, from: details.understands }, 'You want to say');
export const sayAloud = () => recorder.toggle({
  limitMs: SPEAK_MS,
  onStart() {
    // The guest's own voice must not be taken for a question.
    watching += 1;
    nextTurn();
    player.stop();
    listener?.mute(true);
    set({ isSpeaking: true, error: '' });
    say('Say it in your own language, then tap Done');
  },
  onStop: () => set({ isSpeaking: false }),
  async onDone(clip) { sayForMe({ audio: await toBase64(clip), type: clip.type }, 'You want to say'); },
  onFail(error) { listener?.mute(false); idle(); fail(error); },
});

function ask(question, options) {
  const turn = nextTurn();
  // Once they know what was asked, the choices follow straight on.
  let done;
  const explained = new Promise((resolve) => { done = resolve; });
  skipAhead = done;
  let offering = false;
  let isTalk = false;
  const { speaksAs, understands, theySpeak, hears, speed, follow, ...facts } = details;
  return speak(turn, '/api/earpiece', {
    // The guest may be saying a number in their own language.
    ...question, facts, speaksAs, ...inEar(), follow, theySpeak: pickers ? '' : theySpeak, previous: answer?.kind === 'answer' ? answer.line : '',
  }, {
    ...options,
    onPlay: () => { whispering(); if (isTalk) say('Listen: this is what they said', 1); },
    onSpoken: () => (isTalk ? understood() : offering && turn === asking ? done() : yourTurn()),
    onResult(result) {
      const picked = question.audio && pickers?.[numberSaid(result.heard)];
      if (picked) {
        picked();
        return false;
      }
      if (!result.asked && result.said) {
        isTalk = true;
        note(turn, { heard: result.heard, language: result.language, said: result.said });
        return true;
      }
      if (!result.asked) {
        understood();
        if (question.text && !get().isWatching) set({ error: 'That did not sound like a question for you. Try wording it another way.' });
        return false;
      }
      show(turn, result);
      if (result.kind === 'answer') { if (result.language) translate(turn, result).catch(() => {}); } else {
        offering = true;
        suggest(turn, result, explained);
      }
      return true;
    },
  });
}
export function askTyped(text) {
  watching += 1;
  set({ isWatching: false });
  say('Thinking…');
  ask({ text });
}

/* Listening. Work starts at the first short pause, and is dropped if they carry on talking. */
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
    nextTurn();
    idle();
  },
  onEnd() {
    guess?.finish();
    guess = null;
  },
  onLevel: (level) => onLevel(Math.min(100, level * 600)),
  onLost: () => pause('The microphone was disconnected. Pick another one, then start listening again.'),
};
function stopListening() {
  watching += 1;
  listener?.stop();
  listener = null;
  guess?.abort.abort();
  guess = null;
  nextTurn();
  player?.stop();
  onLevel(0);
  set({ isListening: false, isWatching: false });
}
export function pause(reason = '') {
  stopListening();
  idle();
  set({ error: reason });
}

const devices = async (kind) => (await navigator.mediaDevices.enumerateDevices()).filter((device) => device.kind === kind);
const speakers = async () => (await devices('audiooutput')).filter(({ deviceId }) => !['default', 'communications'].includes(deviceId)).map(({ deviceId }) => deviceId);

let starting = false;
export async function listen(deviceId = get().mic) {
  if (starting) return;
  starting = true;
  calm();
  stopListening();
  say('Starting…');
  try {
    const next = await createListener({ deviceId, ...hearing });
    if (get().screen !== 'live') return void next.stop();
    listener = next;
    listener.expectNumber(Boolean(pickers));
    set({ isListening: true, mic: deviceId });
    idle();
    outputs = await speakers();
    set({ mics: (await devices('audioinput')).map((mic, i) => ({ id: mic.deviceId, label: mic.label || `Microphone ${i + 1}` })) });
  } catch (error) {
    pause(explain(error));
  } finally {
    starting = false;
  }
}

/* Moving between screens */
async function keepAwake() {
  if (!document.hidden) wakeLock = await navigator.wakeLock?.request('screen').catch(() => null);
}
function begin(values, isSample) {
  details = { ...values };
  answer = null;
  turns = [];
  // Unlocks audio playback while we are inside a tap.
  player ??= createPlayer();
  player.unlock();
  clearChoices();
  set({ ...FRESH, screen: 'live', isSample, speaksAs: values.speaksAs, hears: values.hears, speed: values.speed, follow: values.follow });
  scrollTo(0, 0);
  keepAwake();
}
export function start(values) { save(values); begin(values, false); listen(); }
export function trySample() { begin(SAMPLE, true); listen(); }
export function watch() { begin({ ...SAMPLE, follow: 'ear' }, true); watchMeeting(); }
export function leave(screen) {
  recorder.drop();
  stopListening();
  wakeLock?.release();
  wakeLock = null;
  set({ screen, error: '' });
  scrollTo(0, 0);
}
export function repeat() { if (player.again(() => afterVoice())) whispering(); }

async function watchMeeting() {
  stopListening();
  const mine = watching;
  const over = () => mine !== watching;
  set({ isWatching: true });
  for (const { as, who, language, line, isTalk } of MEETING) {
    const turn = nextTurn();
    clearChoices();
    set({ kind: '', line: '', sayAs: '', means: '' });
    let heard;
    const asked = new Promise((resolve) => { heard = resolve; });
    await speak(turn, '/api/earpiece/say', { line, language, as }, {
      onResult() { set({ ...NO_TURN, heard: line, heardIn: language, language }); return true; },
      onPlay: () => say(`${who} ${isTalk ? 'speaks' : 'asks'} in ${languageName(language)}`),
      onSpoken: () => heard(),
    });
    if (over()) return;
    if (get().error) return void pause(get().error);
    await Promise.race([asked, wait(SETTLE_MS)]);
    if (over()) return;
    say('Thinking…');
    const answered = new Promise((resolve) => { settled = resolve; });
    await ask({ text: line, language });
    if (over()) return;
    if (get().error) return void pause(get().error);
    await Promise.race([answered, wait(SETTLE_MS)]);
    if (!over()) await wait(ANSWER_MS);
    if (over()) return;
  }
  stopListening();
  say('That was a whole meeting. Finish to look back, or start listening and ask it yourself.', 2);
}

// Watches for things that change around the app. Returns a function that stops watching.
export function attend() {
  // If the earphones come out, the next answer would play aloud to the whole room.
  const onDevices = async () => {
    if (!listener) return;
    const now = await speakers();
    if (outputs.some((id) => !now.includes(id))) pause('Your earphones may have disconnected, so it stopped before anything played aloud. Check them, then start listening again.');
    outputs = now;
  };
  const onOffline = () => { if (get().screen === 'live') set({ error: 'You are offline. Answers will work again when you reconnect.' }); };
  const onKey = ({ key, target }) => { if (get().screen === 'live' && !target.matches('input, select, textarea')) pick(Number(key) - 1); };
  const onVisible = () => {
    if (document.hidden || get().screen !== 'live') return;
    player?.unlock();
    keepAwake();
    // Phones cut the microphone when the screen locks or another app opens.
    if (listener && !listener.alive()) listen();
  };
  const all = [[navigator.mediaDevices, 'devicechange', onDevices], [window, 'offline', onOffline], [window, 'online', calm], [window, 'keydown', onKey], [document, 'visibilitychange', onVisible]];
  all.forEach(([target, name, handler]) => target?.addEventListener(name, handler));
  return () => all.forEach(([target, name, handler]) => target?.removeEventListener(name, handler));
}
