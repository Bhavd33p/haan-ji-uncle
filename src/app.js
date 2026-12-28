import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { debrief } from './debrief.js';
import { isLanguage, ownLanguage, PRACTICE } from '../shared/languages.js';
import { readFacts, readPhone } from './earpiece.js';
import { createInEar } from './in-ear.js';
import { HttpError, readBody, readJson, sendJson, sendStatic } from './http.js';
import { explainAnswer } from './meaning.js';
import * as rules from './meeting.js';
import { createHost } from './host.js';
import { linesFor, PEOPLE } from './people.js';
import { SarvamError } from './sarvam.js';
import { writeMessage } from './message.js';
import { createPolite } from './polite.js';
import { suggestAnswers } from './suggest.js';
import { compare } from './together.js';

const PUBLIC = fileURLToPath(new URL('../dist/', import.meta.url));
const MAX_AUDIO_BYTES = 2_000_000;
const MAX_EARPIECE_BYTES = 2_800_000;
const MAX_DOCUMENT_BYTES = 8_000_000;
const DOCUMENTS = ['application/pdf', 'image/jpeg', 'image/png'];
const MAX_MEETINGS = 1000;
const MEETING_TTL_MS = 60 * 60 * 1000;

const UPSTREAM = {
  402: 'This app has run out of Sarvam credits.',
  403: 'This app cannot reach Sarvam. Its key needs checking.',
  429: 'Sarvam is busy. Wait a few seconds and try again.',
};

// Keeps his reaction from running into the next question when it is spoken.
const asSentence = (line) => (/[।.!?…]$/.test(line) ? line : `${line}.`);

