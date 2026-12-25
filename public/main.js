import { record } from './recorder.js';

const RAMBLE_MS = 18_000;
const $ = (id) => document.getElementById(id);
const voice = new Audio();
const VERDICTS = {
  yes: 'He offered you another samosa. That is a yes.',
  thinking: '“We will think and call.” You know what that means.',
  walkout: 'He ended the meeting early.',
};
const LABELS = { direct: 'answered the question', specific: 'gave something concrete', respectful: 'stayed respectful', humble: 'did not show off' };

let meeting = null;
let turns = [];
let busy = false;
let recording = null;

const element = (tag, text, className = '') => Object.assign(document.createElement(tag), { textContent: text, className });
const signed = (n) => (n > 0 ? `+${n}` : String(n));

async function send(path, body, type = 'application/json') {
  const response = await fetch(`/api/meetings${path}`, {
    method: 'POST',
    headers: { 'content-type': type },
    body: type === 'application/json' ? JSON.stringify(body ?? {}) : body,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}

function play({ audio }) {
  if (!audio) return Promise.resolve();
  voice.src = `data:audio/mpeg;base64,${audio}`;
  return new Promise((resolve) => {
    voice.onended = voice.onerror = voice.onpause = resolve;
    voice.play().catch(resolve);
  });
}

function showMood(mood) {
  $('mood').value = mood;
  $('moodLabel').textContent = `His mood: ${mood} out of 100`;
  const tilt = Math.round((50 - mood) / 6);
  $('brows').setAttribute('d', `M78 ${74 - tilt}L112 ${74 + tilt}M128 ${74 + tilt}L162 ${74 - tilt}`);
  $('mouth').setAttribute('d', `M102 148Q120 ${148 + (mood - 50) / 3} 138 148`);
}

function setBusy(value, status = '') {
  busy = value;
  $('status').textContent = status;
  $('speak').disabled = value && !recording;
  $('speak').textContent = recording ? 'I have finished' : 'Answer him';
  $('speak').classList.toggle('live', Boolean(recording));
}

// Records one answer, or returns null when nothing was said.
async function listen(onRamble, rambleMs = RAMBLE_MS) {
  voice.pause();
  recording = await record({ rambleMs, onRamble });
  setBusy(true, 'Listening. Pause when you are done.');
  try {
    const result = await recording.done;
    return result.spoke ? result : null;
  } finally {
    recording = null;
  }
}

async function attempt(work) {
  if (busy) return;
  $('error').textContent = '';
  setBusy(true);
  try {
    await work();
    setBusy(false, $('status').dataset.score ?? '');
  } catch (error) {
    $('error').textContent = error.name === 'NotAllowedError' ? 'Allow the microphone to answer, or type instead.' : error.message;
  } finally {
    recording = null;
    if (busy) setBusy(false);
  }
}

async function submit(body, type, interrupted = false) {
  setBusy(true, 'He is thinking about that…');
  const result = await send(`/${meeting.id}/answer${interrupted ? '?interrupted' : ''}`, body, type);
  turns.push(result.turn);
  showMood(result.mood);
  $('line').textContent = result.line;
  $('status').dataset.score = $('status').textContent = result.turn.marks ? `That answer: ${signed(result.turn.change)}` : 'That answer could not be scored.';
  if (result.verdict) showReplay(result);
  // Not awaited, so the guest can answer over him.
  play(result);
}

function speak() {
  if (recording) return recording.stop();
  return attempt(async () => {
    let cutOff = Promise.resolve();
    const result = await listen(() => {
      $('line').textContent = meeting.interruption.line;
      cutOff = play(meeting.interruption);
    });
    if (!result) throw new Error('He could not hear you. Speak a little louder.');
    await cutOff;
    await submit(result.clip, result.clip.type || 'audio/webm', result.interrupted);
  });
}

function describe(marks) {
  if (!marks) return 'Not scored.';
  const missed = Object.keys(LABELS).filter((id) => marks[id] < 0.5).map((id) => LABELS[id]);
  return missed.length ? `Missing: ${missed.join(', ')}.` : 'All four boxes ticked.';
}

function retryButton(index) {
  const button = element('button', 'Try this answer again');
  const result = element('p', '');
  button.onclick = () => {
    if (recording) return recording.stop();
    return attempt(async () => {
      button.textContent = 'I have finished';
      try {
        const answer = await listen(() => {});
        if (!answer) throw new Error('He could not hear you. Speak a little louder.');
        result.textContent = 'Scoring…';
        const scored = await send(`/${meeting.id}/retry/${index}`, answer.clip, answer.clip.type || 'audio/webm');
        result.textContent = `Before ${signed(scored.before)}, now ${signed(scored.change)}. ${describe(scored.marks)}`;
      } catch (error) {
        result.textContent = error.message;
      } finally {
        button.textContent = 'Try this answer again';
      }
    });
  };
  return [button, result];
}

function coachButton(index) {
  const button = element('button', 'What should I have said?', 'plain');
  const advice = element('p', '');
  button.onclick = () => attempt(async () => {
    advice.textContent = 'Thinking…';
    try {
      const coaching = await send(`/${meeting.id}/coach/${index}`);
      advice.textContent = `${coaching.why} Try: “${coaching.try_saying}”`;
    } catch (error) {
      advice.textContent = error.message;
    }
  });
  return [button, advice];
}

function showReplay({ verdict, weakest }) {
  $('speak').hidden = $('typed').hidden = true;
  $('verdict').textContent = VERDICTS[verdict];
  $('turns').replaceChildren(...turns.map((turn, index) => {
    const worst = index === weakest && turn.change < 0;
    const item = element('li', '', worst ? 'worst' : '');
    const [retry, result] = retryButton(index);
    const [coach, advice] = coachButton(index);
    const actions = element('div', '', 'actions');
    actions.append(retry, coach);
    item.append(
      element('span', turn.marks ? signed(turn.change) : '–', 'change'),
      element('b', worst ? `You lost him here: ${turn.question}` : turn.question),
      element('p', `You said: ${turn.heard}`),
      element('p', `${turn.interrupted ? 'He had to cut you off. ' : ''}${describe(turn.marks)}`, 'marks'),
      actions, result, advice,
    );
    return item;
  }));
  $('replay').hidden = false;
}

$('join').onsubmit = async (event) => {
  event.preventDefault();
  const button = event.target.querySelector('button');
  button.disabled = true;
  button.textContent = 'He is coming to the door…';
  // Unlocks audio playback while we are inside a click.
  voice.play().catch(() => {});
  try {
    meeting = await send('', Object.fromEntries(new FormData(event.target)));
    $('entry').hidden = true;
    $('room').hidden = false;
    showMood(meeting.mood);
    $('line').textContent = meeting.opening.line;
    play(meeting.opening);
  } catch (error) {
    button.disabled = false;
    button.textContent = error.message;
  }
};
$('speak').onclick = speak;
$('typed').onsubmit = (event) => {
  event.preventDefault();
  const { text } = Object.fromEntries(new FormData(event.target));
  if (!text.trim()) return;
  attempt(async () => {
    await submit({ text });
    event.target.reset();
  });
};
$('again').onclick = () => location.reload();
