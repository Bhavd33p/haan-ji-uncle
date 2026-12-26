import { renderDeck } from './ask-them.js';
import { numberSaid } from './choice.js';
import { fillFromFile, recordDetails } from './details.js';
import { createListener } from './listener.js';
import { languageName } from './languages.js';
import { fillLanguages } from './languages-menu.js';
import { createPlayer } from './player.js';
import { toggleRecording } from './record.js';
import { setMood, showGuest } from './sharma.js';
import { $, api, explain, make } from './ui.js';

const STORE = 'rishta-facts';
const REPLY_MS = 20_000;
const SAMPLE = {
  name: 'Rohan', work: 'Software engineer at a school startup, 3 years at this job', income: 'About 80,000 rupees a month',
  home: 'Rented flat in Bengaluru, family house in Jaipur', family: 'Parents, both teachers, and one younger sister in college',
  plans: 'Stay in Bengaluru, both of us working', habits: 'Vegetarian, does not smoke or drink, loves cricket',
  personal: 'Can cook simple food, wants children in a few years',
  speaksAs: 'man', understands: 'en-IN', theySpeak: '',
};
const COMMON = {
  work: 'What do you do?', income: 'How much do you earn?', home: 'Is your house rented?', family: 'Who is at home?',
  plans: 'Where will you live after marriage?', habits: 'Do you drink or smoke?', personal: 'Can you cook? Do you want children?', name: 'What is your name?', other: 'How old are you?',
};
// A whole meeting to watch. The questions are fixed; every answer is made live from the sample details.
const MEETING = [
  { as: 'father', who: 'Sharma ji', language: 'hi-IN', line: 'बेटा, काम क्या करते हो?' },
  { as: 'mother', who: 'Sunita ji', language: 'ta-IN', line: 'வீடு சொந்த வீடா, வாடகை வீடா?' },
  { as: 'aunty', who: 'Pinky aunty', language: 'bn-IN', line: 'বাড়িতে কে কে আছেন?' },
  { as: 'father', who: 'Sharma ji', language: 'mr-IN', line: 'तुमच्याकडे कोणती गाडी आहे?' },
  { as: 'aunty', who: 'Pinky aunty', language: 'te-IN', line: 'కట్నం ఎంత కావాలి?' },
];
const ANSWER_MS = 3000;
const SETTLE_MS = 40_000;
const SPEAK_MS = 15_000;
const form = $('facts');
let listener = null;
let player = null;
let details = {};
let sample = false;
let answer = null;
let asking = 0;
let turns = [];
let wakeLock = null;
let choices = null;
let skipAhead = () => {};
// Counts up whenever a watched meeting has to stop.
let watching = 0;
let settled = () => {};
let outputs = [];

const STEPS = ['asking', 'whispering', 'answering'];
// `step` lights up where the guest is: the family asks, the earphones whisper, the guest answers.
function say(text, step = 0) {
  $('status').textContent = text;
  $('live').dataset.step = STEPS[step];
  [...$('steps').children].forEach((item, i) => { item.className = i === step ? 'on' : i < step ? 'done' : ''; });
}
function showLanguage(code) {
  const name = languageName(code);
  for (const spot of $('steps').querySelectorAll('span')) spot.textContent = name ? `in ${name}` : '';
}
const fail = (error) => { $('error').textContent = explain(error); };
// Anything new makes earlier work out of date, and stops it waiting for a voice that will not finish.
function nextTurn() {
  skipAhead();
  asking += 1;
  return asking;
}
const calm = () => { $('error').textContent = ''; };

const toBase64 = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result.split(',')[1]);
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(blob);
});

/* Details */
const readForm = () => Object.fromEntries(new FormData(form));
function save(values) {
  try { localStorage.setItem(STORE, JSON.stringify(values)); } catch { /* private browsing */ }
}
function showCover() {
  const values = readForm();
  const ready = Object.keys(COMMON).filter((name) => values[name]?.trim());
  $('coverText').textContent = ready.length === Object.keys(COMMON).length
    ? 'Ready for all the usual questions'
    : `Ready for ${ready.length} of ${Object.keys(COMMON).length} usual questions`;
  $('cover').replaceChildren(...Object.entries(COMMON).map(([name, text]) => make('li', {
    textContent: text, className: ready.includes(name) ? 'yes' : '', ariaLabel: `${text} ${ready.includes(name) ? 'Ready' : 'Not covered yet'}`,
  })));
}

