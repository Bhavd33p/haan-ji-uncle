import { fillLanguages } from './languages-menu.js';
import { createPlayer } from './player.js';
import { $, api, explain, make } from './ui.js';

const POLL_MS = 2000;
const TRIES = 45;
const form = $('visit');
const say = (text) => { $('visitStatus').textContent = text; };
const progress = (share) => { $('visitBar').firstElementChild.style.width = `${share * 100}%`; };
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
let player = null;
let playing = 0;

async function hear(line, language) {
  playing += 1;
  const turn = playing;
  player ??= createPlayer();
  player.unlock();
  player.stop();
  try {
    const response = await fetch('/api/earpiece/say', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ line, language }), signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error);
    const bytes = new Uint8Array(await response.arrayBuffer());
    // The first line is JSON; the voice follows it.
    if (turn === playing) { const voice = player.start(); voice.push(bytes.slice(bytes.indexOf(10) + 1)); voice.end(); }
  } catch (error) {
    say(explain(error));
  }
}

function phraseCard({ say: line, sounds_like: sounds, means }, language) {
  const button = make('button', { type: 'button', className: 'chip', textContent: 'Hear it' });
  button.setAttribute('aria-label', `Hear it: ${means}`);
  button.onclick = () => hear(line, language);
  return make('div', { className: 'phrase' }, make('p', { className: 'say', lang: language, textContent: line }), make('p', { textContent: sounds }), make('small', { textContent: means }), button);
}
const block = (title, ...children) => make('section', {}, make('h2', { textContent: title }), ...children);
const bullets = (items) => make('ul', {}, ...items.map((item) => make('li', { textContent: item })));

function show({ guide, sources }, place, language) {
  const links = sources.map(({ title, url }) => make('li', {}, make('a', { href: url, textContent: title, target: '_blank', rel: 'noopener noreferrer' })));
  $('guide').replaceChildren(
    block('At the door', phraseCard(guide.greeting, language), make('p', { textContent: guide.how })),
    ...[['Take with you', guide.bring], [`Ask them about ${place}`, guide.talk_about], ['When food comes', guide.table]].filter(([, items]) => items.length).map(([title, items]) => block(title, bullets(items))),
    block('Three lines to learn', ...guide.phrases.map((phrase) => phraseCard(phrase, language))),
    ...(links.length ? [block('Pages it read', make('ul', { className: 'sources' }, ...links))] : []),
    make('div', { className: 'actions' }, make('a', { className: 'button', href: 'practice.html', textContent: 'Now practise' }), make('a', { className: 'button plain', href: 'earpiece.html', textContent: 'Set up the earpiece' })),
  );
  $('guide').hidden = false;
}

async function finish(job) {
  let misses = 0;
  for (let tries = 1; tries <= TRIES; tries += 1) {
    await wait(POLL_MS);
    progress(Math.min(0.95, tries / 14));
    if (tries === 4) say('Reading about the food, sweets and places people are proud of…');
    if (tries === 9) say('Writing your guide…');
    let result;
    try {
      result = await api(`/api/visit/${job}`);
      misses = 0;
    } catch (error) {
      // One dropped request should not lose work that is still going on.
      misses += 1;
      if (misses > 3) throw error;
      continue;
    }
    if (result.status === 'done') return result;
    if (result.status === 'unknown') throw new Error('That place was not found. Check the spelling, or try the state.');
    if (result.status === 'failed') throw new Error('The search did not finish. Try again.');
  }
  throw new Error('It is taking too long. Try again in a minute.');
}

form.onsubmit = async (event) => {
  event.preventDefault();
  const place = form.elements.place.value.trim();
  const language = form.elements.language.value;
  const controls = [...document.querySelectorAll('#visit button, #visit input, #visit select')];
  controls.forEach((control) => { control.disabled = true; });
  $('guide').hidden = true;
  $('visitBar').hidden = false;
  progress(0.03);
  say(`Searching the web for ${place}. This takes about 25 seconds.`);
  try {
    const { job } = await api('/api/visit', { json: { place, language } });
    show(await finish(job), place, language);
    say('Ready. Tap a line to hear how it sounds.');
    $('guide').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  } catch (error) {
    say(explain(error));
  } finally {
    $('visitBar').hidden = true;
    controls.forEach((control) => { control.disabled = false; });
  }
};
document.querySelectorAll('[data-place]').forEach((chip) => {
  chip.onclick = () => { form.elements.place.value = chip.dataset.place; form.elements.language.value = chip.dataset.language; form.requestSubmit(); };
});
fillLanguages($('visitLanguage'), 'hi-IN');
