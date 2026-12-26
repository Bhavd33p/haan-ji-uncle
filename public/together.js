import { createHear } from './hear.js';
import { fillLanguages } from './languages-menu.js';
import { languageName } from './languages.js';
import { toggleRecording } from './record.js';
import { TOPICS } from './topics.js';
import { $, api, explain, make } from './ui.js';

const SPEAK_MS = 25_000;
const EXAMPLE = [
  { language: 'hi-IN', speaksAs: 'man', answers: {
    work: 'मैं अपनी नौकरी जारी रखूँगा और चाहता हूँ कि मेरी पत्नी भी काम करे।', home: 'मैं अपने माता-पिता के साथ जयपुर में रहना चाहता हूँ।',
    money: 'दोनों की कमाई से घर चले और दोनों के माता-पिता की मदद हो।', children: 'हाँ, पर दो-तीन साल बाद।', parents: 'माता-पिता की बात सुनूँगा, पर आख़िरी फ़ैसला हम दोनों का होगा।', tell: 'मुझ पर पढ़ाई का चार लाख का कर्ज़ है।',
    housework: 'मुझे खाना बनाना नहीं आता, इसके बारे में सोचा नहीं है।', fixed: 'मैं शाकाहारी हूँ और घर में मांस नहीं चाहता।' } },
  { language: 'ta-IN', speaksAs: 'woman', answers: {
    work: 'நான் கல்யாணத்துக்குப் பிறகும் வேலைக்குப் போக விரும்புகிறேன்.', home: 'எனக்கு சென்னையில் தனியாக வாழ வேண்டும், நாங்கள் இருவர் மட்டும்.',
    money: 'இருவரும் சேர்ந்து வீட்டுச் செலவைப் பார்க்கலாம், இருவரின் பெற்றோருக்கும் உதவலாம்.', children: 'ஆமாம், இரண்டு மூன்று வருடங்களுக்குப் பிறகு.', parents: 'பெற்றோர் சொல்வதைக் கேட்போம், ஆனால் முடிவு நம் இருவருடையது.', tell: 'எனக்கு தைராய்டு இருக்கிறது, தினமும் மாத்திரை சாப்பிடுகிறேன்.',
    housework: 'சமையலும் வீட்டு வேலையும் சரிபாதியாகப் பகிர வேண்டும்.', fixed: 'நான் வாரம் ஒருமுறை மீன் சாப்பிடுவேன், அதை விட முடியாது.' } },
];
const VERDICTS = { agree: 'You both want the same', differ: 'Talk about this', undecided: 'Not decided yet', shared: 'What each of you wants the other to know', skipped: 'Not answered by both of you, so it is not shown' };
const SCREENS = ['begin', 'turn', 'pass', 'result'];

let people = [];
let person = 0;
let step = 0;
let asked = 0;
let recording = false;
const questions = new Map();
const say = (text) => { $('status').textContent = text; };
const fail = (error) => { say(''); $('error').textContent = explain(error); };
const { hear, stop } = createHear(fail);

function go(screen, heading) {
  for (const id of SCREENS) $(id).hidden = id !== screen;
  $('error').textContent = '';
  say('');
  scrollTo(0, 0);
  $(heading)?.focus({ preventScroll: true });
}

// Every question and fixed line is written in English and shown in the reader's language.
async function inLanguage(text, language) {
  const byHand = language === 'hi-IN' && TOPICS.find((topic) => topic.ask === text)?.hi;
  if (byHand) return byHand;
  if (language === 'en-IN') return text;
  const key = `${language}:${text}`;
  if (!questions.has(key)) questions.set(key, api('/api/together/words', { json: { text, language } }).then((result) => result.text));
  return questions.get(key).catch((error) => { questions.delete(key); throw error; });
}

async function ask() {
  asked += 1;
  const turn = asked;
  const { language, answers } = people[person];
  const topic = TOPICS[step];
  $('who').textContent = `${person === 0 ? 'First person' : 'Second person'}, ${languageName(language)}. Question ${step + 1} of ${TOPICS.length}`;
  $('far').style.width = `${(step / TOPICS.length) * 100}%`;
  $('question').textContent = topic.ask;
  $('question').lang = 'en';
  $('english').textContent = '';
  $('words').value = answers[topic.id] ?? '';
  $('words').lang = language;
  $('back').hidden = step === 0;
  $('next').textContent = step === TOPICS.length - 1 ? 'Finish' : 'Next';
  go('turn', 'question');
  try {
    const text = await inLanguage(topic.ask, language);
    if (turn !== asked || language === 'en-IN') return;
    $('question').textContent = text;
    $('question').lang = language;
    $('english').textContent = topic.ask;
  } catch { /* the English question is already there */ }
  if (TOPICS[step + 1] && turn === asked) inLanguage(TOPICS[step + 1].ask, language).catch(() => {});
}

async function move(by) {
  if (recording) return;
  stop();
  step += by;
  if (step < TOPICS.length) return void ask();
  asked += 1;
  if (person === 1) return void compare();
  const { language } = people[1];
  $('passTheirs').textContent = '';
  $('words').value = '';
  go('pass', 'passTitle');
  const text = await inLanguage('It is your turn. Answer eight questions alone, in your own language. You can skip any question.', language).catch(() => '');
  $('passTheirs').textContent = text;
  $('passTheirs').lang = language;
}