/* Answers */
// Muted while it plays, so a loud earphone is not heard as a new question.
function whispering() {
  listener?.mute(true);
  say('Listen to your earphones', 1);
}
function yourTurn() {
  setMood(70);
  listener?.mute(false);
  if (!$('live').hidden) say(answer?.kind === 'answer' ? 'Your turn. Say it your way.' : 'Your turn', 2);
  settled();
}
const idle = () => say(listener ? 'Listening for a question' : 'Paused. Nothing is being heard.');

function show(result) {
  answer = result;
  turns.push({ heard: result.heard, line: result.line, kind: result.kind, language: result.language });
  $('heard').textContent = result.heard;
  $('heard').lang = result.language ?? '';
  showLanguage(result.language);
  setMood(35);
  $('kind').textContent = result.kind === 'answer' ? 'Say this' : 'Not in your details, so only you know';
  $('answer').textContent = result.line ?? 'Answer this in your own words.';
  $('answer').lang = result.kind === 'answer' ? result.language ?? '' : '';
  $('sayAs').textContent = $('means').textContent = '';
  clearChoices();
  $('repeat').disabled = true;
}
function clearChoices() {
  choices = null;
  listener?.expectNumber(false);
  $('options').replaceChildren();
}

async function translate(turn, { heard, line, language }) {
  const { asked, means, sayAs } = await api('/api/earpiece/meaning', { json: { heard, line, language, understands: details.understands } });
  if (turn !== asking) return;
  if (sayAs) $('sayAs').textContent = sayAs;
  // Their own words need no translating back.
  if (means && heard) $('means').textContent = `It means: ${means}`;
  if (asked) $('heard').append(make('small', { textContent: asked, lang: '' }));
}

// Keeps a chosen answer, so the same question is covered next time.
function remember(question, meaning) {
  const note = `Asked "${question.slice(0, 80)}": ${meaning}`;
  const joined = details.other?.trim() ? `${details.other.trim()}. ${note}` : note;
  if (joined.length > Number(form.elements.other.maxLength)) return;
  details.other = joined;
  if (sample) return;
  form.elements.other.value = joined;
  save(details);
  showCover();
}

// Whispers the best reply, first what it means and then how to say it. The others stay on screen in case it is not true.
async function suggest(turn, { heard, language }, explained) {
  $('options').replaceChildren(make('p', { className: 'note', textContent: 'Finding ways to answer…' }));
  const { speaksAs, understands, theySpeak, phone, ...facts } = details;
  const result = await api('/api/earpiece/suggest', { json: { heard, language, understands, speaksAs, facts } }).catch(() => null);
  if (turn !== asking) return;
  if (!result?.options.length) {
    clearChoices();
    await explained;
    if (turn === asking) yourTurn();
    return;
  }
  choices = result.options.map((option) => () => choose(option, heard, result.language));
  listener?.expectNumber(true);
  $('options').replaceChildren(
    make('p', { className: 'note', textContent: result.rude ? 'You do not have to answer that' : 'You will hear 1. If it is not true, say or tap another number' }),
    ...result.options.map((option, i) => make('button', {
      type: 'button',
      className: 'option',
      onclick: choices[i],
    }, make('b', { textContent: i + 1 }), make('span', { textContent: option.means }), ...(option.means === option.say ? [] : [make('small', { textContent: option.say, lang: result.language })]))),
  );
  const own = details.understands === 'en-IN' ? 'en-IN' : 'hi-IN';
  const [best] = result.options;
  // Lets the app recognise the guest saying it, instead of hearing a new question.
  answer = { ...answer, kind: 'answer', line: best.say, language: result.language };
  if (result.language === own) return void await speak(turn, '/api/earpiece/say', { line: best.say, language: own }, { finished: explained });
  let understood;
  const meaning = new Promise((resolve) => { understood = resolve; });
  await Promise.all([
    speak(turn, '/api/earpiece/say', { line: best.means, language: own, brisk: true }, { finished: explained, onSpoken: understood }),
    speak(turn, '/api/earpiece/say', { line: best.say, language: result.language }, { finished: meaning }),
  ]);
}

