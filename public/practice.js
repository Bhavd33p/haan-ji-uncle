import { record } from './recorder.js';
import { setMood, showPerson } from './sharma.js';
import { $, api, explain, make } from './ui.js';

const RAMBLE_MS = 18_000;
const voice = new Audio();
const PEOPLE = {
  father: { name: 'Sharma ji', about: 'He is strict, he is funny, and he has already heard about you from the neighbours.', yes: 'Sharma ji offered you another samosa. That is a yes.' },
  mother: { name: 'Sunita ji', about: 'She is warm, she keeps feeding you, and every sweet question is a test.', yes: 'Sunita ji is sending you home with laddoos. That is a yes.' },
  aunty: { name: 'Pinky aunty', about: 'She asks what everyone else is only thinking, and she wants details.', yes: 'Pinky aunty is already phoning everyone. That is a yes.' },
};
const VERDICTS = {
  yes: () => host.yes,
  thinking: () => '“We will think and call.” You know what that means.',
  walkout: () => `${host.name} ended the meeting early.`,
};
const LABELS = { direct: 'answered the question', specific: 'gave something concrete', respectful: 'stayed respectful', humble: 'did not show off' };

let host = PEOPLE.father;
let meeting = null;
let turns = [];
let busy = false;
let recording = null;

const element = (tag, textContent, className = '') => make(tag, { textContent, className });
const signed = (n) => (n > 0 ? `+${n}` : String(n));

const send = (path, body, type = 'application/json') => api(`/api/meetings${path}`, type === 'application/json'
  ? { json: body ?? {} }
  : { method: 'POST', headers: { 'content-type': type }, body });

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
  $('moodLabel').textContent = `${host.name}’s mood: ${mood} out of 100`;
  setMood(mood);
}

function setBusy(value, status = '') {
  busy = value;
  $('status').textContent = status;
  $('speak').disabled = value && !recording;
  $('speak').textContent = recording ? 'I have finished' : 'Answer';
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
    $('error').textContent = explain(error);
  } finally {
    recording = null;
    if (busy) setBusy(false);
  }
}

async function submit(body, type, interrupted = false) {
  setBusy(true, `${host.name} is thinking about that…`);
  const result = await send(`/${meeting.id}/answer${interrupted ? '?interrupted' : ''}`, body, type);
  turns.push(result.turn);
  showMood(result.mood);
  $('line').textContent = result.line;
  $('status').dataset.score = $('status').textContent = result.turn.marks ? `That answer: ${signed(result.turn.change)}` : 'That answer could not be scored.';
  if (result.verdict) showReplay(result);
  // Not awaited, so the guest can answer over them.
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
    if (!result) throw new Error('Nothing was heard. Speak a little louder.');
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
        if (!answer) throw new Error('Nothing was heard. Speak a little louder.');
        result.textContent = 'Scoring…';
        const scored = await send(`/${meeting.id}/retry/${index}`, answer.clip, answer.clip.type || 'audio/webm');
        result.textContent = `Before ${signed(scored.before)}, now ${signed(scored.change)}. ${describe(scored.marks)}`;
      } catch (error) {
        result.textContent = explain(error);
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
      advice.textContent = explain(error);
    }
  });
  return [button, advice];
}

function showReplay({ verdict, weakest }) {
  $('room').hidden = true;
  $('verdict').textContent = VERDICTS[verdict]();
  $('turns').replaceChildren(...turns.map((turn, index) => {
    const worst = index === weakest && turn.change < 0;
    const item = element('li', '', worst ? 'worst' : '');
    const [retry, result] = retryButton(index);
    const [coach, advice] = coachButton(index);
    const actions = element('div', '', 'actions');
    actions.append(retry, coach);
    item.append(
      element('span', turn.marks ? signed(turn.change) : '–', `change${turn.change < 0 ? ' low' : ''}`),
      element('b', worst ? `This one hurt you: ${turn.question}` : turn.question),
      element('p', `You said: ${turn.heard}`),
      element('p', `${turn.interrupted ? 'You were cut off for talking too long. ' : ''}${describe(turn.marks)}`, 'marks'),
      actions, result, advice,
    );
    return item;
  }));
  $('replay').hidden = false;
  $('verdict').focus();
}

for (const choice of $('join').elements.person) {
  choice.onchange = () => {
    host = PEOPLE[choice.value];
    $('about').textContent = host.about;
    showPerson(choice.value);
  };
}
$('join').onsubmit = async (event) => {
  event.preventDefault();
  const button = event.target.querySelector('button');
  const label = button.textContent;
  $('entryError').textContent = '';
  button.disabled = true;
  button.textContent = `${host.name} is coming to the door…`;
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
    button.textContent = label;
    $('entryError').textContent = explain(error);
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
// A browser may restore the last choice after a reload.
$('join').elements.person.forEach((choice) => { if (choice.checked) choice.onchange(); });
$('again').onclick = () => location.reload();
