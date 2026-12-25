import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { HttpError, readBody, readJson, sendJson, sendStatic } from './http.js';
import * as rules from './meeting.js';
import { SarvamError } from './sarvam.js';

const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
const MAX_AUDIO_BYTES = 2_000_000;
const MAX_MEETINGS = 1000;
const MEETING_TTL_MS = 60 * 60 * 1000;

// Keeps his reaction from running into the next question when it is spoken.
const asSentence = (line) => (/[।.!?…]$/.test(line) ? line : `${line}।`);

export function createApp({ sarvam, father, now = Date.now, log = console.error }) {
  const meetings = new Map();

  async function hear(request) {
    const type = request.headers['content-type'] ?? '';
    let heard;
    if (type.startsWith('application/json')) heard = String((await readJson(request)).text ?? '').slice(0, 1500);
    else if (/^(audio|video)\//.test(type)) {
      const audio = await readBody(request, MAX_AUDIO_BYTES);
      if (audio.length === 0) throw new HttpError(400, 'The recording is empty');
      heard = (await sarvam.transcribe(audio, type)).text;
    } else throw new HttpError(415, 'Send a recording');
    if (!heard.trim()) throw new HttpError(422, 'He could not hear you. Speak a little louder.');
    return heard.trim();
  }

  async function open(request) {
    for (const [id, meeting] of meetings) if (now() - meeting.touched > MEETING_TTL_MS) meetings.delete(id);
    if (meetings.size >= MAX_MEETINGS) throw new HttpError(503, 'Sharma ji is busy. Try again soon.');
    const name = String((await readJson(request)).name ?? '').trim().slice(0, 40);
    if (!name) throw new HttpError(400, 'Enter your name');
    const id = randomUUID();
    const meeting = { ...rules.createMeeting({ name }), touched: now() };
    meetings.set(id, meeting);
    const [opening, interruption] = await Promise.all([
      father.say(`आइए ${name}, बैठिए। चाय लीजिए। ${rules.currentQuestion(meeting)}`),
      father.say(rules.INTERRUPTION),
    ]);
    return { id, mood: meeting.mood, total: rules.QUESTIONS.length, opening, interruption };
  }

  async function answer(meeting, request, interrupted) {
    if (meeting.done) throw new HttpError(409, 'This meeting is over');
    const question = rules.currentQuestion(meeting);
    const heard = await hear(request);
    const last = meeting.turns.length === rules.QUESTIONS.length - 1;
    const [marks, reaction] = await Promise.all([
      father.mark(question, heard),
      last ? null : father.react(question, heard, meeting.mood),
    ]);
    const turn = rules.recordAnswer(meeting, { heard, marks, interrupted });
    const verdict = meeting.done ? rules.verdict(meeting) : null;
    const words = verdict ? await father.close(heard, verdict) : `${asSentence(reaction)} ${rules.currentQuestion(meeting)}`;
    return { turn, mood: meeting.mood, verdict, weakest: verdict && rules.weakestTurn(meeting), ...(await father.say(words)) };
  }

  function findTurn(meeting, index) {
    const turn = meeting.turns[index];
    if (!turn || !meeting.done) throw new HttpError(409, 'Finish the meeting first');
    return turn;
  }

  async function retry(meeting, request, index) {
    const before = findTurn(meeting, index);
    const heard = await hear(request);
    const marks = await father.mark(before.question, heard);
    if (!marks) throw new HttpError(502, 'Scoring is not available. Try again.');
    return { heard, marks, change: rules.moodChange(marks, false), before: before.change };
  }

  // One request at a time, so a double tap cannot answer two questions.
  async function exclusively(meeting, work) {
    if (meeting.busy) throw new HttpError(409, 'He is still thinking');
    meeting.busy = true;
    try {
      return await work();
    } finally {
      meeting.busy = false;
    }
  }

  async function route(request, response) {
    const { pathname, searchParams } = new URL(request.url, 'http://internal');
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
        coach: () => father.coach(findTurn(meeting, index)),
      }[action];
      return sendJson(response, 200, await exclusively(meeting, work));
    }
    if (request.method === 'GET' && !pathname.startsWith('/api/')) return sendStatic(response, PUBLIC, pathname);
    throw new HttpError(404, 'Not found');
  }

  return createServer((request, response) => {
    route(request, response).catch((error) => {
      const known = error instanceof HttpError;
      if (!known) log(error instanceof SarvamError ? `Sarvam ${error.status}: ${error.message}` : error);
      if (response.headersSent) return response.end();
      return sendJson(response, known ? error.status : 502, { error: known ? error.message : 'The connection dropped. Try that answer again.' });
    });
  });
}