async function choose(option, heard, language) {
  const turn = nextTurn();
  answer = { ...answer, line: option.say, kind: 'answer', language };
  $('kind').textContent = 'Say this';
  $('answer').textContent = option.say;
  $('answer').lang = language;
  clearChoices();
  if (option.isFact) remember(heard, option.means);
  translate(turn, { heard: '', line: option.say, language }).catch(() => {});
  await speak(turn, '/api/earpiece/say', { line: option.say, language });
}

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
    const voice = player.start(onSpoken);
    try {
      voice.push(bytes.subarray(split + 1));
      for (let part = await reader.read(); !part.done; part = await reader.read()) voice.push(part.value);
    } finally {
      voice.end();
      $('repeat').disabled = false;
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
  return speak(turn, '/api/earpiece/say', { ...words, language }, {
    onResult({ heard, line }) {
      answer = { kind: 'answer', line, language };
      $('heard').textContent = `${title}: ${heard}`;
      showLanguage(language);
      $('kind').textContent = 'Say this';
      $('answer').textContent = line;
      $('answer').lang = language;
      $('sayAs').textContent = $('means').textContent = '';
      clearChoices();
      scrollTo(0, 0);
      translate(turn, { heard: '', line, language }).catch(() => {});
      return true;
    },
  });
}

function ask(question, options) {
  const turn = nextTurn();
  // Once they know what was asked, the choices follow straight on.
  let done;
  const explained = new Promise((resolve) => { done = resolve; });
  skipAhead = done;
  let offering = false;
  const { speaksAs, understands, theySpeak, ...facts } = details;
  return speak(turn, '/api/earpiece', {
    // The guest may be saying a number in their own language.
    ...question, facts, speaksAs, understands, theySpeak: choices ? '' : theySpeak, previous: answer?.kind === 'answer' ? answer.line : '',
  }, {
    ...options,
    onSpoken: () => (offering && turn === asking ? done() : yourTurn()),
    onResult(result) {
      const picked = question.audio && choices?.[numberSaid(result.heard)];
      if (picked) {
        picked();
        return false;
      }
      if (!result.asked) {
        idle();
        if (question.text) $('error').textContent = 'That did not sound like a question for you. Try wording it another way.';
        return false;
      }
      show(result);
      if (result.kind === 'answer') { if (result.language) translate(turn, result).catch(() => {}); } else {
        offering = true;
        suggest(turn, result, explained);
      }
      return true;
    },
  });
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
  onLevel: (level) => { $('level').firstElementChild.style.width = `${Math.min(100, level * 600)}%`; },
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
  $('level').firstElementChild.style.width = 0;
}
function pause(reason = '') {
  stopListening();
  idle();
  $('pause').textContent = 'Start listening';
  $('error').textContent = reason;
}

const devices = async (kind) => (await navigator.mediaDevices.enumerateDevices()).filter((device) => device.kind === kind);
const speakers = async () => (await devices('audiooutput')).filter(({ deviceId }) => !['default', 'communications'].includes(deviceId)).map(({ deviceId }) => deviceId);

let starting = false;
async function listen(deviceId) {
  if (starting) return;
  starting = true;
  calm();
  stopListening();
  say('Starting…');
  try {
    const next = await createListener({ deviceId, ...hearing });
    if ($('live').hidden) return next.stop();
    listener = next;
    listener.expectNumber(Boolean(choices));
    $('pause').textContent = 'Pause';
    idle();
    outputs = await speakers();
    const mics = await devices('audioinput');
    $('mic').replaceChildren(...mics.map((mic, i) => new Option(mic.label || `Microphone ${i + 1}`, mic.deviceId)));
    if (deviceId) $('mic').value = deviceId;
  } catch (error) {
    pause(explain(error));
  } finally {
    starting = false;
  }
  return undefined;
}

// If the earphones come out, the next answer would play aloud to the whole room.
navigator.mediaDevices?.addEventListener('devicechange', async () => {
  if (!listener) return;
  const now = await speakers();
  if (outputs.some((id) => !now.includes(id))) pause('Your earphones may have disconnected, so it stopped before anything played aloud. Check them, then start listening again.');
  outputs = now;
});
addEventListener('offline', () => { if (!$('live').hidden) $('error').textContent = 'You are offline. Answers will work again when you reconnect.'; });
addEventListener('online', calm);