export function createApp({ sarvam, whisper, details, introduction, agent, call, whisperVoice, spend = () => {}, trustProxy = false, now = Date.now, log = console.error }) {
  const inEar = createInEar({ sarvam, voice: whisperVoice, log });
  const politely = createPolite({ sarvam });
  const meetings = new Map();

  async function hear(request, language) {
    const type = request.headers['content-type'] ?? '';
    let heard;
    if (type.startsWith('application/json')) heard = String((await readJson(request)).text ?? '').slice(0, 1500);
    else if (/^(audio|video)\//.test(type)) {
      const audio = await readBody(request, MAX_AUDIO_BYTES);
      if (audio.length === 0) throw new HttpError(400, 'The recording is empty');
      heard = (await sarvam.transcribe(audio, type, isLanguage(language) ? language : undefined)).text;
    } else throw new HttpError(415, 'Send a recording');
    if (!heard.trim()) throw new HttpError(422, 'Nothing was heard. Speak a little louder.');
    return heard.trim();
  }

  async function open(request) {
    for (const [id, meeting] of meetings) if (now() - meeting.touched > MEETING_TTL_MS) meetings.delete(id);
    if (meetings.size >= MAX_MEETINGS) throw new HttpError(503, 'The family is busy. Try again soon.');
    const body = await readJson(request);
    const name = String(body.name ?? '').trim().slice(0, 40);
    const person = Object.hasOwn(PEOPLE, body.person ?? 'father') ? body.person ?? 'father' : null;
    if (!person) throw new HttpError(400, 'Choose who to practise with');
    const language = body.language ?? 'hi-IN';
    if (!PRACTICE.includes(language)) throw new HttpError(400, 'Choose a language they can speak');
    if (!name) throw new HttpError(400, 'Enter your name');
    const id = randomUUID();
    const meeting = { ...rules.createMeeting({ name, person, language }), touched: now() };
    meetings.set(id, meeting);
    const host = hostOf(meeting);
    const welcome = (code) => `${linesFor(person, code).welcome.replace('{name}', () => name)} ${rules.currentQuestion(meeting, code)}`;
    const [opening, interruption] = await Promise.all([
      host.say(welcome(language)),
      host.say(linesFor(person, language).interruption),
    ]);
    if (language !== 'en-IN') {
      opening.means = welcome('en-IN');
      interruption.means = linesFor(person, 'en-IN').interruption;
    }
    return { id, mood: meeting.mood, total: rules.questionsFor(meeting).length, opening, interruption };
  }

  async function answer(meeting, request, interrupted) {
    const host = hostOf(meeting);
    if (meeting.done) throw new HttpError(409, 'This meeting is over');
    const question = rules.currentQuestion(meeting);
    const heard = await hear(request);
    const last = meeting.turns.length === rules.questionsFor(meeting).length - 1;
    const [marks, reaction] = await Promise.all([
      host.mark(question, heard),
      last ? null : host.react(question, heard, meeting.mood),
    ]);
    const turn = rules.recordAnswer(meeting, { heard, marks, interrupted });
    const verdict = meeting.done ? rules.verdict(meeting) : null;
    const improvised = verdict ? await host.close(heard, verdict) : asSentence(reaction);
    const [spoken, meaning] = await Promise.all([
      host.say(verdict ? improvised : `${improvised} ${rules.currentQuestion(meeting)}`),
      host.meaning(improvised),
    ]);
    const next = verdict || meeting.language === 'en-IN' ? '' : rules.currentQuestion(meeting, 'en-IN');
    return { turn, mood: meeting.mood, verdict, weakest: verdict && rules.weakestTurn(meeting), ...spoken, means: `${meaning} ${next}`.trim() };
  }

  function findTurn(meeting, index) {
    const turn = meeting.turns[index];
    if (!turn || !meeting.done) throw new HttpError(409, 'Finish the meeting first');
    return turn;
  }

  async function retry(meeting, request, index) {
    const before = findTurn(meeting, index);
    const heard = await hear(request);
    const marks = await hostOf(meeting).mark(before.question, heard);
    if (!marks) throw new HttpError(502, 'Scoring is not available. Try again.');
    return { heard, marks, change: rules.moodChange(marks, false), before: before.change };
  }

  // One request at a time, so a double tap cannot answer two questions.
  async function exclusively(meeting, work) {
    if (meeting.busy) throw new HttpError(409, 'The last answer is still being heard');
    meeting.busy = true;
    try {
      return await work();
    } finally {
      meeting.busy = false;
    }
  }

  // One thing said in the room, with the guest's facts. Nothing is kept after the reply.
  async function earpiece(request) {
    const body = await readJson(request, MAX_EARPIECE_BYTES);
    let heard = { text: String(body.text ?? '').slice(0, 800), language: body.language ?? null };
    if (body.audio) {
      if (!/^audio\/[\w-]+/.test(body.type ?? '')) throw new HttpError(415, 'Send a recording');
      heard = await sarvam.transcribe(Buffer.from(String(body.audio), 'base64'), body.type, isLanguage(body.theySpeak) ? body.theySpeak : undefined);
    }
    if (!heard.text.trim()) return { heard: '', asked: false };
    return whisper({
      heard: heard.text.trim(), language: heard.language, facts: readFacts(body.facts), phone: readPhone(body.facts?.phone), speaksAs: body.speaksAs, understands: body.understands, hears: body.hears, speed: body.speed, follow: body.follow, previous: body.previous,
    });
  }

  // One line of JSON, so the words show at once, then the voice as it is made.
  async function sendWhisper(response, { audio, ...result }) {
    response.writeHead(200, { 'content-type': 'application/octet-stream', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
    response.write(`${JSON.stringify({ ...result, spoken: Boolean(audio) })}\n`);
    if (!audio) return response.end();
    // The listener leaves early when the other person carries on talking.
    return pipeline(Readable.fromWeb(audio), response).catch((error) => {
      if (error.code !== 'ERR_STREAM_PREMATURE_CLOSE') log('whisper stopped early:', error.message);
    });
  }

  async function readDetails(request) {
    const type = (request.headers['content-type'] ?? '').split(';')[0];
    const file = await readBody(request, MAX_DOCUMENT_BYTES);
    if (file.length === 0) throw new HttpError(400, 'That file is empty');
    if (type.startsWith('audio/')) return details.fromVoice(file, type);
    if (!DOCUMENTS.includes(type)) throw new HttpError(415, 'Use a PDF, JPEG or PNG');
    return details.fromDocument(file, type);
  }

  // Behind a host's proxy the last address is the one the proxy itself saw; earlier ones can be made up.
  const hostOf = ({ person, language }) => createHost({ sarvam, person, language, log });
  const visitor = (request) => (trustProxy && request.headers['x-forwarded-for']?.split(',').at(-1).trim()) || request.socket.remoteAddress;

  async function route(request, response) {
    const { pathname, searchParams } = new URL(request.url, 'http://internal');
    if (request.method === 'POST' && pathname.startsWith('/api/')) spend('ask', visitor(request));
    if (request.method === 'GET' && pathname === '/api/call') return sendJson(response, 200, { ready: Boolean(call?.ready) });
    if (request.method === 'POST' && pathname === '/api/call') {
      spend('call', visitor(request));
      return sendJson(response, 201, { url: await call.link() });
    }
    if (request.method === 'POST' && pathname === '/api/earpiece') return sendWhisper(response, await earpiece(request));
    if (request.method === 'POST' && pathname === '/api/earpiece/meaning') return sendJson(response, 200, await explainAnswer(sarvam, await readJson(request)));
    if (request.method === 'POST' && pathname === '/api/earpiece/suggest') {
      const body = await readJson(request);
      return sendJson(response, 200, await suggestAnswers(sarvam, { ...body, facts: readFacts(body.facts) }));
    }
    if (request.method === 'POST' && pathname === '/api/earpiece/say') {
      const { line: given, audio: clip, type, language, from: spoken = language, as, speaksAs, means, understands, hears, speed } = await readJson(request, MAX_EARPIECE_BYTES);
      if (clip && !/^audio\/[\w-]+/.test(type ?? '')) throw new HttpError(415, 'Send a recording');
      const heard = clip ? await sarvam.transcribe(Buffer.from(String(clip), 'base64'), type) : { text: given, language: spoken };
      const text = String(heard.text ?? '').trim().slice(0, 300);
      if (clip && !text) throw new HttpError(422, 'Nothing was heard. Speak a little louder.');
      const from = heard.language ?? 'en-IN';
      if (!isLanguage(language) || !isLanguage(from) || !text) throw new HttpError(400, 'There is nothing to say');
      const line = await politely(text, from, language, ['man', 'woman'].includes(speaksAs) ? speaksAs : undefined);
      const audio = Object.hasOwn(PEOPLE, as ?? '')
        ? await sarvam.speakStream(line, { speaker: PEOPLE[as].voice, language })
        : await inEar.answer({ line, language, means: String(means ?? '').trim().slice(0, 300), own: ownLanguage(understands), hears, speed });
      return sendWhisper(response, { heard: text, line, language, audio });
    }
    if (request.method === 'POST' && pathname === '/api/earpiece/warm') {
      sarvam.warm();
      return response.writeHead(204).end();
    }
    if (request.method === 'POST' && pathname === '/api/details') return sendJson(response, 200, await readDetails(request));
    if (request.method === 'POST' && pathname === '/api/debrief') return sendJson(response, 200, await debrief(sarvam, await readJson(request, 100_000)));
    if (request.method === 'POST' && pathname === '/api/message') return sendJson(response, 200, await writeMessage(sarvam, await readJson(request)));
    if (request.method === 'POST' && pathname === '/api/introduction') {
      if (searchParams.get('own') !== 'yes') throw new HttpError(400, 'Confirm that this is your own voice');
      spend('introduction', visitor(request));
      const languages = { from: searchParams.get('from'), to: searchParams.get('to') };
      return sendJson(response, 202, await introduction.start(await readBody(request, MAX_AUDIO_BYTES), languages));
    }
    if (request.method === 'GET' && pathname.startsWith('/api/introduction/')) return sendJson(response, 200, await introduction.check(pathname.slice(18)));
    if (request.method === 'POST' && pathname === '/api/together/hear') return sendJson(response, 200, { text: await hear(request, searchParams.get('language')) });
    if (request.method === 'POST' && pathname === '/api/together/words') {
      const { text, language } = await readJson(request);
      if (!isLanguage(language) || !String(text ?? '').trim()) throw new HttpError(400, 'There is nothing to translate');
      return sendJson(response, 200, { text: await sarvam.translate(String(text).slice(0, 300), 'en-IN', language) });
    }
    if (request.method === 'POST' && pathname === '/api/together') {
      const answers = await readJson(request);
      spend('together', visitor(request));
      return sendJson(response, 200, await compare(sarvam, answers, log));
    }
    if (request.method === 'POST' && pathname === '/api/visit') {
      spend('visit', visitor(request));
      return sendJson(response, 202, await agent.start(await readJson(request)));
    }
    if (request.method === 'GET' && pathname.startsWith('/api/visit/')) return sendJson(response, 200, await agent.check(pathname.slice(11)));
    if (request.method === 'POST' && pathname === '/api/meetings') return sendJson(response, 201, await open(request));
    const match = pathname.match(/^\/api\/meetings\/([\w-]{36})\/(answer|retry|coach)(?:\/(\d))?$/);
    if (match && request.method === 'POST') {
      const [, id, action, index] = match;
      const meeting = meetings.get(id);
      if (!meeting) throw new HttpError(404, 'This meeting has ended');
      meeting.touched = now();
      const work = {
        answer: () => answer(meeting, request, searchParams.has('interrupted')),
        retry: () => retry(meeting, request, index),
        coach: () => hostOf(meeting).coach(findTurn(meeting, index), index),
      }[action];
      return sendJson(response, 200, await exclusively(meeting, work));
    }
    // Link checkers and previews ask with HEAD, and Node leaves the body out of the reply.
    if (['GET', 'HEAD'].includes(request.method) && !pathname.startsWith('/api/')) return sendStatic(response, PUBLIC, pathname);
    throw new HttpError(404, 'Not found');
  }

  return createServer((request, response) => {
    route(request, response).catch((error) => {
      const known = error instanceof HttpError;
      const reason = error instanceof SarvamError ? UPSTREAM[error.status] : null;
      if (!known) log(error instanceof SarvamError ? `Sarvam ${error.status}: ${error.message}` : error);
      if (response.headersSent) return response.end();
      return sendJson(response, known ? error.status : 502, { error: known ? error.message : reason ?? 'The connection dropped. Try that again.' });
    });
  });
}