function card({ id, verdict, answers, talk }) {
  const { title } = TOPICS.find((topic) => topic.id === id);
  const parts = [make('h2', { textContent: title }), make('p', { className: `verdict ${verdict}`, textContent: VERDICTS[verdict] })];
  if (answers) {
    parts.push(make('div', { className: 'both' }, ...answers.map(({ said, translated }, i) => make('div', {},
      make('b', { textContent: i === 0 ? 'First person' : 'Second person' }),
      make('p', { textContent: said, lang: people[i].language }),
      ...(translated === said ? [] : [make('p', { textContent: translated, lang: people[1 - i].language })])))));
  }
  if (talk?.length) {
    const lines = talk.map((text, i) => ({ text, language: people[i].language })).filter(({ text }, i, all) => all.findIndex((other) => other.text === text) === i);
    parts.push(make('div', { className: 'ask-both' }, make('b', { textContent: 'Ask each other' }), ...lines.map(({ text, language }) => {
      const button = make('button', { type: 'button', className: 'link', textContent: 'Hear it', ariaLabel: `Hear it in ${languageName(language)}` });
      button.onclick = () => hear(text, language);
      return make('p', {}, make('span', { textContent: text, lang: language }), ' ', button);
    })));
  }
  return make('section', { className: 'topic' }, ...parts);
}

async function compare() {
  go('result', 'resultTitle');
  $('resultTitle').textContent = 'Comparing your answers…';
  $('resultText').textContent = '';
  $('topics').replaceChildren();
  $('restart').hidden = true;
  try {
    const { topics } = await api('/api/together', { json: { first: people[0], second: people[1] }, timeoutMs: 45_000 });
    const count = (verdict) => topics.filter((topic) => topic.verdict === verdict).length;
    const open = count('differ') + count('undecided');
    $('resultTitle').textContent = 'Where you stand';
    $('resultText').textContent = `You want the same on ${count('agree')} of ${count('agree') + open} topics. ${open === 0 ? 'Nothing else came up.' : `${open} to talk about, and now you know which.`}`;
    const order = ['shared', 'differ', 'undecided', 'agree', 'skipped'];
    $('topics').replaceChildren(...topics.toSorted((a, b) => order.indexOf(a.verdict) - order.indexOf(b.verdict)).map(card));
  } catch (error) {
    $('resultTitle').textContent = 'Your answers were not compared';
    fail(error);
    const again = make('button', { textContent: 'Try again' });
    again.onclick = compare;
    $('topics').replaceChildren(again);
  } finally {
    $('restart').hidden = false;
  }
}

function keep() { people[person].answers[TOPICS[step].id] = $('words').value.trim(); }

$('couple').onsubmit = (event) => {
  event.preventDefault();
  people = ['first', 'second'].map((one) => ({ language: $(`${one}Language`).value, speaksAs: $(`${one}As`).value, answers: {} }));
  person = 0;
  step = 0;
  ask();
};
$('example').onclick = () => { people = structuredClone(EXAMPLE); compare(); };
$('reply').onsubmit = (event) => {
  event.preventDefault();
  if (recording) return;
  if (!$('words').value.trim()) { $('error').textContent = 'Speak or type an answer, or tap Skip.'; return; }
  keep();
  move(1);
};
$('skip').onclick = () => { if (recording) return; people[person].answers[TOPICS[step].id] = ''; move(1); };
$('back').onclick = () => { if (recording) return; keep(); move(-1); };
$('ready').onclick = () => { person = 1; step = 0; ask(); };
$('restart').onclick = () => { stop(); people = []; $('topics').replaceChildren(); go('begin'); };
$('listen').onclick = async () => {
  if (recording) return;
  const { language } = people[person];
  const turn = asked;
  try {
    const text = await inLanguage(TOPICS[step].ask, language);
    if (turn === asked && !recording) hear(text, language);
  } catch (error) { fail(error); }
};
$('speak').onclick = () => {
  stop();
  return toggleRecording($('speak'), {
    limitMs: SPEAK_MS,
    recordingLabel: 'Done speaking',
    onStart() { recording = true; $('error').textContent = ''; say('Listening. Tap when you are done.'); },
    async onDone(clip) {
      const turn = asked;
      say('Writing it down…');
      $('speak').disabled = true;
      try {
        const { text } = await api(`/api/together/hear?language=${people[person].language}`, { method: 'POST', headers: { 'content-type': clip.type }, body: clip });
        if (turn !== asked) return;
        $('words').value = [$('words').value.trim(), text].filter(Boolean).join(' ').slice(0, $('words').maxLength);
        say('Check that it is right, then go on.');
      } catch (error) {
        fail(error);
      } finally {
        recording = false;
        $('speak').disabled = false;
      }
    },
    onFail(error) { recording = false; fail(error); },
  });
};
fillLanguages($('firstLanguage'), 'hi-IN');
fillLanguages($('secondLanguage'), 'ta-IN');