/* Moving between screens */
async function keepAwake() {
  if (!document.hidden) wakeLock = await navigator.wakeLock?.request('screen').catch(() => null);
}
function go(next) {
  for (const id of ['setup', 'live', 'after']) $(id).hidden = id !== next;
  document.body.classList.toggle('listening', next === 'live');
  calm();
  scrollTo(0, 0);
}
function start(values, isSample, begin = listen) {
  details = values;
  sample = isSample;
  answer = null;
  turns = [];
  // Unlocks audio playback while we are inside a tap.
  player ??= createPlayer();
  player.unlock();
  $('sampleNote').hidden = !isSample;
  showGuest($('you'), values.speaksAs);
  showLanguage();
  $('heard').textContent = 'Put the phone or laptop on the table, facing them. When someone asks you something, the answer plays in your earphones.';
  $('kind').textContent = $('answer').textContent = $('sayAs').textContent = $('means').textContent = '';
  clearChoices();
  $('repeat').disabled = true;
  go('live');
  keepAwake();
  return begin();
}
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
async function watchMeeting() {
  stopListening();
  const mine = watching;
  const over = () => mine !== watching;
  $('pause').textContent = 'Stop';
  for (const { as, who, language, line } of MEETING) {
    const turn = nextTurn();
    $('kind').textContent = $('answer').textContent = $('sayAs').textContent = $('means').textContent = '';
    clearChoices();
    let heard;
    const asked = new Promise((resolve) => { heard = resolve; });
    await speak(turn, '/api/earpiece/say', { line, language, as }, {
      onResult() { $('heard').textContent = line; $('heard').lang = language; showLanguage(language); return true; },
      onPlay: () => say(`${who} asks in ${languageName(language)}`),
      onSpoken: () => heard(),
    });
    if (over()) return;
    if ($('error').textContent) return void pause($('error').textContent);
    await Promise.race([asked, wait(SETTLE_MS)]);
    if (over()) return;
    say('Thinking…');
    const answered = new Promise((resolve) => { settled = resolve; });
    await ask({ text: line });
    if (over()) return;
    if ($('error').textContent) return void pause($('error').textContent);
    await Promise.race([answered, wait(SETTLE_MS)]);
    if (!over()) await wait(ANSWER_MS);
    if (over()) return;
  }
  stopListening();
  say('That was a whole meeting. Finish to look back, or start listening and ask it yourself.', 2);
  $('pause').textContent = 'Start listening';
}
function leave(next) {
  stopListening();
  wakeLock?.release();
  wakeLock = null;
  go(next);
}

form.oninput = showCover;
form.onsubmit = (event) => {
  event.preventDefault();
  const values = readForm();
  if (!Object.keys(COMMON).some((name) => values[name]?.trim())) {
    $('error').textContent = 'Write at least one detail first, or try it with sample details.';
    form.elements.work.focus();
    return;
  }
  save(values);
  start(values, false);
};
$('sample').onclick = () => start({ ...SAMPLE }, true);
$('watch').onclick = () => start({ ...SAMPLE }, true, watchMeeting);
$('forget').onclick = () => {
  try { localStorage.removeItem(STORE); } catch { /* private browsing */ }
  form.reset();
  showCover();
  $('filled').textContent = 'Your details were deleted from this browser.';
  scrollTo(0, 0);
};
$('biodata').onchange = async (event) => { await fillFromFile(event.target, form, $('filled')); showCover(); };
$('tell').onclick = () => recordDetails($('tell'), form, $('filled'), showCover);
$('repeat').onclick = () => { if (player.again(yourTurn)) whispering(); };
$('pause').onclick = () => (listener || $('pause').textContent === 'Stop' ? pause() : listen($('mic').value));
$('edit').onclick = () => leave('setup');
$('again').onclick = () => go('setup');
$('mic').onchange = () => listen($('mic').value);
for (const button of document.querySelectorAll('[data-ask]')) button.onclick = () => { watching += 1; say('Thinking…'); ask({ text: button.dataset.ask }); };
$('typed').onsubmit = (event) => {
  event.preventDefault();
  const text = event.target.elements.text.value.trim();
  if (!text) return;
  watching += 1;
  say('Thinking…');
  ask({ text });
  event.target.reset();
};
addEventListener('keydown', ({ key, target }) => {
  if (!$('live').hidden && !target.matches('input, select, textarea')) choices?.[Number(key) - 1]?.();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden || $('live').hidden) return;
  player?.unlock();
  keepAwake();
  // Phones cut the microphone when the screen locks or another app opens.
  if (listener && !listener.alive()) listen($('mic').value);
});

/* Looking back */
const list = (title, items) => (items.length ? [make('h2', { textContent: title }), make('ul', {}, ...items.map((textContent) => make('li', { textContent })))] : []);
async function lookBack() {
  $('lists').replaceChildren();
  $('replyText').textContent = $('replyMeans').textContent = '';
  $('replyCopy').hidden = true;
  $('replyLanguage').value = turns.findLast((past) => past.language)?.language ?? (details.theySpeak || details.understands);
  $('retryAfter').hidden = true;
  calm();
  if (!turns.length) return void ($('summary').textContent = 'Nobody asked anything this time.');
  $('summary').textContent = 'Looking back…';
  try {
    const result = await api('/api/debrief', { json: { turns, understands: details.understands } });
    $('summary').textContent = result.summary;
    $('lists').replaceChildren(
      ...list('Not in your details yet', result.alone.map((heard) => turns.find((past) => past.heard === heard && past.kind === 'question')?.line || heard)),
      ...list('They may ask next', result.prepare),
      ...list('You could ask them', result.askThem),
    );
  } catch (error) {
    $('summary').textContent = `${turns.length} ${turns.length === 1 ? 'question was' : 'questions were'} asked.`;
    $('retryAfter').hidden = false;
    fail(error);
  }
  return undefined;
}
$('finish').onclick = () => { leave('after'); lookBack(); };
$('retryAfter').onclick = lookBack;
renderDeck($('deck'), (line) => sayForMe({ line, from: 'en-IN' }, 'You can ask'));
$('own').onsubmit = (event) => {
  event.preventDefault();
  const line = event.target.elements.text.value.trim();
  if (!line) return;
  sayForMe({ line, from: details.understands }, 'You want to say');
  event.target.reset();
};
$('speakUp').onclick = () => toggleRecording($('speakUp'), {
  limitMs: SPEAK_MS,
  recordingLabel: 'Done',
  onStart() {
    // The guest's own voice must not be taken for a question.
    watching += 1;
    nextTurn();
    player.stop();
    listener?.mute(true);
    say('Say it in your own language, then tap Done');
  },
  async onDone(clip) { sayForMe({ audio: await toBase64(clip), type: clip.type }, 'You want to say'); },
  onFail(error) { listener?.mute(false); idle(); fail(error); },
});
let writing = 0;
for (const button of document.querySelectorAll('[data-wish]')) {
  button.onclick = async () => {
    const turn = ++writing;
    calm();
    $('replyText').textContent = 'Writing…';
    $('replyMeans').textContent = '';
    $('replyCopy').hidden = true;
    try {
      const { understands, speaksAs } = details;
      const { text, means, language } = await api('/api/message', { json: { wish: button.dataset.wish, language: $('replyLanguage').value, understands, speaksAs } });
      if (turn !== writing) return;
      $('replyText').textContent = text;
      $('replyText').lang = language;
      $('replyMeans').textContent = means ? `It means: ${means}` : '';
      $('replyCopy').textContent = 'Copy the message';
      $('replyCopy').hidden = false;
    } catch (error) {
      if (turn !== writing) return;
      $('replyText').textContent = '';
      fail(error);
    }
  };
}
$('replyCopy').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('replyText').textContent);
    $('replyCopy').textContent = 'Copied';
  } catch {
    $('error').textContent = 'It could not be copied. Select the text and copy it yourself.';
  }
};

fillLanguages(form.elements.theySpeak);
fillLanguages($('replyLanguage'), 'hi-IN');
try {
  const saved = JSON.parse(localStorage.getItem(STORE) ?? '{}');
  for (const [name, value] of Object.entries(saved)) if (form.elements[name]) form.elements[name].value = value;
} catch { /* nothing saved */ }
if (location.hash === '#watch') $('watch').focus();
showCover();
